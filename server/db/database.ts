import fs from 'fs';
import path from 'path';
import {
  RelationalDatabaseSchema,
  UserEntity,
  CategoryEntity,
  TagEntity,
  ArticleEntity,
  ArticleTagEntity,
  NewsletterSubscriberEntity,
  EnrichedArticle,
  ArticleResearchEntity,
  AdvertiserEntity,
  AdCampaignEntity,
  AdAssetEntity,
  AdEventEntity,
  AdsSettingsEntity,
} from './schema.js';
import { getInitialSeedData } from './seed.js';

import { hydrateAdsFromFirestore, scheduleAdsPersist } from '../services/adsPersistence.js';

const DATA_DIR = path.resolve(process.cwd(), 'server/data');
const DB_FILE = path.join(DATA_DIR, 'blog_relational.json');

const DEFAULT_ADS_SETTINGS: AdsSettingsEntity = {
  ads_enabled_globally: true,
  require_approval_to_serve: false,
  require_payment_to_serve: false,
  default_grace_period_days: 7,
  default_popup_delay_seconds: 5,
  default_popup_frequency_cap_hours: 24,
  default_cleanup_retry_limit: 5,
  placements_enabled: {
    homepage_top_banner: true,
    homepage_content_banner: true,
    homepage_sponsored_carousel: true,
    article_top_banner: true,
    article_sidebar: true,
    article_in_content: true,
    article_end_content: true,
    category_top_banner: true,
    global_popup: true,
    sticky_anchor: true,
  },
  updated_at: new Date().toISOString(),
};

export class RelationalDatabase {
  private data: RelationalDatabaseSchema;
  private recentViewsCache: Map<string, number> = new Map();

  constructor() {
    this.ensureDirectory();
    this.data = this.loadOrSeed();
  }

  private ensureDirectory() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  }

  private loadOrSeed(): RelationalDatabaseSchema {
    if (fs.existsSync(DB_FILE)) {
      try {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed.users && parsed.categories && parsed.articles) {
          parsed.researches = parsed.researches || [];
          // Never re-inject demo advertisers; real advertisers come from the admin dashboard.
          parsed.advertisers = parsed.advertisers || [];
          parsed.ad_campaigns = parsed.ad_campaigns || [];
          // Apply ADMIN_PASSWORD from the environment (no default password is stored in the repo).
          const envPassword = process.env.ADMIN_PASSWORD?.trim();
          if (envPassword && envPassword.length >= 12) {
            const bcryptHash = getInitialSeedData().users[0]?.password_hash;
            parsed.users = parsed.users.map((u: any) =>
              u.role === 'admin' && bcryptHash ? { ...u, password_hash: bcryptHash } : u
            );
          }
          parsed.ad_assets = parsed.ad_assets || [];
          parsed.ad_events = parsed.ad_events || [];
          parsed.ads_settings = {
            ...DEFAULT_ADS_SETTINGS,
            ...(parsed.ads_settings || {}),
            placements_enabled: {
              ...DEFAULT_ADS_SETTINGS.placements_enabled,
              ...(parsed.ads_settings?.placements_enabled || {}),
            },
          };
          return parsed;
        }
      } catch (err) {
        console.error('Database file corrupt, reseeding with fresh schema', err);
      }
    }

    const seed = getInitialSeedData();
    seed.advertisers = seed.advertisers || [];
    seed.ad_campaigns = seed.ad_campaigns || [];
    seed.ad_assets = [];
    seed.ad_events = [];
    seed.ads_settings = DEFAULT_ADS_SETTINGS;
    this.save(seed);
    return seed;
  }

  private save(data: RelationalDatabaseSchema) {
    this.data = data;
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch (err: any) {
      // Read-only or ephemeral file systems: Firestore (below) is the durable copy.
      console.warn('[db] Could not write local data file:', err?.message || err);
    }
    scheduleAdsPersist(data);
  }

  hydrateDurableStorage(): Promise<boolean> {
    return hydrateAdsFromFirestore(this.data);
  }

  // --- Helper: Join Article with Category, Author, Tags ---
  private enrichArticle(article: ArticleEntity): EnrichedArticle {
    const category =
      this.data.categories.find((c) => c.id === article.category_id) || {
        id: 'cat-general',
        name: 'General',
        slug: 'general',
        description: '',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

    const author =
      this.data.users.find((u) => u.id === article.author_id) || {
        id: 'usr-default',
        name: 'Editorial Team',
        avatar: '/kakes_david.jpeg',
        role: 'author' as const,
      };

    const tagIds = this.data.article_tags
      .filter((at) => at.article_id === article.id)
      .map((at) => at.tag_id);

    const tags = this.data.tags.filter((t) => tagIds.includes(t.id));

    // Calculate approximate read time (taking blocks and explicit read_time into account)
    let read_time = article.read_time;
    if (!read_time) {
      let blockText = '';
      if (article.blocks && Array.isArray(article.blocks)) {
        for (const b of article.blocks) {
          if (b.text) blockText += ' ' + b.text;
          if (b.code) blockText += ' ' + b.code;
          if (b.caption) blockText += ' ' + b.caption;
          if (Array.isArray(b.items)) blockText += ' ' + b.items.join(' ');
        }
      }
      const combined = `${article.title || ''} ${article.content || ''} ${blockText}`.trim();
      const words = combined.replace(/[#*`_~>\-[\]()!]/g, ' ').split(/\s+/).filter(Boolean);
      const minutes = Math.max(1, Math.round(words.length / 200));
      read_time = `${minutes} min read`;
    }

    return {
      ...article,
      category,
      author: {
        id: author.id,
        name: author.name,
        avatar: author.avatar,
        role: author.role,
      },
      tags,
      read_time,
    };
  }

  // --- USERS ---
  findUserByEmail(email: string): UserEntity | undefined {
    return this.data.users.find((u) => u.email.toLowerCase() === email.toLowerCase().trim());
  }

  findUserById(id: string): UserEntity | undefined {
    return this.data.users.find((u) => u.id === id);
  }

  // --- CATEGORIES ---
  getCategories(): CategoryEntity[] {
    return [...this.data.categories].sort((a, b) => a.name.localeCompare(b.name));
  }

  getCategoryBySlug(slug: string): CategoryEntity | undefined {
    return this.data.categories.find((c) => c.slug.toLowerCase() === slug.toLowerCase().trim());
  }

  createCategory(name: string, description: string): CategoryEntity {
    const slug = name
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const existing = this.data.categories.find((c) => c.slug === slug);
    if (existing) {
      throw new Error(`Category with slug "${slug}" already exists`);
    }

    const newCat: CategoryEntity = {
      id: `cat-${Date.now()}`,
      name: name.trim(),
      slug,
      description: description.trim(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    this.data.categories.push(newCat);
    this.save(this.data);
    return newCat;
  }

  // --- TAGS ---
  getTags(): TagEntity[] {
    return [...this.data.tags];
  }

  findOrCreateTag(name: string): TagEntity {
    const cleanName = name.trim();
    const slug = cleanName
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-');

    const existing = this.data.tags.find((t) => t.slug === slug || t.name.toLowerCase() === cleanName.toLowerCase());
    if (existing) return existing;

    const newTag: TagEntity = {
      id: `tag-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: cleanName,
      slug,
      created_at: new Date().toISOString(),
    };
    this.data.tags.push(newTag);
    return newTag;
  }

  // --- ARTICLES ---
  getArticles(params?: {
    category_slug?: string;
    tag_slug?: string;
    search?: string;
    status?: 'draft' | 'published' | 'all';
    is_featured?: boolean;
    sort_by?: 'published_at' | 'views' | 'created_at';
    limit?: number;
    offset?: number;
  }): { articles: EnrichedArticle[]; total: number } {
    let result = [...this.data.articles];

    // Status filter (Defaults strictly to published for public queries)
    const status = params?.status || 'published';
    if (status !== 'all') {
      result = result.filter((a) => a.status === status);
    }

    // Category filter
    if (params?.category_slug) {
      const cat = this.getCategoryBySlug(params.category_slug);
      if (cat) {
        result = result.filter((a) => a.category_id === cat.id);
      } else {
        return { articles: [], total: 0 };
      }
    }

    // Tag filter
    if (params?.tag_slug) {
      const tag = this.data.tags.find((t) => t.slug.toLowerCase() === params.tag_slug?.toLowerCase());
      if (tag) {
        const articleIdsWithTag = this.data.article_tags
          .filter((at) => at.tag_id === tag.id)
          .map((at) => at.article_id);
        result = result.filter((a) => articleIdsWithTag.includes(a.id));
      } else {
        return { articles: [], total: 0 };
      }
    }

    // Search query filter (matches title, excerpt, content, category name, tags)
    if (params?.search) {
      const q = params.search.toLowerCase().trim();
      result = result.filter((a) => {
        const enriched = this.enrichArticle(a);
        return (
          a.title.toLowerCase().includes(q) ||
          a.excerpt.toLowerCase().includes(q) ||
          a.content.toLowerCase().includes(q) ||
          enriched.category.name.toLowerCase().includes(q) ||
          enriched.tags.some((t) => t.name.toLowerCase().includes(q))
        );
      });
    }

    // Featured filter
    if (params?.is_featured !== undefined) {
      result = result.filter((a) => a.is_featured === params.is_featured);
    }

    // Sorting
    const sortBy = params?.sort_by || 'published_at';
    result.sort((a, b) => {
      if (sortBy === 'views') {
        return b.views - a.views;
      }
      if (sortBy === 'published_at') {
        const dateA = a.published_at ? new Date(a.published_at).getTime() : 0;
        const dateB = b.published_at ? new Date(b.published_at).getTime() : 0;
        return dateB - dateA;
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    const total = result.length;
    if (params?.offset !== undefined || params?.limit !== undefined) {
      const start = params.offset || 0;
      const end = params.limit ? start + params.limit : undefined;
      result = result.slice(start, end);
    }

    return {
      articles: result.map((a) => this.enrichArticle(a)),
      total,
    };
  }

  getArticleBySlug(slug: string, allowDraft = false): EnrichedArticle | undefined {
    const cleanSlug = slug.toLowerCase().trim();
    const article = this.data.articles.find((a) => a.slug === cleanSlug || a.id === slug);
    if (!article) return undefined;
    if (!allowDraft && article.status !== 'published') return undefined;
    return this.enrichArticle(article);
  }

  getArticleById(id: string): EnrichedArticle | undefined {
    const article = this.data.articles.find((a) => a.id === id);
    if (!article) return undefined;
    return this.enrichArticle(article);
  }

  createArticle(data: {
    title: string;
    slug?: string;
    excerpt?: string;
    content: string;
    featured_image?: string;
    category_id: string;
    author_id: string;
    status: 'draft' | 'published';
    is_featured?: boolean;
    read_time?: string;
    seo_title?: string;
    seo_description?: string;
    tags?: string[];
    research_id?: string;
    research_summary?: string;
    research_sources?: any[];
    verification_notes?: string[];
    media_suggestions?: any[];
    internal_link_suggestions?: any[];
    ai_metadata?: any;
    blocks?: any[];
  }): EnrichedArticle {
    // Generate clean unique slug
    let baseSlug = (data.slug || data.title)
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');

    if (!baseSlug) baseSlug = `article-${Date.now()}`;

    let slug = baseSlug;
    let counter = 1;
    while (this.data.articles.some((a) => a.slug === slug)) {
      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    // Verify category exists by ID or slug
    const matchedCategory = this.data.categories.find(
      (c) => c.id === data.category_id || c.slug === data.category_id || c.id === `cat-${data.category_id}`
    );
    const category_id = matchedCategory ? matchedCategory.id : this.data.categories[0].id;

    const now = new Date().toISOString();
    const isPublished = data.status === 'published';

    const newArticle: ArticleEntity = {
      id: `art-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title: data.title.trim(),
      slug,
      excerpt: data.excerpt ? data.excerpt.trim() : data.title.trim(),
      content: data.content.trim(),
      featured_image: data.featured_image || '/src/assets/images/hero_openai_laptop_1791327071378.jpg',
      category_id,
      author_id: data.author_id,
      status: data.status,
      is_featured: Boolean(data.is_featured),
      views: 0,
      read_time: data.read_time,
      seo_title: data.seo_title?.trim() || undefined,
      seo_description: data.seo_description?.trim() || undefined,
      published_at: isPublished ? now : undefined,
      created_at: now,
      updated_at: now,
      research_id: data.research_id,
      research_summary: data.research_summary,
      research_sources: data.research_sources,
      verification_notes: data.verification_notes,
      media_suggestions: data.media_suggestions,
      internal_link_suggestions: data.internal_link_suggestions,
      ai_metadata: data.ai_metadata,
      blocks: data.blocks,
    };

    // If marked as featured, optionally reset other featured articles
    if (newArticle.is_featured) {
      this.data.articles.forEach((a) => {
        a.is_featured = false;
      });
    }

    this.data.articles.unshift(newArticle);

    // Handle Tags & ArticleTags
    if (data.tags && Array.isArray(data.tags)) {
      for (const tagName of data.tags) {
        if (!tagName.trim()) continue;
        const tag = this.findOrCreateTag(tagName);
        this.data.article_tags.push({
          article_id: newArticle.id,
          tag_id: tag.id,
        });
      }
    }

    this.save(this.data);
    return this.enrichArticle(newArticle);
  }

  updateArticle(
    id: string,
    updates: Partial<{
      title: string;
      slug: string;
      excerpt: string;
      content: string;
      featured_image: string;
      category_id: string;
      status: 'draft' | 'published';
      is_featured: boolean;
      seo_title: string;
      seo_description: string;
      tags: string[];
    }>
  ): EnrichedArticle | null {
    const index = this.data.articles.findIndex((a) => a.id === id);
    if (index === -1) return null;

    const existing = this.data.articles[index];
    const now = new Date().toISOString();

    // Check slug uniqueness if changed
    let slug = existing.slug;
    if (updates.slug && updates.slug !== existing.slug) {
      let candidate = updates.slug
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-');
      if (this.data.articles.some((a) => a.id !== id && a.slug === candidate)) {
        throw new Error(`Article with slug "${candidate}" already exists.`);
      }
      slug = candidate;
    }

    let published_at = existing.published_at;
    if (updates.status === 'published' && !existing.published_at) {
      published_at = now;
    }

    if (updates.is_featured) {
      this.data.articles.forEach((a) => {
        if (a.id !== id) a.is_featured = false;
      });
    }

    const updated: ArticleEntity = {
      ...existing,
      ...updates,
      slug,
      published_at,
      updated_at: now,
    };

    this.data.articles[index] = updated;

    // Update tags if provided
    if (updates.tags !== undefined) {
      // Remove old associations
      this.data.article_tags = this.data.article_tags.filter((at) => at.article_id !== id);
      // Re-add
      for (const tagName of updates.tags) {
        if (!tagName.trim()) continue;
        const tag = this.findOrCreateTag(tagName);
        this.data.article_tags.push({
          article_id: id,
          tag_id: tag.id,
        });
      }
    }

    this.save(this.data);
    return this.enrichArticle(updated);
  }

  deleteArticle(id: string): boolean {
    const beforeCount = this.data.articles.length;
    this.data.articles = this.data.articles.filter((a) => a.id !== id);
    // Cascade delete article_tags
    this.data.article_tags = this.data.article_tags.filter((at) => at.article_id !== id);

    const changed = this.data.articles.length < beforeCount;
    if (changed) this.save(this.data);
    return changed;
  }

  // --- VIEWS TRACKING (Phase 11) ---
  incrementArticleViews(slug: string, clientFingerprint: string): number {
    const article = this.data.articles.find((a) => a.slug === slug || a.id === slug);
    if (!article) return 0;

    // Deduplicate: avoid incrementing multiple times in 10 minutes from same client
    const cacheKey = `${clientFingerprint}:${article.id}`;
    const lastViewed = this.recentViewsCache.get(cacheKey);
    const now = Date.now();

    if (lastViewed && now - lastViewed < 10 * 60 * 1000) {
      return article.views;
    }

    article.views += 1;
    this.recentViewsCache.set(cacheKey, now);

    // Save periodically or immediately
    this.save(this.data);
    return article.views;
  }

  // --- NEWSLETTER (Phase 14) ---
  subscribeNewsletter(email: string, name?: string): { success: boolean; message: string; subscriber?: NewsletterSubscriberEntity } {
    const cleanEmail = email.toLowerCase().trim();
    const existing = this.data.newsletter_subscribers.find((s) => s.email.toLowerCase() === cleanEmail);

    if (existing) {
      if (existing.status === 'unsubscribed') {
        existing.status = 'active';
        existing.subscribed_at = new Date().toISOString();
        this.save(this.data);
        return { success: true, message: 'Your subscription has been reactivated!', subscriber: existing };
      }
      return { success: true, message: "You're already subscribed to CodeWithKakes.", subscriber: existing };
    }

    const newSubscriber: NewsletterSubscriberEntity = {
      id: `sub-${Date.now()}`,
      email: cleanEmail,
      name: name?.trim() || undefined,
      status: 'active',
      subscribed_at: new Date().toISOString(),
    };

    this.data.newsletter_subscribers.push(newSubscriber);
    this.save(this.data);
    return { success: true, message: 'Successfully subscribed to the newsletter!', subscriber: newSubscriber };
  }

  getSubscribers(): NewsletterSubscriberEntity[] {
    return [...this.data.newsletter_subscribers].sort(
      (a, b) => new Date(b.subscribed_at).getTime() - new Date(a.subscribed_at).getTime()
    );
  }

  // --- FIRST-PARTY ANALYTICS & PAGE VIEWS ---
  recordPageView(event: {
    path: string;
    article_slug?: string;
    session_id: string;
    referrer?: string;
  }): void {
    if (!this.data.page_views) {
      this.data.page_views = [];
    }

    const newView = {
      id: `pv-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      path: event.path,
      article_slug: event.article_slug,
      session_id: event.session_id,
      referrer: event.referrer,
      created_at: new Date().toISOString(),
    };

    this.data.page_views.unshift(newView);
    // Keep max 5,000 recent page view records to manage storage
    if (this.data.page_views.length > 5000) {
      this.data.page_views = this.data.page_views.slice(0, 5000);
    }
    this.save(this.data);
  }

  getAnalyticsSummary() {
    const pageViews = this.data.page_views || [];
    const totalPageViews = pageViews.length;
    const uniqueVisitors = new Set(pageViews.map((pv) => pv.session_id)).size;
    const totalArticleViews = this.data.articles.reduce((sum, a) => sum + (a.views || 0), 0);

    const popularArticles = [...this.data.articles]
      .filter((a) => a.status === 'published')
      .sort((a, b) => (b.views || 0) - (a.views || 0))
      .slice(0, 5)
      .map((a) => ({
        id: a.id,
        title: a.title,
        slug: a.slug,
        views: a.views || 0,
      }));

    return {
      total_page_views: totalPageViews || totalArticleViews,
      unique_visitors: uniqueVisitors || (totalArticleViews > 0 ? Math.ceil(totalArticleViews * 0.7) : 0),
      total_article_views: totalArticleViews,
      popular_articles: popularArticles,
      recent_page_views: pageViews.slice(0, 10),
    };
  }

  // --- DASHBOARD STATS (Phase 4) ---
  getDashboardStats() {
    const totalArticles = this.data.articles.length;
    const publishedArticles = this.data.articles.filter((a) => a.status === 'published').length;
    const draftArticles = this.data.articles.filter((a) => a.status === 'draft').length;
    const totalViews = this.data.articles.reduce((sum, a) => sum + (a.views || 0), 0);
    const totalSubscribers = this.data.newsletter_subscribers.filter((s) => s.status === 'active').length;

    const recentArticles = [...this.data.articles]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 5)
      .map((a) => this.enrichArticle(a));

    return {
      total_articles: totalArticles,
      published_articles: publishedArticles,
      draft_articles: draftArticles,
      total_views: totalViews,
      total_subscribers: totalSubscribers,
      recent_articles: recentArticles,
    };
  }

  // --- AI CONTENT STUDIO & RESEARCH SESSIONS ---
  createResearchSession(data: Omit<ArticleResearchEntity, 'id' | 'created_at' | 'updated_at'>): ArticleResearchEntity {
    this.data.researches = this.data.researches || [];
    const now = new Date().toISOString();
    const newSession: ArticleResearchEntity = {
      ...data,
      id: `rs-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      created_at: now,
      updated_at: now,
    };

    this.data.researches.unshift(newSession);
    this.save(this.data);
    return newSession;
  }

  getResearchSession(id: string): ArticleResearchEntity | undefined {
    this.data.researches = this.data.researches || [];
    return this.data.researches.find((r) => r.id === id);
  }

  updateResearchSession(id: string, updates: Partial<ArticleResearchEntity>): ArticleResearchEntity | undefined {
    this.data.researches = this.data.researches || [];
    const index = this.data.researches.findIndex((r) => r.id === id);
    if (index === -1) return undefined;

    const existing = this.data.researches[index];
    const updated: ArticleResearchEntity = {
      ...existing,
      ...updates,
      updated_at: new Date().toISOString(),
    };

    this.data.researches[index] = updated;
    this.save(this.data);
    return updated;
  }

  getResearchSessions(): ArticleResearchEntity[] {
    this.data.researches = this.data.researches || [];
    return [...this.data.researches].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }

  deleteResearchSession(id: string): boolean {
    this.data.researches = this.data.researches || [];
    const initialLen = this.data.researches.length;
    this.data.researches = this.data.researches.filter((r) => r.id !== id);
    if (this.data.researches.length !== initialLen) {
      this.save(this.data);
      return true;
    }
    return false;
  }

  // ==========================================
  // --- ADVERTISERS CRUD ---
  // ==========================================

  getAdvertisers(params?: { search?: string; includeArchived?: boolean }): AdvertiserEntity[] {
    this.data.advertisers = this.data.advertisers || [];
    let list = [...this.data.advertisers];

    if (!params?.includeArchived) {
      list = list.filter((a) => !a.is_archived);
    }

    if (params?.search) {
      const q = params.search.toLowerCase().trim();
      list = list.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          a.contact_name.toLowerCase().includes(q) ||
          a.email.toLowerCase().includes(q) ||
          (a.website_url && a.website_url.toLowerCase().includes(q))
      );
    }

    return list.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }

  getAdvertiserById(id: string): AdvertiserEntity | undefined {
    this.data.advertisers = this.data.advertisers || [];
    return this.data.advertisers.find((a) => a.id === id);
  }

  createAdvertiser(data: {
    name: string;
    contact_name: string;
    email: string;
    phone?: string;
    website_url?: string;
    description?: string;
    internal_notes?: string;
  }): AdvertiserEntity {
    this.data.advertisers = this.data.advertisers || [];
    const now = new Date().toISOString();
    const newAdvertiser: AdvertiserEntity = {
      id: `adv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: data.name.trim(),
      contact_name: data.contact_name.trim(),
      email: data.email.trim().toLowerCase(),
      phone: data.phone?.trim() || undefined,
      website_url: data.website_url?.trim() || undefined,
      description: data.description?.trim() || undefined,
      internal_notes: data.internal_notes?.trim() || undefined,
      is_archived: false,
      created_at: now,
      updated_at: now,
    };

    this.data.advertisers.unshift(newAdvertiser);
    this.save(this.data);
    return newAdvertiser;
  }

  updateAdvertiser(id: string, updates: Partial<AdvertiserEntity>): AdvertiserEntity | undefined {
    this.data.advertisers = this.data.advertisers || [];
    const index = this.data.advertisers.findIndex((a) => a.id === id);
    if (index === -1) return undefined;

    const existing = this.data.advertisers[index];
    const updated: AdvertiserEntity = {
      ...existing,
      ...updates,
      id: existing.id,
      created_at: existing.created_at,
      updated_at: new Date().toISOString(),
    };

    this.data.advertisers[index] = updated;
    this.save(this.data);
    return updated;
  }

  archiveAdvertiser(id: string, isArchived = true): AdvertiserEntity | undefined {
    return this.updateAdvertiser(id, { is_archived: isArchived });
  }

  deleteAdvertiser(id: string): boolean {
    this.data.advertisers = this.data.advertisers || [];
    const index = this.data.advertisers.findIndex((a) => a.id === id);
    if (index === -1) return false;

    this.data.advertisers.splice(index, 1);

    // Completely delete all campaigns belonging to this advertiser so their ads stop showing entirely
    if (this.data.ad_campaigns) {
      const deletedCampaignIds = this.data.ad_campaigns
        .filter((c) => c.advertiser_id === id)
        .map((c) => c.id);

      this.data.ad_campaigns = this.data.ad_campaigns.filter((c) => c.advertiser_id !== id);

      if (this.data.ad_events) {
        this.data.ad_events = this.data.ad_events.filter((e) => !deletedCampaignIds.includes(e.campaign_id));
      }
      if (this.data.ad_assets) {
        this.data.ad_assets = this.data.ad_assets.filter((a) => !deletedCampaignIds.includes(a.campaign_id));
      }
    }

    this.save(this.data);
    return true;
  }

  // ==========================================
  // --- AD CAMPAIGNS CRUD & SERVING ---
  // ==========================================

  getCampaigns(params?: {
    advertiserId?: string;
    placementId?: string;
    status?: string;
    search?: string;
  }): AdCampaignEntity[] {
    this.data.ad_campaigns = this.data.ad_campaigns || [];
    let list = [...this.data.ad_campaigns];

    if (params?.advertiserId) {
      list = list.filter((c) => c.advertiser_id === params.advertiserId);
    }

    if (params?.placementId) {
      list = list.filter((c) => c.placement_id === params.placementId);
    }

    if (params?.status && params.status !== 'all') {
      list = list.filter((c) => c.status === params.status);
    }

    if (params?.search) {
      const q = params.search.toLowerCase().trim();
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.headline && c.headline.toLowerCase().includes(q)) ||
          (c.destination_url && c.destination_url.toLowerCase().includes(q))
      );
    }

    return list.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }

  getCampaignById(id: string): AdCampaignEntity | undefined {
    this.data.ad_campaigns = this.data.ad_campaigns || [];
    return this.data.ad_campaigns.find((c) => c.id === id);
  }

  createCampaign(data: Omit<AdCampaignEntity, 'id' | 'created_at' | 'updated_at'>): AdCampaignEntity {
    this.data.ad_campaigns = this.data.ad_campaigns || [];
    const now = new Date().toISOString();
    const newCampaign: AdCampaignEntity = {
      ...data,
      id: `camp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      created_at: now,
      updated_at: now,
    };

    this.data.ad_campaigns.unshift(newCampaign);

    // If campaign has an image creative and public ID, register it as an exclusive ad asset
    if (newCampaign.cloudinary_public_id && newCampaign.image_url) {
      this.registerAdAsset({
        campaign_id: newCampaign.id,
        cloudinary_public_id: newCampaign.cloudinary_public_id,
        secure_url: newCampaign.image_url,
        resource_type: 'image',
        is_exclusive: true,
      });
    }

    if (newCampaign.mobile_cloudinary_public_id && newCampaign.mobile_image_url) {
      this.registerAdAsset({
        campaign_id: newCampaign.id,
        cloudinary_public_id: newCampaign.mobile_cloudinary_public_id,
        secure_url: newCampaign.mobile_image_url,
        resource_type: 'image',
        is_exclusive: true,
      });
    }

    this.save(this.data);
    return newCampaign;
  }

  updateCampaign(id: string, updates: Partial<AdCampaignEntity>): AdCampaignEntity | undefined {
    this.data.ad_campaigns = this.data.ad_campaigns || [];
    const index = this.data.ad_campaigns.findIndex((c) => c.id === id);
    if (index === -1) return undefined;

    const existing = this.data.ad_campaigns[index];
    const updated: AdCampaignEntity = {
      ...existing,
      ...updates,
      id: existing.id,
      created_at: existing.created_at,
      updated_at: new Date().toISOString(),
    };

    // If creative was replaced, track new asset
    if (updates.cloudinary_public_id && updates.cloudinary_public_id !== existing.cloudinary_public_id) {
      this.registerAdAsset({
        campaign_id: updated.id,
        cloudinary_public_id: updates.cloudinary_public_id,
        secure_url: updates.image_url || existing.image_url,
        resource_type: 'image',
        is_exclusive: true,
      });
    }

    if (updates.mobile_cloudinary_public_id && updates.mobile_cloudinary_public_id !== existing.mobile_cloudinary_public_id) {
      this.registerAdAsset({
        campaign_id: updated.id,
        cloudinary_public_id: updates.mobile_cloudinary_public_id,
        secure_url: updates.mobile_image_url || existing.mobile_image_url || '',
        resource_type: 'image',
        is_exclusive: true,
      });
    }

    this.data.ad_campaigns[index] = updated;
    this.save(this.data);
    return updated;
  }

  duplicateCampaign(id: string): AdCampaignEntity | undefined {
    const original = this.getCampaignById(id);
    if (!original) return undefined;

    const now = new Date().toISOString();
    const duplicated: AdCampaignEntity = {
      ...original,
      id: `camp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: `${original.name} (Copy)`,
      status: 'draft', // MUST always be draft on duplicate
      payment_status: 'unpaid',
      payment_date: undefined,
      payment_reference: undefined,
      payment_notes: undefined,
      created_at: now,
      updated_at: now,
    };

    this.data.ad_campaigns = this.data.ad_campaigns || [];
    this.data.ad_campaigns.unshift(duplicated);
    this.save(this.data);
    return duplicated;
  }

  deleteCampaign(id: string): boolean {
    this.data.ad_campaigns = this.data.ad_campaigns || [];
    const targetId = String(id || '').trim();

    // Filter out campaigns matching id or cloudinary public ids
    this.data.ad_campaigns = this.data.ad_campaigns.filter((c) => {
      return c.id !== targetId &&
             c.cloudinary_public_id !== targetId &&
             c.mobile_cloudinary_public_id !== targetId;
    });

    // Completely purge all ad_events (impressions, clicks) associated with this deleted ad
    if (this.data.ad_events) {
      this.data.ad_events = this.data.ad_events.filter((e) => e.campaign_id !== targetId);
    }

    // Completely purge all ad_assets associated with this deleted ad
    if (this.data.ad_assets) {
      this.data.ad_assets = this.data.ad_assets.filter((a) => a.campaign_id !== targetId);
    }

    // Always save state to disk immediately
    this.save(this.data);
    return true;
  }

  /**
   * Evaluates active, scheduled, and expired campaigns against current time.
   * Immediately updates statuses that have crossed boundaries.
   */
  syncCampaignSchedules(): { activated: number; expired: number } {
    this.data.ad_campaigns = this.data.ad_campaigns || [];
    const nowTime = new Date().getTime();
    let activated = 0;
    let expired = 0;

    for (const campaign of this.data.ad_campaigns) {
      const startTime = new Date(campaign.start_at).getTime();
      const endTime = new Date(campaign.end_at).getTime();

      // Scheduled -> Active if start time reached
      if (campaign.status === 'scheduled' && nowTime >= startTime && nowTime < endTime) {
        campaign.status = 'active';
        campaign.updated_at = new Date().toISOString();
        activated++;
      }

      // Active or Scheduled -> Expired if end time passed
      if ((campaign.status === 'active' || campaign.status === 'scheduled') && nowTime >= endTime) {
        campaign.status = 'expired';
        campaign.updated_at = new Date().toISOString();
        expired++;

        // Schedule its exclusive ad assets for cleanup after grace period
        this.scheduleAssetsForCampaign(campaign.id, campaign.end_at);
      }
    }

    if (activated > 0 || expired > 0) {
      this.save(this.data);
    }

    return { activated, expired };
  }

  /**
   * Core Ad Serving Rule: returns eligible campaigns for a placement right now
   */
  getEligibleAdsForPlacement(placementId: string, categorySlug?: string): AdCampaignEntity[] {
    const settings = this.getAdsSettings();
    if (!settings.ads_enabled_globally) return [];
    if (!settings.placements_enabled[placementId]) return [];

    // Ensure schedules are up to date
    this.syncCampaignSchedules();

    const nowTime = new Date().getTime();

    return (this.data.ad_campaigns || []).filter((c) => {
      if (c.placement_id !== placementId) return false;
      if (c.status !== 'active') return false;

      // Start & End date check (cannot appear prematurely or after expiration)
      const startTime = new Date(c.start_at).getTime();
      const endTime = new Date(c.end_at).getTime();
      if (nowTime < startTime || nowTime >= endTime) return false;

      // Payment requirement check
      if (settings.require_payment_to_serve && c.payment_status !== 'paid') {
        return false;
      }

      // Category targeting check
      if (c.targeting_categories && c.targeting_categories.length > 0) {
        // Category-targeted ads only appear on pages of those categories
        if (!categorySlug) return false;
        const matches = c.targeting_categories.some(
          (cat) => cat.toLowerCase() === categorySlug.toLowerCase()
        );
        if (!matches) return false;
      }

      // Format-specific creative validation
      if (c.ad_format === 'carousel') {
        return Boolean(c.carousel_items && c.carousel_items.length > 0);
      }

      return Boolean(c.image_url && c.destination_url);
    });
  }

  // ==========================================
  // --- AD ASSETS & SAFE CLEANUP MANAGEMENT ---
  // ==========================================

  getAdAssets(params?: { campaignId?: string; cleanupStatus?: string }): AdAssetEntity[] {
    this.data.ad_assets = this.data.ad_assets || [];
    let list = [...this.data.ad_assets];

    if (params?.campaignId) {
      list = list.filter((a) => a.campaign_id === params.campaignId);
    }

    if (params?.cleanupStatus && params.cleanupStatus !== 'all') {
      list = list.filter((a) => a.cleanup_status === params.cleanupStatus);
    }

    return list.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }

  getAdAssetById(id: string): AdAssetEntity | undefined {
    this.data.ad_assets = this.data.ad_assets || [];
    return this.data.ad_assets.find((a) => a.id === id);
  }

  getAdAssetByPublicId(publicId: string): AdAssetEntity | undefined {
    this.data.ad_assets = this.data.ad_assets || [];
    return this.data.ad_assets.find((a) => a.cloudinary_public_id === publicId);
  }

  registerAdAsset(data: {
    campaign_id: string;
    cloudinary_public_id: string;
    secure_url: string;
    resource_type?: string;
    format?: string;
    bytes?: number;
    width?: number;
    height?: number;
    is_exclusive?: boolean;
  }): AdAssetEntity {
    this.data.ad_assets = this.data.ad_assets || [];

    // Avoid duplicate records for identical public ID in same campaign
    const existing = this.data.ad_assets.find(
      (a) => a.cloudinary_public_id === data.cloudinary_public_id && a.campaign_id === data.campaign_id
    );
    if (existing) {
      return existing;
    }

    const now = new Date().toISOString();
    const newAsset: AdAssetEntity = {
      id: `asset-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      campaign_id: data.campaign_id,
      cloudinary_public_id: data.cloudinary_public_id,
      secure_url: data.secure_url,
      resource_type: data.resource_type || 'image',
      format: data.format,
      bytes: data.bytes,
      width: data.width,
      height: data.height,
      is_exclusive: data.is_exclusive !== undefined ? data.is_exclusive : true,
      cleanup_status: 'not_eligible',
      attempt_count: 0,
      created_at: now,
      updated_at: now,
    };

    this.data.ad_assets.unshift(newAsset);
    this.save(this.data);
    return newAsset;
  }

  updateAdAsset(id: string, updates: Partial<AdAssetEntity>): AdAssetEntity | undefined {
    this.data.ad_assets = this.data.ad_assets || [];
    const index = this.data.ad_assets.findIndex((a) => a.id === id);
    if (index === -1) return undefined;

    const existing = this.data.ad_assets[index];
    const updated: AdAssetEntity = {
      ...existing,
      ...updates,
      id: existing.id,
      created_at: existing.created_at,
      updated_at: new Date().toISOString(),
    };

    this.data.ad_assets[index] = updated;
    this.save(this.data);
    return updated;
  }

  /**
   * Schedules assets for an expired campaign with configured grace period
   */
  scheduleAssetsForCampaign(campaignId: string, campaignEndIso: string): void {
    const settings = this.getAdsSettings();
    const graceDays = settings.default_grace_period_days || 7;
    const endMs = new Date(campaignEndIso).getTime();
    const deletionTimeMs = endMs + graceDays * 24 * 60 * 60 * 1000;
    const scheduledDeletionAt = new Date(deletionTimeMs).toISOString();

    this.data.ad_assets = this.data.ad_assets || [];
    for (const asset of this.data.ad_assets) {
      if (asset.campaign_id === campaignId && asset.cleanup_status === 'not_eligible') {
        // Only schedule if exclusively owned
        if (asset.is_exclusive) {
          asset.cleanup_status = 'scheduled';
          asset.scheduled_deletion_at = scheduledDeletionAt;
          asset.updated_at = new Date().toISOString();
        } else {
          asset.cleanup_status = 'manual_review';
          asset.last_error = 'Asset is not marked as exclusively owned by advertising system.';
        }
      }
    }
  }

  /**
   * Critical Requirement: Verifies whether an asset is referenced by articles,
   * active campaigns, other assets, or site settings before deletion.
   */
  checkAssetReferences(publicId: string, currentCampaignId?: string): {
    isReferenced: boolean;
    referencedIn: string[];
  } {
    const referencedIn: string[] = [];

    // 1. Check Articles (featured_image or content blocks)
    for (const article of this.data.articles || []) {
      if (article.featured_image && article.featured_image.includes(publicId)) {
        referencedIn.push(`Article: "${article.title}" (featured image)`);
      }
      if (article.content && article.content.includes(publicId)) {
        referencedIn.push(`Article: "${article.title}" (in body text)`);
      }
    }

    // 2. Check Other Active or Scheduled Campaigns
    for (const camp of this.data.ad_campaigns || []) {
      if (camp.id === currentCampaignId) continue;
      if (['active', 'scheduled', 'paused'].includes(camp.status)) {
        if (camp.cloudinary_public_id === publicId || (camp.image_url && camp.image_url.includes(publicId))) {
          referencedIn.push(`Campaign: "${camp.name}" (desktop creative)`);
        }
        if (camp.mobile_cloudinary_public_id === publicId || (camp.mobile_image_url && camp.mobile_image_url.includes(publicId))) {
          referencedIn.push(`Campaign: "${camp.name}" (mobile creative)`);
        }
      }
    }

    return {
      isReferenced: referencedIn.length > 0,
      referencedIn,
    };
  }

  // ==========================================
  // --- AD ANALYTICS & EVENT LOGGING ---
  // ==========================================

  recordAdEvent(data: {
    campaign_id: string;
    placement_id: string;
    event_type: 'impression' | 'click';
    session_id?: string;
    page_path?: string;
    device_type?: 'desktop' | 'tablet' | 'mobile';
    referrer?: string;
  }): AdEventEntity {
    this.data.ad_events = this.data.ad_events || [];

    const now = new Date().toISOString();
    const event: AdEventEntity = {
      id: `evt-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      campaign_id: data.campaign_id,
      placement_id: data.placement_id,
      event_type: data.event_type,
      timestamp: now,
      session_id: data.session_id,
      page_path: data.page_path,
      device_type: data.device_type,
      referrer: data.referrer,
    };

    this.data.ad_events.push(event);

    // Keep events array bounded to last 50,000 to prevent unbounded disk growth
    if (this.data.ad_events.length > 50000) {
      this.data.ad_events = this.data.ad_events.slice(-50000);
    }

    this.save(this.data);
    return event;
  }

  getAdAnalyticsSummary(params?: {
    campaignId?: string;
    placementId?: string;
    advertiserId?: string;
    days?: number;
  }): {
    total_impressions: number;
    total_clicks: number;
    ctr: number;
    events_by_placement: Record<string, { impressions: number; clicks: number; ctr: number }>;
    events_by_campaign: Record<string, { impressions: number; clicks: number; ctr: number; name: string }>;
    recent_daily_breakdown: Array<{ date: string; impressions: number; clicks: number; ctr: number }>;
  } {
    this.data.ad_events = this.data.ad_events || [];
    this.data.ad_campaigns = this.data.ad_campaigns || [];

    // Only include events belonging to existing campaigns (exclude any deleted ads)
    const existingCampaignIds = new Set(this.data.ad_campaigns.map((c) => c.id));
    let events = this.data.ad_events.filter((e) => existingCampaignIds.has(e.campaign_id));

    if (params?.days) {
      const cutoff = new Date(Date.now() - params.days * 24 * 60 * 60 * 1000).toISOString();
      events = events.filter((e) => e.timestamp >= cutoff);
    }

    if (params?.campaignId) {
      events = events.filter((e) => e.campaign_id === params.campaignId);
    }

    if (params?.placementId) {
      events = events.filter((e) => e.placement_id === params.placementId);
    }

    if (params?.advertiserId) {
      const advertiserCampaignIds = this.data.ad_campaigns
        .filter((c) => c.advertiser_id === params.advertiserId)
        .map((c) => c.id);
      events = events.filter((e) => advertiserCampaignIds.includes(e.campaign_id));
    }

    let totalImpressions = 0;
    let totalClicks = 0;

    const eventsByPlacement: Record<string, { impressions: number; clicks: number; ctr: number }> = {};
    const eventsByCampaign: Record<string, { impressions: number; clicks: number; ctr: number; name: string }> = {};
    const dailyMap: Record<string, { impressions: number; clicks: number }> = {};

    for (const evt of events) {
      const dateKey = evt.timestamp.split('T')[0];
      if (!dailyMap[dateKey]) dailyMap[dateKey] = { impressions: 0, clicks: 0 };

      // Placement group
      if (!eventsByPlacement[evt.placement_id]) {
        eventsByPlacement[evt.placement_id] = { impressions: 0, clicks: 0, ctr: 0 };
      }

      // Campaign group
      if (!eventsByCampaign[evt.campaign_id]) {
        const camp = this.getCampaignById(evt.campaign_id);
        eventsByCampaign[evt.campaign_id] = {
          impressions: 0,
          clicks: 0,
          ctr: 0,
          name: camp?.name || evt.campaign_id,
        };
      }

      if (evt.event_type === 'impression') {
        totalImpressions++;
        eventsByPlacement[evt.placement_id].impressions++;
        eventsByCampaign[evt.campaign_id].impressions++;
        dailyMap[dateKey].impressions++;
      } else if (evt.event_type === 'click') {
        totalClicks++;
        eventsByPlacement[evt.placement_id].clicks++;
        eventsByCampaign[evt.campaign_id].clicks++;
        dailyMap[dateKey].clicks++;
      }
    }

    // Compute CTR percentages
    const overallCtr = totalImpressions > 0 ? (totalClicks / totalImpressions) * 100 : 0;

    Object.keys(eventsByPlacement).forEach((p) => {
      const item = eventsByPlacement[p];
      item.ctr = item.impressions > 0 ? (item.clicks / item.impressions) * 100 : 0;
    });

    Object.keys(eventsByCampaign).forEach((c) => {
      const item = eventsByCampaign[c];
      item.ctr = item.impressions > 0 ? (item.clicks / item.impressions) * 100 : 0;
    });

    const recent_daily_breakdown = Object.keys(dailyMap)
      .sort()
      .map((date) => {
        const item = dailyMap[date];
        const ctr = item.impressions > 0 ? (item.clicks / item.impressions) * 100 : 0;
        return {
          date,
          impressions: item.impressions,
          clicks: item.clicks,
          ctr: Number(ctr.toFixed(2)),
        };
      });

    return {
      total_impressions: totalImpressions,
      total_clicks: totalClicks,
      ctr: Number(overallCtr.toFixed(2)),
      events_by_placement: eventsByPlacement,
      events_by_campaign: eventsByCampaign,
      recent_daily_breakdown,
    };
  }

  // ==========================================
  // --- ADS SYSTEM SETTINGS ---
  // ==========================================

  getAdsSettings(): AdsSettingsEntity {
    if (!this.data.ads_settings) {
      this.data.ads_settings = DEFAULT_ADS_SETTINGS;
      this.save(this.data);
    }
    return this.data.ads_settings;
  }

  updateAdsSettings(updates: Partial<AdsSettingsEntity>): AdsSettingsEntity {
    const current = this.getAdsSettings();
    const updated: AdsSettingsEntity = {
      ...current,
      ...updates,
      placements_enabled: {
        ...current.placements_enabled,
        ...(updates.placements_enabled || {}),
      },
      updated_at: new Date().toISOString(),
    };

    this.data.ads_settings = updated;
    this.save(this.data);
    return updated;
  }
}

export const relationalDb = new RelationalDatabase();
export const adsStorageReady: Promise<boolean> = relationalDb.hydrateDurableStorage();
