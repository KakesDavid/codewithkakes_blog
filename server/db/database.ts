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
} from './schema.js';
import { getInitialSeedData } from './seed.js';

const DATA_DIR = path.resolve(process.cwd(), 'server/data');
const DB_FILE = path.join(DATA_DIR, 'blog_relational.json');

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
          return parsed;
        }
      } catch (err) {
        console.error('Database file corrupt, reseeding with fresh schema', err);
      }
    }

    const seed = getInitialSeedData();
    this.save(seed);
    return seed;
  }

  private save(data: RelationalDatabaseSchema) {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
    this.data = data;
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

    // Calculate approximate read time
    const wordCount = (article.content || '').split(/\s+/).length + (article.title || '').split(/\s+/).length;
    const minutes = Math.max(1, Math.ceil(wordCount / 200));
    const read_time = `${minutes} min read`;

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
}

export const relationalDb = new RelationalDatabase();
