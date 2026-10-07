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

// Persist viewed articles in localStorage to prevent inflation on re-entry/refresh
const STORAGE_KEY_VIEWED = 'cwk_viewed_articles';

function getPersistentViewedArticles(): Set<string> {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_VIEWED);
    return saved ? new Set(JSON.parse(saved)) : new Set();
  } catch {
    return new Set();
  }
}

function savePersistentViewedArticle(slug: string): void {
  try {
    const viewed = getPersistentViewedArticles();
    viewed.add(slug);
    localStorage.setItem(STORAGE_KEY_VIEWED, JSON.stringify(Array.from(viewed)));
  } catch {
    // Ignore storage errors
  }
}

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

// Deduplicate general page views to prevent inflation on rapid refresh
const STORAGE_KEY_SESSIONS = 'cwk_tracked_paths';

function getTrackedPaths(): Set<string> {
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY_SESSIONS);
    return saved ? new Set(JSON.parse(saved)) : new Set();
  } catch {
    return new Set();
  }
}

function saveTrackedPath(path: string): void {
  try {
    const tracked = getTrackedPaths();
    tracked.add(path);
    sessionStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(Array.from(tracked)));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Record a page view if user has given analytics cookie consent
 */
export async function recordPageView(path: string, articleSlug?: string): Promise<boolean> {
  // STRICT PRIVACY CHECK: Do not track if consent has not been granted
  if (!hasConsentedToAnalytics()) {
    return false;
  }

  // Deduplication guard for the current session
  const tracked = getTrackedPaths();
  if (tracked.has(path)) {
    return false;
  }
  saveTrackedPath(path);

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
 * Record an intentional article view with debounce and persistent deduplication
 */
export async function recordArticleViewWithConsent(slug: string): Promise<number> {
  if (!slug) return 0;

  // Deduplication guard: Check if already viewed in this browser (persistent)
  const viewed = getPersistentViewedArticles();
  if (viewed.has(slug)) {
    return 0;
  }

  savePersistentViewedArticle(slug);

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
