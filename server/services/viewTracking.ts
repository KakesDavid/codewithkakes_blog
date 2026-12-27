/**
 * Server-side article view counting and "Trending Now" ranking.
 *
 * Why on the server: when the browser wrote view counts straight into Firestore,
 * anyone could inflate a post's numbers from the dev console, and trending was really
 * just "newest first". Now:
 *   - the server counts one view per reader (IP + browser) per article every 30 minutes,
 *   - bots and crawlers are ignored,
 *   - each view is also counted per day (views_by_day.YYYY-MM-DD), so trending ranks
 *     posts by what people actually read in the last 7 days (falling back to 30 days,
 *     then all-time views, then newest) instead of by publish date.
 */
import { FieldValue, type QueryDocumentSnapshot } from 'firebase-admin/firestore';
import { getAdminFirestore } from './firebaseAdmin.js';

const DEDUPE_WINDOW_MS = 30 * 60 * 1000;
const recentViews = new Map<string, number>();
const BOT_RE = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|preview|headless|lighthouse|curl|wget|python|axios|node-fetch/i;

function dayKey(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

export function isProbablyBot(userAgent: string | undefined): boolean {
  return !userAgent || BOT_RE.test(userAgent);
}

/** Returns true when this reader already counted a view for this article recently. */
export function isDuplicateView(fingerprint: string, slug: string): boolean {
  const key = `${fingerprint}:${slug}`;
  const now = Date.now();
  const last = recentViews.get(key);
  if (last && now - last < DEDUPE_WINDOW_MS) return true;
  recentViews.set(key, now);
  if (recentViews.size > 20000) {
    for (const [k, t] of recentViews) if (now - t > DEDUPE_WINDOW_MS) recentViews.delete(k);
  }
  return false;
}

async function findArticleRef(slug: string) {
  const db = getAdminFirestore();
  if (!db) return null;
  const byId = db.collection('articles').doc(slug);
  const snap = await byId.get();
  if (snap.exists) return snap.data()?.status === 'published' ? { ref: byId, data: snap.data()! } : null;
  const q = await db.collection('articles').where('slug', '==', slug).where('status', '==', 'published').limit(1).get();
  if (q.empty) return null;
  return { ref: q.docs[0].ref, data: q.docs[0].data() };
}

/** Increments views in Firestore. Returns the new total, or null when Firestore admin is unavailable. */
export async function recordViewInFirestore(slug: string): Promise<number | null> {
  const found = await findArticleRef(slug).catch(() => null);
  if (!found) return getAdminFirestore() ? 0 : null;
  await found.ref.update({
    views: FieldValue.increment(1),
    [`views_by_day.${dayKey()}`]: FieldValue.increment(1),
  });
  return (Number(found.data.views) || 0) + 1;
}

function recentSum(viewsByDay: Record<string, number> | undefined, days: number): number {
  if (!viewsByDay) return 0;
  const cutoff = dayKey(new Date(Date.now() - (days - 1) * 86400000));
  let sum = 0;
  for (const [day, n] of Object.entries(viewsByDay)) if (day >= cutoff) sum += Number(n) || 0;
  return sum;
}

export interface TrendingCandidate {
  id: string;
  slug: string;
  views?: number;
  views_by_day?: Record<string, number>;
  published_at?: string;
  created_at?: string;
}

/** Ranks articles: last-7-day views, then last-30-day views, then all-time views, then newest. */
export function rankTrending<T extends TrendingCandidate>(articles: T[], limit = 5): (T & { trending_views: number })[] {
  const time = (a: T) => new Date(a.published_at || a.created_at || 0).getTime();
  return articles
    .map((a) => ({
      ...a,
      _w: recentSum(a.views_by_day, 7),
      _m: recentSum(a.views_by_day, 30),
      trending_views: recentSum(a.views_by_day, 7),
    }))
    .sort((a, b) => b._w - a._w || b._m - a._m || (Number(b.views) || 0) - (Number(a.views) || 0) || time(b) - time(a))
    .slice(0, limit)
    .map(({ _w, _m, ...rest }) => rest as any);
}

let trendingCache: { at: number; data: any[] } | null = null;

/** Trending articles from Firestore (cached for 5 minutes). Null when Firestore admin is unavailable. */
export async function getTrendingFromFirestore(limit = 5): Promise<any[] | null> {
  const db = getAdminFirestore();
  if (!db) return null;
  if (trendingCache && Date.now() - trendingCache.at < 5 * 60 * 1000) return trendingCache.data.slice(0, limit);
  const snap = await db.collection('articles').where('status', '==', 'published').get();
  const articles = snap.docs.map((d: QueryDocumentSnapshot) => ({ id: d.id, ...(d.data() as any) }));
  const ranked = rankTrending(articles, 10).map((a: any) => ({
    id: a.id,
    slug: a.slug,
    title: a.title,
    featured_image: a.featured_image,
    read_time: a.read_time,
    category: a.category,
    category_id: a.category_id,
    views: Number(a.views) || 0,
    trending_views: a.trending_views,
    published_at: a.published_at,
  }));
  trendingCache = { at: Date.now(), data: ranked };
  return ranked.slice(0, limit);
}

/** Admin tool: reset all view counts (e.g. to clear old demo numbers). */
export async function resetAllViewsInFirestore(): Promise<number | null> {
  const db = getAdminFirestore();
  if (!db) return null;
  const snap = await db.collection('articles').get();
  const batch = db.batch();
  snap.docs.forEach((d: QueryDocumentSnapshot) => batch.update(d.ref, { views: 0, views_by_day: {} }));
  await batch.commit();
  trendingCache = null;
  return snap.size;
}
