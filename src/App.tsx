/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Navbar } from './components/Navbar';
import { HeroArticle } from './components/HeroArticle';
import { LatestArticles } from './components/LatestArticles';
import { CategorySection } from './components/CategorySection';
import { TrendingSidebar } from './components/TrendingSidebar';
import { NewsletterCard } from './components/NewsletterCard';
import { AdSlot } from './components/AdSlot';
import { AdModalPopup } from './components/AdModalPopup';
import { StickyAnchorAd } from './components/StickyAnchorAd';
import { SponsoredCarousel } from './components/SponsoredCarousel';
import { ArticleDetailView } from './components/ArticleDetailView';
import { ArticleListView } from './components/ArticleListView';
import { SubscribeModal } from './components/SubscribeModal';
import { AdminLogin } from './components/AdminLogin';
const AdminDashboard = React.lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
import { Footer } from './components/Footer';
import { NewsletterBanner } from './components/NewsletterBanner';
import { SEO } from './components/SEO';
import { AboutPage } from './components/AboutPage';
import { AUTHOR_PROFILE } from './config/author';
import { useRouter } from './router/useRouter';
import { api } from './services/api';
import { onAuthStateChanged } from 'firebase/auth';
import { HeroArticleSkeleton, ArticlePageSkeleton } from './components/common/Skeletons';
import { EmptyState } from './components/common/EmptyState';
import { ErrorState } from './components/common/ErrorState';
import { AlertCircle, ArrowUp } from 'lucide-react';
import { Article, Category, User } from './types/blog';
import { CookieConsentBanner } from './components/common/CookieConsentBanner';
import { CookieSettingsModal } from './components/common/CookieSettingsModal';
import {
  getCookieConsent,
  setCookieConsent,
  CookieConsentState,
  ConsentLevel,
} from './utils/cookieConsent';
import { recordPageView } from './services/analytics';

export default function App() {
  const router = useRouter();

  // Core Data States
  const [articles, setArticles] = useState<Article[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  // Public menus only show sections that have at least one published post.
  // A section appears automatically once you publish its first article.
  const visibleCategories = useMemo(
    () =>
      categories.filter((cat) =>
        articles.some(
          (a) =>
            a.category_id === cat.id ||
            a.category?.id === cat.id ||
            (a.category?.slug || '').toLowerCase() === (cat.slug || '').toLowerCase()
        )
      ),
    [categories, articles]
  );
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  // Search & Modals
  const [searchQuery, setSearchQuery] = useState('');
  const [isSubscribeOpen, setIsSubscribeOpen] = useState(false);
  const [isCookieSettingsOpen, setIsCookieSettingsOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  // Scroll position monitor for floating back-to-top button
  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 350);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Cookie Consent State
  const [cookieConsentState, setCookieConsentState] = useState<CookieConsentState>(() =>
    getCookieConsent()
  );

  // Listen for cookie consent updates across components
  useEffect(() => {
    const handleConsentChange = () => {
      setCookieConsentState(getCookieConsent());
    };
    window.addEventListener('cwk_cookie_consent_changed', handleConsentChange);
    return () => window.removeEventListener('cwk_cookie_consent_changed', handleConsentChange);
  }, []);

  // Automatic first-party Page View tracking (strictly respects consent)
  useEffect(() => {
    if (!router.route.startsWith('admin')) {
      const path = router.path;
      const articleSlug = router.route === 'article' ? router.params.slug : undefined;
      recordPageView(path, articleSlug);
    }
  }, [router.path, router.route, router.params.slug]);

  // Cookie Consent Handlers
  const handleAcceptAllCookies = () => {
    setCookieConsent('all');
    setCookieConsentState(getCookieConsent());
    if (!router.route.startsWith('admin')) {
      recordPageView(router.path, router.route === 'article' ? router.params.slug : undefined);
    }
  };

  const handleAcceptRecommendedCookies = () => {
    setCookieConsent('recommended');
    setCookieConsentState(getCookieConsent());
  };

  const handleSaveCookiePreferences = (level: ConsentLevel) => {
    setCookieConsent(level);
    setCookieConsentState(getCookieConsent());
    if (level === 'all' && !router.route.startsWith('admin')) {
      recordPageView(router.path, router.route === 'article' ? router.params.slug : undefined);
    }
  };

  // Admin Auth State (session issued only after Google sign-in + emailed one-time code)
  const readStoredSession = (): { token: string | null; user: User | null } => {
    if (typeof window === 'undefined') return { token: null, user: null };
    try {
      const token = localStorage.getItem('cwk_admin_token');
      const user = localStorage.getItem('cwk_admin_user');
      const expires = localStorage.getItem('cwk_admin_expires');
      if (!token || !user || !expires || new Date(expires).getTime() <= Date.now()) {
        localStorage.removeItem('cwk_admin_token');
        localStorage.removeItem('cwk_admin_user');
        localStorage.removeItem('cwk_admin_expires');
        return { token: null, user: null };
      }
      return { token, user: JSON.parse(user) };
    } catch {
      return { token: null, user: null };
    }
  };
  const [adminToken, setAdminToken] = useState<string | null>(() => readStoredSession().token);
  const [adminUser, setAdminUser] = useState<User | null>(() => readStoredSession().user);

  // Dark Mode State
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('cwk-theme');
      if (saved) return saved === 'dark';
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  // Theme Sync
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('cwk-theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('cwk-theme', 'light');
    }
  }, [isDark]);

  // Keep the admin session honest: it ends when it expires, when the server rejects it,
  // or when the Google account signs out.
  useEffect(() => {
    if (!adminToken) return;
    let cancelled = false;
    const clear = () => {
      if (cancelled) return;
      localStorage.removeItem('cwk_admin_token');
      localStorage.removeItem('cwk_admin_user');
      localStorage.removeItem('cwk_admin_expires');
      setAdminToken(null);
      setAdminUser(null);
    };
    api.getMe(adminToken).catch((err: any) => {
      if (err?.status === 401 || err?.status === 403) clear();
    });
    const expires = localStorage.getItem('cwk_admin_expires');
    const ms = expires ? new Date(expires).getTime() - Date.now() : 0;
    const timer = setTimeout(clear, Math.max(0, Math.min(ms, 2147483000)));
    const { auth } = api;
    const unsubscribe = auth
      ? onAuthStateChanged(auth, (user) => {
          if (!user) clear();
        })
      : () => undefined;
    return () => {
      cancelled = true;
      clearTimeout(timer);
      unsubscribe();
    };
  }, [adminToken]);

  const toggleTheme = () => setIsDark((prev) => !prev);

  // Load public data
  const loadData = useCallback(async () => {
    setLoading(true);
    setDataError(null);
    try {
      const [articlesRes, fetchedCategories] = await Promise.all([
        api.getArticles({ status: 'published', sort_by: 'published_at' }),
        api.getCategories(),
      ]);
      setArticles(articlesRes.data);
      setCategories(fetchedCategories);
    } catch (err: any) {
      console.error('Error fetching blog data:', err);
      setDataError(err?.message || "We couldn't load the articles. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handle Search Input in Header
  const instantSearchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase().trim();
    return articles.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.excerpt.toLowerCase().includes(q) ||
        a.category.name.toLowerCase().includes(q) ||
        (Array.isArray(a.tags) && a.tags.some((t: any) => (typeof t === 'string' ? t : t?.name || '').toLowerCase().includes(q)))
    );
  }, [searchQuery, articles]);

  // Derived Slices for Homepage
  // Phase 8: Featured article comes from is_featured = true
  const featuredArticle = useMemo(() => {
    return articles.find((a) => a.is_featured) || articles[0];
  }, [articles]);

  // Phase 8: Latest articles ordered by published_at DESC (excluding featured)
  const latestArticles = useMemo(() => {
    if (!featuredArticle) return articles.slice(0, 4);
    return articles.filter((a) => a.id !== featuredArticle.id).slice(0, 4);
  }, [articles, featuredArticle]);

  // Trending: ranked on the server by real reader views over the last 7 days.
  // Until that loads (or if it fails) fall back to all-time views — never to "newest first".
  const [trendingSlugs, setTrendingSlugs] = useState<string[] | null>(null);
  useEffect(() => {
    let active = true;
    api.getTrendingArticles(5).then((list) => {
      if (active && list.length) setTrendingSlugs(list.map((a) => a.slug));
    });
    return () => {
      active = false;
    };
  }, []);

  const trendingArticles = useMemo(() => {
    if (trendingSlugs) {
      const bySlug = new Map(articles.map((a) => [a.slug, a]));
      const ranked = trendingSlugs.map((slug) => bySlug.get(slug)).filter(Boolean) as Article[];
      if (ranked.length) return ranked;
    }
    return [...articles]
      .sort(
        (a, b) =>
          (b.views || 0) - (a.views || 0) ||
          new Date(b.published_at || b.created_at || 0).getTime() - new Date(a.published_at || a.created_at || 0).getTime()
      )
      .slice(0, 5);
  }, [articles, trendingSlugs]);

  // Active Category resolution for Category Page
  const currentCategorySlug = router.route === 'category' ? router.params.slug : undefined;
  const currentCategory = useMemo(() => {
    if (!currentCategorySlug) return undefined;
    return categories.find((c) => c.slug.toLowerCase() === currentCategorySlug.toLowerCase());
  }, [categories, currentCategorySlug]);

  const categoryArticles = useMemo(() => {
    if (!currentCategorySlug) return [];
    return articles.filter(
      (a) =>
        a.category.slug.toLowerCase() === currentCategorySlug.toLowerCase() ||
        a.category.name.toLowerCase().replace(/\s+/g, '-') === currentCategorySlug.toLowerCase()
    );
  }, [articles, currentCategorySlug]);

  // Current Article resolution for Article Page (/blog/[slug])
  const currentArticleSlug = router.route === 'article' ? router.params.slug : undefined;
  const currentArticle = useMemo(() => {
    if (!currentArticleSlug) return undefined;
    return articles.find((a) => a.slug === currentArticleSlug || a.id === currentArticleSlug);
  }, [articles, currentArticleSlug]);

  const relatedArticles = useMemo(() => {
    if (!currentArticle) return [];
    return articles
      .filter((a) => a.id !== currentArticle.id && a.category_id === currentArticle.category_id)
      .slice(0, 2);
  }, [articles, currentArticle]);

  // Search Results Page Data
  const searchPageQuery = router.route === 'search' ? router.searchParams.get('q') || '' : '';
  const searchPageArticles = useMemo(() => {
    if (!searchPageQuery) return articles;
    const q = searchPageQuery.toLowerCase().trim();
    return articles.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.excerpt.toLowerCase().includes(q) ||
        a.category.name.toLowerCase().includes(q) ||
        (Array.isArray(a.tags) && a.tags.some((t: any) => (typeof t === 'string' ? t : t?.name || '').toLowerCase().includes(q))) ||
        a.content.toLowerCase().includes(q)
    );
  }, [articles, searchPageQuery]);

  // Handle Admin Logout
  const handleAdminLogout = () => {
    api.logout(adminToken).catch(() => undefined);
    localStorage.removeItem('cwk_admin_token');
    localStorage.removeItem('cwk_admin_user');
    localStorage.removeItem('cwk_admin_expires');
    setAdminToken(null);
    setAdminUser(null);
    router.navigate('/');
  };

  // Determine SEO metadata according to production specification
  const seoConfig = useMemo(() => {
    if (router.route === 'article') {
      if (currentArticle) {
        return {
          article: currentArticle,
          canonicalUrl: `/blog/${currentArticle.slug}`,
          robots: currentArticle.status === 'published' ? 'index, follow' : 'noindex, nofollow',
        };
      }
      return {
        title: 'Page Not Found | CodeWithKakes',
        description: 'The requested article could not be found or has been moved.',
        robots: 'noindex, nofollow',
      };
    }

    if (router.route === 'category') {
      if (currentCategory) {
        const categoryArticleCount = articles.filter(
          (a) => a.category_id === currentCategory.id && a.status === 'published'
        ).length;

        return {
          category: currentCategory,
          canonicalUrl: `/category/${currentCategory.slug}`,
          robots: categoryArticleCount > 0 ? 'index, follow' : 'noindex, follow',
        };
      }
      return {
        title: 'Category Not Found | CodeWithKakes',
        description: 'The requested category could not be found.',
        robots: 'noindex, nofollow',
      };
    }

    if (router.route === 'about') {
      return {
        title: `About ${AUTHOR_PROFILE.name} — ${AUTHOR_PROFILE.jobTitle} | CodeWithKakes`,
        description: `${AUTHOR_PROFILE.name} is a ${AUTHOR_PROFILE.jobTitle.toLowerCase()} in ${AUTHOR_PROFILE.location} and the writer behind CodeWithKakes. ${AUTHOR_PROFILE.shortBio}`,
        canonicalUrl: '/about',
        image: AUTHOR_PROFILE.avatar,
        robots: 'index, follow',
      };
    }

    if (router.route === 'search') {
      return {
        title: 'Search | CodeWithKakes',
        description: 'Search technology articles, tutorials, and developer resources on CodeWithKakes.',
        canonicalUrl: '/search',
        robots: 'noindex, follow',
      };
    }

    if (router.route.startsWith('admin')) {
      return {
        title: 'Admin Dashboard | CodeWithKakes',
        description: 'CodeWithKakes publication administration console.',
        canonicalUrl: '/admin',
        robots: 'noindex, nofollow',
      };
    }

    // Homepage
    return {
      title: 'CodeWithKakes — AI, Technology & Developer Resources',
      description:
        'CodeWithKakes is a technology publication covering AI, software development, cybersecurity, cloud, developer tools, tutorials, and practical technology resources.',
      canonicalUrl: '/',
      robots: 'index, follow',
    };
  }, [router.route, currentArticle, currentCategory, articles]);

  return (
    <div className="min-h-screen bg-white dark:bg-black text-slate-900 dark:text-neutral-100 transition-colors font-sans antialiased selection:bg-red-600 selection:text-white flex flex-col justify-between w-full pt-[96px] lg:pt-[104px]">
      {/* Dynamic SEO Meta & Structured Data (Phase 12 & 13) */}
      <SEO {...seoConfig} />

      <Navbar
        categories={visibleCategories}
        activeCategorySlug={currentCategorySlug}
        isHomeActive={router.route === 'home'}
        isAboutActive={router.route === 'about'}
        onNavigate={router.navigate}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onOpenSubscribe={() => setIsSubscribeOpen(true)}
        searchResults={instantSearchResults}
      />

      {/* 2. Top Banner Advertisement (Phase 15: Reusable AdSlot) */}
      {!router.route.startsWith('admin') && (
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 w-full mt-3 sm:mt-4">
          <AdSlot type="top-banner" />
        </div>
      )}

      {/* 3. Main Content Area */}
      <main className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 w-full py-4 sm:py-6">
          {/* A. ADMIN LOGIN */}
          {router.route === 'admin-login' && (
            <AdminLogin
              onSuccess={(token, user) => {
                setAdminToken(token);
                setAdminUser(user);
                router.navigate('/admin');
              }}
              onNavigate={router.navigate}
            />
          )}

          {/* B. ADMIN DASHBOARD */}
          {router.route.startsWith('admin') && router.route !== 'admin-login' && (
            adminToken && adminUser ? (
              <React.Suspense fallback={<div className="py-24 text-center text-sm text-slate-500">Loading dashboard…</div>}>
<AdminDashboard
                onNavigate={router.navigate}
                onLogout={handleAdminLogout}
                currentUser={adminUser}
                categories={categories}
                onRefreshData={loadData}
                token={adminToken}
              />
</React.Suspense>
            ) : (
              <AdminLogin
                onSuccess={(token, user) => {
                  setAdminToken(token);
                  setAdminUser(user);
                  router.navigate('/admin');
                }}
                onNavigate={router.navigate}
              />
            )
          )}

          {/* About / author page (single column) */}
          {router.route === 'about' && (
            <AboutPage
              articles={articles}
              onNavigate={router.navigate}
              onOpenSubscribe={() => setIsSubscribeOpen(true)}
            />
          )}

          {/* C. PUBLIC PAGES (2-Column Layout Preserved 100%) */}
          {!router.route.startsWith('admin') && router.route !== 'about' && (
            dataError && articles.length === 0 && !loading ? (
              <div className="py-12">
                <ErrorState
                  title="Something went wrong"
                  message="We couldn't load the articles. Please try again."
                  onRetry={loadData}
                  actionLabel="Try again"
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start w-full">
                {/* Left Column (Main Content Area, ~68%) */}
                <div className="lg:col-span-8 min-w-0 w-full space-y-8 lg:space-y-10">
                  {/* 1. Dynamic Article Page: /blog/[slug] (Phase 7) */}
                  {router.route === 'article' && (
                    loading ? (
                      <ArticlePageSkeleton />
                    ) : currentArticle ? (
                      <ArticleDetailView
                        article={currentArticle}
                        onNavigate={router.navigate}
                        relatedArticles={relatedArticles}
                      />
                    ) : (
                      <EmptyState
                        title="Article Not Found"
                        description="The requested article is either unavailable or has not been published yet."
                        icon={AlertCircle}
                        actionLabel="Return to Homepage"
                        onAction={() => router.navigate('/')}
                      />
                    )
                  )}

                  {/* 2. Dynamic Category Page: /category/[slug] (Phase 9) */}
                  {router.route === 'category' && (
                    <ArticleListView
                      title={currentCategory ? currentCategory.name : 'Category'}
                      subtitle={currentCategory?.description || 'Explore tutorials and teardowns'}
                      articles={categoryArticles}
                      loading={loading}
                      isCategoryPage={true}
                      categoryExists={Boolean(currentCategory || loading)}
                      currentCategory={currentCategory}
                      onNavigate={router.navigate}
                    />
                  )}

                  {/* 3. Search Results Page: /search (Phase 10) */}
                  {router.route === 'search' && (
                    <ArticleListView
                      title={searchPageQuery ? `Search Results for "${searchPageQuery}"` : 'All Articles'}
                      subtitle={
                        searchPageQuery
                          ? `Found ${searchPageArticles.length} matching articles`
                          : 'Explore all published tutorials and engineering resources'
                      }
                      articles={searchPageArticles}
                      loading={loading}
                      searchQuery={searchPageQuery}
                      onNavigate={router.navigate}
                    />
                  )}

                  {/* 4. Homepage Feed: / (Phase 8) */}
                  {router.route === 'home' && (
                    <>
                      {/* Featured Hero Article */}
                      {loading ? (
                        <HeroArticleSkeleton />
                      ) : (
                        <HeroArticle
                          article={featuredArticle}
                          onNavigate={router.navigate}
                        />
                      )}

                      {/* In-Content Advertisement Placeholder (Phase 15: Reusable AdSlot) */}
                      <AdSlot type="in-content" />

                      {/* Latest Articles (4 Cards Grid) */}
                      <LatestArticles
                        articles={latestArticles}
                        loading={loading}
                        onNavigate={router.navigate}
                        onViewAll={() => router.navigate('/search')}
                      />

                      {/* Sponsored Product Carousel (Shows if active campaigns exist) */}
                      <SponsoredCarousel placementId="homepage_sponsored_carousel" />

                      {/* Homepage In-Feed Content Banner */}
                      <AdSlot type="homepage_content_banner" />

                      {/* Explore by Category */}
                      <CategorySection
                        categories={visibleCategories}
                        loading={loading}
                        onNavigate={router.navigate}
                      />
                    </>
                  )}
                </div>

                {/* Right Column (Sidebar, ~32%) */}
                <aside className="lg:col-span-4 min-w-0 w-full space-y-6 sm:space-y-8">
                  {/* Trending Now (Ranked by views) */}
                  <TrendingSidebar
                    trendingArticles={trendingArticles}
                    loading={loading}
                    onNavigate={router.navigate}
                  />

                  {/* Newsletter Subscription (Phase 14) */}
                  <NewsletterCard />

                  {/* Sidebar Advertisement Placeholder (Phase 15: Reusable AdSlot) */}
                  <AdSlot type="sidebar" className="my-0" />
                </aside>
              </div>
            )
          )}
        </main>

      {/* Become an Insider Newsletter Banner (Red theme with character graphic slot) */}
      {!router.route.startsWith('admin') && <NewsletterBanner />}

      {/* 4. Global Footer */}
      <Footer
        categories={visibleCategories}
        onNavigate={router.navigate}
        onOpenSubscribe={() => setIsSubscribeOpen(true)}
        onOpenCookieSettings={() => setIsCookieSettingsOpen(true)}
      />

      {/* Global Image Popup Ad Modal (Triggered for visitors on public routes based on active campaigns & frequency caps) */}
      {!router.route.startsWith('admin') && <AdModalPopup />}
      {!router.route.startsWith('admin') && <StickyAnchorAd />}

      {/* Newsletter Subscription Modal */}
      <SubscribeModal
        isOpen={isSubscribeOpen}
        onClose={() => setIsSubscribeOpen(false)}
      />

      {/* Cookie Consent Banner (Only for visitors who have not made a valid choice yet, on public pages) */}
      {!cookieConsentState.isConsentValid && !router.route.startsWith('admin') && (
        <CookieConsentBanner
          onAcceptAll={handleAcceptAllCookies}
          onAcceptRecommended={handleAcceptRecommendedCookies}
        />
      )}

      {/* Cookie Settings Modal (Reopened via Footer or Settings) */}
      <CookieSettingsModal
        isOpen={isCookieSettingsOpen}
        onClose={() => setIsCookieSettingsOpen(false)}
        consentState={cookieConsentState}
        onSaveConsent={handleSaveCookiePreferences}
      />

      {/* Mobile & Desktop Quick Scroll-To-Top Button */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-6 right-5 z-40 p-2.5 sm:p-3 rounded-full bg-red-600 hover:bg-red-700 text-white shadow-xl transition-all hover:scale-110 active:scale-95 cursor-pointer flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-red-500 animate-fade-in"
          title="Scroll to top"
          aria-label="Scroll to top"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}
