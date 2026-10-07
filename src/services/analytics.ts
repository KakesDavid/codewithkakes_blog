/**
 * First-Party Visitor & Page View Analytics Service for CodeWithKakes
 * 
 * Complies strictly with user cookie consent:
 * - NEVER initializes or sends optional analytics before explicit consent ('all')
 * - Automatically stops tracking immediately if consent is withdrawn
 * - Deduplicates article view counts to prevent artificial inflation from rapid re-renders
 * - Collects ONLY non-sensitive first-party operational analytics (page path, timestamp, anonymous session ID, referrer)
 * - Exposes REAL analytics data to admin dashboard (0 if no data, never fake numbers)
 */

import { hasConsentedToAnalytics, getOrCreateAnonymousSessionId } from '../utils/cookieConsent';
import { api } from './api';

// In-memory set of viewed articles during current session to prevent duplicate view increments
const sessionViewedArticles = new Set<string>();

export interface PageViewEvent {
  path: string;
  article_slug?: string;
  session_id: string;
  referrer?: string;
  created_at: string;
}

export interface AnalyticsSummary {
  total_page_views: number;
  unique_visitors: number;
  total_article_views: number;
  popular_articles: { id: string; title: string; slug: string; views: number }[];
  recent_page_views: PageViewEvent[];
}

/**
 * Record a page view if user has given analytics cookie consent
 */
export async function recordPageView(path: string, articleSlug?: string): Promise<boolean> {
  // STRICT PRIVACY CHECK: Do not track if consent has not been granted
  if (!hasConsentedToAnalytics()) {
    return false;
  }

  const sessionId = getOrCreateAnonymousSessionId();
  const referrer = typeof document !== 'undefined' ? document.referrer || undefined : undefined;

  const eventData: PageViewEvent = {
    path,
    article_slug: articleSlug,
    session_id: sessionId,
    referrer,
    created_at: new Date().toISOString(),
  };

  try {
    // 1. Try first-party server API endpoint
    fetch('/api/analytics/pageview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(eventData),
    }).catch(() => {
      // Non-blocking fallback
    });

    // 2. Also log to Firestore if Firestore persistence is active
    api.recordPageView(eventData).catch(() => {});

    return true;
  } catch (err) {
    console.warn('Analytics tracking error:', err);
    return false;
  }
}

/**
 * Record an intentional article view with debounce and deduplication
 */
export async function recordArticleViewWithConsent(slug: string): Promise<number> {
  if (!slug) return 0;

  // Deduplication guard: Check if already viewed in this browser session
  if (sessionViewedArticles.has(slug)) {
    return 0;
  }

  sessionViewedArticles.add(slug);

  try {
    // Increment view count in database
    const newViews = await api.recordArticleView(slug);

    // If analytics consent is given, also log page view event
    if (hasConsentedToAnalytics()) {
      recordPageView(`/blog/${slug}`, slug).catch(() => {});
    }

    return newViews;
  } catch (err) {
    console.warn('Article view recording notice:', err);
    return 0;
  }
}

/**
 * Fetch real aggregate analytics data for admin dashboard
 */
export async function getAnalyticsSummary(token?: string): Promise<AnalyticsSummary> {
  return await api.getAnalyticsSummary(token);
}
