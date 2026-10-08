import { Article, Category, Tag, NewsletterSubscriber, DashboardStats, User } from '../types/blog';
import { ResearchReport, GeneratedArticleResult } from '../types/aiContent';
import {
  getArticlesFromFirestore,
  getArticleBySlugFromFirestore,
  getCategoriesFromFirestore,
  saveArticleToFirestore,
  deleteArticleFromFirestore,
  recordArticleViewInFirestore,
  recordPageViewInFirestore,
  getAnalyticsStatsFromFirestore,
  subscribeNewsletterToFirestore,
  getSubscribersFromFirestore,
  signInWithGoogle,
  signInWithEmail,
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
        articles = articles.filter((a) => a.tags?.some((tag) => tag.slug.toLowerCase() === t));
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
      return await recordArticleViewInFirestore(slug);
    } catch {
      return 0;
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
    _name?: string
  ): Promise<{ success: boolean; message: string; error?: string }> {
    try {
      await subscribeNewsletterToFirestore(email);
      return { success: true, message: 'Thank you for subscribing to CodeWithKakes!' };
    } catch (err: any) {
      return { success: false, message: 'Subscription failed', error: err.message };
    }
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

  // --- AUTHENTICATION ---
  async login(
    email: string,
    password?: string
  ): Promise<{ token: string; user: User }> {
    const { user, firebaseUser } = await signInWithEmail(email, password);
    const token = await firebaseUser.getIdToken();
    return { token, user };
  },

  async loginWithGoogle(): Promise<{ token: string; user: User }> {
    const { user, firebaseUser } = await signInWithGoogle();
    const token = await firebaseUser.getIdToken();
    return { token, user };
  },

  async logout(): Promise<void> {
    await signOutAdmin();
    if (typeof window !== 'undefined') {
      localStorage.removeItem('cwk_admin_token');
      localStorage.removeItem('cwk_admin_user');
    }
  },

  async getMe(_token: string): Promise<User> {
    const cur = auth.currentUser;
    if (cur) {
      return {
        id: cur.uid,
        name: cur.displayName || 'Admin Kakes',
        email: cur.email || 'codewithkakes@gmail.com',
        role: 'admin',
        avatar: cur.photoURL || '/kakes_david.jpeg',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    }
    return {
      id: 'usr-kakes-01',
      name: 'Kakes David',
      email: 'codewithkakes@gmail.com',
      role: 'admin',
      avatar: '/kakes_david.jpeg',
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
    };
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
};
