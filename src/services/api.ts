import { Article, Category, Tag, NewsletterSubscriber, DashboardStats, User } from '../types/blog';
import { ResearchReport, GeneratedArticleResult } from '../types/aiContent';
import {
  ServedAdPayload,
  CampaignStatus,
  Advertiser,
  AdAsset,
  AdCampaign,
  AdsSystemSettings,
  AdsDashboardMetrics,
} from '../types/ads';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.status = status;
  }
}

export interface BrevoOverview {
  connected: boolean;
  canSend: boolean;
  senderEmail: string | null;
  listId: number | null;
  list: { id: number; name: string; subscribers: number; blacklisted: number } | null;
  campaigns: Array<{ id: number; name: string; subject: string; status: string; sentDate?: string; createdAt?: string; stats?: { delivered: number; opens: number; clicks: number } }>;
  error?: string;
}
import {
  getArticlesFromFirestore,
  getArticleBySlugFromFirestore,
  getCategoriesFromFirestore,
  saveArticleToFirestore,
  deleteArticleFromFirestore,
  recordPageViewInFirestore,
  getAnalyticsStatsFromFirestore,
  subscribeNewsletterToFirestore,
  getSubscribersFromFirestore,
  signInWithGoogle,
  signOutAdmin,
  seedFirestoreIfEmpty,
  INITIAL_CATEGORIES,
  INITIAL_ARTICLES,
  auth,
} from './firebase';

export interface ArticlesQuery {
  category?: string;
  tag?: string;
  search?: string;
  status?: 'published' | 'draft' | 'all';
  featured?: boolean;
  sort_by?: 'published_at' | 'views' | 'created_at';
  limit?: number;
  offset?: number;
}

// Categories and Articles are seeded on first authenticated admin dashboard load.

export const api = {
  auth,
  // --- ARTICLES ---
  async getArticles(
    query?: ArticlesQuery,
    _token?: string
  ): Promise<{ data: Article[]; total: number }> {
    try {
      let articles = await getArticlesFromFirestore({
        categorySlug: query?.category,
        status: query?.status || 'published',
        limitCount: query?.limit,
      });

      if (query?.tag) {
        const t = query.tag.toLowerCase();
        articles = articles.filter((a) => a.tags?.some((tag: any) => (typeof tag === 'string' ? tag.toLowerCase() === t : (tag?.slug || tag?.name || '').toLowerCase() === t)));
      }

      if (query?.search) {
        const q = query.search.toLowerCase().trim();
        articles = articles.filter(
          (a) =>
            a.title.toLowerCase().includes(q) ||
            a.excerpt.toLowerCase().includes(q) ||
            a.content.toLowerCase().includes(q) ||
            a.category?.name.toLowerCase().includes(q) ||
            a.tags?.some((tag) => tag.name.toLowerCase().includes(q))
        );
      }

      if (query?.featured !== undefined) {
        articles = articles.filter((a) => Boolean(a.is_featured) === query.featured);
      }

      if (query?.sort_by === 'views') {
        articles.sort((a, b) => (b.views || 0) - (a.views || 0));
      } else if (query?.sort_by === 'created_at') {
        articles.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      } else {
        // default by published_at
        articles.sort(
          (a, b) =>
            new Date(b.published_at || b.created_at).getTime() -
            new Date(a.published_at || a.created_at).getTime()
        );
      }

      const total = articles.length;
      if (query?.offset !== undefined && query?.limit !== undefined) {
        articles = articles.slice(query.offset, query.offset + query.limit);
      } else if (query?.limit !== undefined) {
        articles = articles.slice(0, query.limit);
      }

      return { data: articles, total };
    } catch (err) {
      console.warn('Firestore articles fetch error:', err);
      return { data: [], total: 0 };
    }
  },

  async getArticle(slug: string, _token?: string): Promise<Article> {
    const article = await getArticleBySlugFromFirestore(slug);
    if (!article) {
      throw new Error(`Article with slug "${slug}" not found.`);
    }
    return article;
  },

  async recordArticleView(slug: string): Promise<number> {
    try {
      const res = await fetch(`/api/articles/${encodeURIComponent(slug)}/view`, { method: 'POST' });
      if (!res.ok) return 0;
      const data = await res.json();
      return Number(data.views) || 0;
    } catch {
      return 0;
    }
  },

  /** Top articles by real reader views over the last 7 days (server-ranked). */
  async getTrendingArticles(limit = 5): Promise<{ slug: string; trending_views: number; views: number }[]> {
    try {
      const res = await fetch(`/api/articles/trending?limit=${limit}`);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data.data) ? data.data : [];
    } catch {
      return [];
    }
  },

  async recordPageView(event: {
    path: string;
    article_slug?: string;
    session_id: string;
    referrer?: string;
    created_at: string;
  }): Promise<void> {
    try {
      await recordPageViewInFirestore(event);
    } catch {
      // Non-blocking
    }
  },

  async getAnalyticsSummary(_token?: string): Promise<{
    total_page_views: number;
    unique_visitors: number;
    total_article_views: number;
    popular_articles: { id: string; title: string; slug: string; views: number }[];
    recent_page_views: any[];
  }> {
    try {
      return await getAnalyticsStatsFromFirestore();
    } catch (err) {
      console.warn('Failed to fetch real analytics stats:', err);
      return {
        total_page_views: 0,
        unique_visitors: 0,
        total_article_views: 0,
        popular_articles: [],
        recent_page_views: [],
      };
    }
  },

  async createArticle(data: any, _token: string): Promise<Article> {
    return await saveArticleToFirestore(data, true);
  },

  async updateArticle(id: string, data: any, _token: string): Promise<Article> {
    return await saveArticleToFirestore({ id, ...data }, false);
  },

  async deleteArticle(id: string, _token: string): Promise<void> {
    await deleteArticleFromFirestore(id);
  },

  // --- CATEGORIES ---
  async getCategories(): Promise<Category[]> {
    try {
      const cats = await getCategoriesFromFirestore();
      if (cats && cats.length > 0) return cats;
      return INITIAL_CATEGORIES;
    } catch {
      return INITIAL_CATEGORIES;
    }
  },

  async createCategory(
    data: { name: string; description: string },
    _token: string
  ): Promise<Category> {
    const slug = data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const newCat: Category = {
      id: `cat-${slug}-${Date.now()}`,
      name: data.name,
      slug,
      description: data.description,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    return newCat;
  },

  // --- TAGS ---
  async getTags(): Promise<Tag[]> {
    return [
      { id: 'tag-ai', name: 'AI', slug: 'ai', created_at: '2026-01-01T00:00:00.000Z' },
      { id: 'tag-react', name: 'React', slug: 'react', created_at: '2026-01-01T00:00:00.000Z' },
      { id: 'tag-typescript', name: 'TypeScript', slug: 'typescript', created_at: '2026-01-01T00:00:00.000Z' },
      { id: 'tag-devtools', name: 'DevTools', slug: 'devtools', created_at: '2026-01-01T00:00:00.000Z' },
      { id: 'tag-security', name: 'Security', slug: 'security', created_at: '2026-01-01T00:00:00.000Z' },
      { id: 'tag-tutorial', name: 'Tutorial', slug: 'tutorial', created_at: '2026-01-01T00:00:00.000Z' },
      { id: 'tag-productivity', name: 'Productivity', slug: 'productivity', created_at: '2026-01-01T00:00:00.000Z' },
    ];
  },

  // --- NEWSLETTER ---
  async subscribeNewsletter(
    email: string,
    name?: string,
    role?: string
  ): Promise<{ success: boolean; message: string; error?: string }> {
    // Backup copy in Firestore (never blocks the sign-up)
    subscribeNewsletterToFirestore(email, name, role).catch(() => undefined);
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name, role }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        return { success: false, message: 'Subscription failed', error: json.error || 'Please try again in a minute.' };
      }
      return { success: true, message: json.message || "You're subscribed. Welcome to CodeWithKakes!" };
    } catch {
      return { success: false, message: 'Subscription failed', error: 'Network error. Check your connection and try again.' };
    }
  },

  async getBrevoOverview(token: string): Promise<BrevoOverview> {
    const res = await fetch('/api/newsletter/brevo/overview', { headers: { Authorization: `Bearer ${token}` } });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new ApiError(json.error || 'Could not load Brevo details.', res.status);
    return json.data;
  },

  async sendBrevoNewsletter(
    payload: {
      subject: string;
      previewText?: string;
      body: string;
      articles?: Array<{ slug: string; title: string; excerpt?: string; image?: string }>;
      mode: 'test' | 'send';
      testEmail?: string;
      confirm?: 'SEND';
    },
    token: string
  ): Promise<string> {
    const res = await fetch('/api/newsletter/brevo/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new ApiError(json.error || 'Brevo could not send this newsletter.', res.status);
    return json.message;
  },

  async getSubscribers(_token: string): Promise<NewsletterSubscriber[]> {
    try {
      return await getSubscribersFromFirestore();
    } catch {
      return [];
    }
  },

  // --- DASHBOARD STATS ---
  async getDashboardStats(_token: string): Promise<DashboardStats> {
    // Attempt to seed if authenticated
    try {
      await seedFirestoreIfEmpty();
    } catch {
      // Ignore if already seeded or permission denied
    }

    try {
      const articles = await getArticlesFromFirestore({ status: 'all' });
      const subscribers = await getSubscribersFromFirestore();

      const published = articles.filter((a) => a.status === 'published');
      const drafts = articles.filter((a) => a.status === 'draft');
      const totalViews = articles.reduce((acc, a) => acc + (a.views || 0), 0);

      return {
        total_articles: articles.length,
        published_articles: published.length,
        draft_articles: drafts.length,
        total_views: totalViews,
        total_subscribers: subscribers.length,
        recent_articles: articles.slice(0, 5),
      };
    } catch {
      return {
        total_articles: 0,
        published_articles: 0,
        draft_articles: 0,
        total_views: 0,
        total_subscribers: 0,
        recent_articles: [],
      };
    }
  },

  // --- AUTHENTICATION (Google sign-in + one-time code by email) ---
  /** Step 1: Google sign-in (only the allowed admin email gets through). */
  async startGoogleSignIn(): Promise<{ idToken: string; user: User }> {
    const { user, firebaseUser } = await signInWithGoogle();
    const idToken = await firebaseUser.getIdToken(true);
    return { idToken, user };
  },

  /** Step 2: email a one-time code through Brevo. */
  async requestAdminOtp(): Promise<{ ticket: string; sentTo: string; expiresInMinutes: number }> {
    const cur = auth.currentUser;
    if (!cur) throw new ApiError('Sign in with Google first.', 401);
    const idToken = await cur.getIdToken();
    const res = await fetch('/api/auth/otp/request', {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}` },
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new ApiError(json.error || 'Could not send the sign-in code.', res.status);
    return json.data;
  },

  /** Step 3: verify the code; returns the admin session token used for dashboard requests. */
  async verifyAdminOtp(ticket: string, code: string): Promise<{ token: string; user: User; expiresAt: string }> {
    const cur = auth.currentUser;
    if (!cur) throw new ApiError('Sign in with Google first.', 401);
    const idToken = await cur.getIdToken();
    const res = await fetch('/api/auth/otp/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ ticket, code }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new ApiError(json.error || 'That code could not be verified.', res.status);
    // Pick up the "OTP verified" marker for Firestore rules
    await cur.getIdToken(true).catch(() => undefined);
    const u = json.data.user;
    const user: User = {
      id: u.id,
      name: u.name,
      email: u.email,
      role: 'admin',
      avatar: u.avatar || '/kakes_david.jpeg',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    return { token: json.data.token, user, expiresAt: json.data.expiresAt };
  },

  async logout(token?: string | null): Promise<void> {
    if (token) {
      await fetch('/api/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }).catch(() => undefined);
    }
    await signOutAdmin().catch(() => undefined);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('cwk_admin_token');
      localStorage.removeItem('cwk_admin_user');
    }
  },

  async getMe(token: string): Promise<User> {
    const res = await fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new ApiError(json.error || 'Session expired', res.status);
    return json.data as User;
  },

  // --- AI CONTENT STUDIO (Stage 1 Research & Stage 2 Article Generation) ---
  async aiResearchTopic(
    params: {
      topic: string;
      contentType?: string;
      targetLength?: string;
      researchDepth?: string;
      categoryId?: string;
      additionalInstructions?: string;
    },
    token: string
  ): Promise<ResearchReport> {
    const res = await fetch('/api/admin/ai-content/research', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(params),
    });

    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to research topic.');
    }
    return json.data;
  },

  async aiGenerateArticle(
    params: {
      researchId?: string;
      research?: ResearchReport;
      topic?: string;
      contentType?: string;
      targetLength?: string;
      researchDepth?: string;
      categoryId?: string;
      additionalInstructions?: string;
    },
    token: string
  ): Promise<{ article: Article; generated: GeneratedArticleResult }> {
    const res = await fetch('/api/admin/ai-content/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(params),
    });

    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to generate article from research.');
    }
    return json.data;
  },

  async aiGetResearchSessions(token: string): Promise<ResearchReport[]> {
    const res = await fetch('/api/admin/ai-content/sessions', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to load research sessions.');
    }
    return json.data || [];
  },

  async aiGetResearchSession(id: string, token: string): Promise<ResearchReport> {
    const res = await fetch(`/api/admin/ai-content/sessions/${id}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to load research session.');
    }
    return json.data;
  },

  async aiDeleteResearchSession(id: string, token: string): Promise<void> {
    const res = await fetch(`/api/admin/ai-content/sessions/${id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to delete research session.');
    }
  },

  // --- ADVERTISING & CAMPAIGN SERVING ---
  async getServedAds(placement: string, category?: string): Promise<ServedAdPayload[]> {
    try {
      const url = `/api/ads/serve?placement=${encodeURIComponent(placement)}${
        category ? `&category=${encodeURIComponent(category)}` : ''
      }`;
      const res = await fetch(url);
      if (!res.ok) return [];
      const json = await res.json();
      return json.data || [];
    } catch {
      return [];
    }
  },

  async recordAdImpression(params: {
    campaign_id: string;
    placement_id: string;
    page_path?: string;
    device_type?: string;
    referrer?: string;
  }): Promise<void> {
    try {
      await fetch('/api/ads/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...params, event_type: 'impression' }),
      });
    } catch {
      // Non-blocking telemetry
    }
  },

  async getAdsDashboardMetrics(token: string): Promise<AdsDashboardMetrics> {
    const res = await fetch('/api/admin/ads/dashboard-metrics', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to fetch ads dashboard metrics.');
    }
    return json.data;
  },

  async getAdCampaigns(
    params: { advertiserId?: string; placementId?: string; status?: string; search?: string },
    token: string
  ): Promise<AdCampaign[]> {
    const query = new URLSearchParams();
    if (params.advertiserId) query.set('advertiser_id', params.advertiserId);
    if (params.placementId) query.set('placement_id', params.placementId);
    if (params.status) query.set('status', params.status);
    if (params.search) query.set('search', params.search);

    const qs = query.toString();
    const res = await fetch(`/api/admin/ads/campaigns${qs ? `?${qs}` : ''}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to fetch campaigns.');
    }
    return json.data || [];
  },

  async getAdvertisers(
    params: { search?: string; includeArchived?: boolean },
    token: string
  ): Promise<Advertiser[]> {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.includeArchived) query.set('include_archived', 'true');

    const qs = query.toString();
    const res = await fetch(`/api/admin/ads/advertisers${qs ? `?${qs}` : ''}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to fetch advertisers.');
    }
    return json.data || [];
  },

   async createAdvertiser(
    payload: {
      name: string;
      contact_name: string;
      email: string;
      phone?: string;
      website_url?: string;
      description?: string;
      internal_notes?: string;
    },
    token: string
  ): Promise<Advertiser> {
    const res = await fetch('/api/admin/ads/advertisers', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    let json: any;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error(`Server error (${res.status}): ${text.slice(0, 100) || 'Failed to create advertiser.'}`);
    }
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to create advertiser.');
    }
    return json.data;
  },

  async updateAdvertiser(
    id: string,
    payload: Partial<Advertiser>,
    token: string
  ): Promise<Advertiser> {
    const res = await fetch(`/api/admin/ads/advertisers/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    let json: any;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error(`Server error (${res.status}): ${text.slice(0, 100) || 'Failed to update advertiser.'}`);
    }
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to update advertiser.');
    }
    return json.data;
  },

  async deleteAdvertiser(id: string, token: string): Promise<void> {
    const res = await fetch(`/api/admin/ads/advertisers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const text = await res.text();
    let json: any;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error(`Server error (${res.status}): ${text.slice(0, 100) || 'Failed to delete advertiser.'}`);
    }
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to delete advertiser.');
    }
  },

  async createAdCampaign(payload: any, token: string): Promise<AdCampaign> {
    const res = await fetch('/api/admin/ads/campaigns', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to create campaign.');
    }
    return json.data;
  },

  async updateAdCampaign(campaignId: string, payload: any, token: string): Promise<AdCampaign> {
    const res = await fetch(`/api/admin/ads/campaigns/${encodeURIComponent(campaignId)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to update campaign.');
    }
    return json.data;
  },

  async setAdCampaignStatus(
    campaignId: string,
    status: CampaignStatus,
    token: string
  ): Promise<AdCampaign> {
    const res = await fetch(`/api/admin/ads/campaigns/${encodeURIComponent(campaignId)}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to update campaign status.');
    }
    return json.data;
  },

  async duplicateAdCampaign(campaignId: string, token: string): Promise<AdCampaign> {
    const res = await fetch(`/api/admin/ads/campaigns/${encodeURIComponent(campaignId)}/duplicate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to duplicate campaign.');
    }
    return json.data;
  },

  async deleteAdCampaign(campaignId: string, token: string): Promise<void> {
    const res = await fetch(`/api/admin/ads/campaigns/${encodeURIComponent(campaignId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to delete campaign.');
    }
  },

  async getAdAssets(
    params: { cleanupStatus?: string; campaignId?: string },
    token: string
  ): Promise<AdAsset[]> {
    const query = new URLSearchParams();
    if (params.cleanupStatus) query.set('cleanup_status', params.cleanupStatus);
    if (params.campaignId) query.set('campaign_id', params.campaignId);

    const qs = query.toString();
    const res = await fetch(`/api/admin/ads/assets${qs ? `?${qs}` : ''}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to fetch ad assets.');
    }
    return json.data || [];
  },

  async runAdAssetCleanup(token: string): Promise<any> {
    const res = await fetch('/api/admin/ads/cleanup/run', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to run asset cleanup.');
    }
    return json.data;
  },

  async deleteAdAssetManual(assetId: string, token: string): Promise<void> {
    const res = await fetch(`/api/admin/ads/assets/${encodeURIComponent(assetId)}/delete`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to delete asset.');
    }
  },

  async getAdsSettings(token: string): Promise<AdsSystemSettings> {
    const res = await fetch('/api/admin/ads/settings', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to fetch ads settings.');
    }
    return json.data;
  },

  async updateAdsSettings(
    payload: Partial<AdsSystemSettings>,
    token: string
  ): Promise<AdsSystemSettings> {
    const res = await fetch('/api/admin/ads/settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to update ads settings.');
    }
    return json.data;
  },

  async getAdAnalytics(
    params: { days?: number; campaignId?: string; placementId?: string; advertiserId?: string },
    token: string
  ): Promise<any> {
    const query = new URLSearchParams();
    if (params.days) query.set('days', String(params.days));
    if (params.campaignId) query.set('campaign_id', params.campaignId);
    if (params.placementId) query.set('placement_id', params.placementId);
    if (params.advertiserId) query.set('advertiser_id', params.advertiserId);

    const qs = query.toString();
    const res = await fetch(`/api/admin/ads/analytics${qs ? `?${qs}` : ''}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to fetch ad analytics.');
    }
    return json.data;
  },
};

