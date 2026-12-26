/**
 * Read-only access to the public (published) Firestore articles from the server,
 * using the Firestore REST API and the public web config. This lets link previews
 * (Facebook, WhatsApp, X, LinkedIn), the sitemap and Google see the REAL articles you
 * publish from the admin dashboard, not just the old local JSON seed data.
 */
import fs from 'fs';
import path from 'path';

interface FirebaseWebConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId?: string;
}

let config: FirebaseWebConfig | null = null;
function getConfig(): FirebaseWebConfig | null {
  if (config) return config;
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf-8');
    const parsed = JSON.parse(raw);
    if (!parsed.projectId || !parsed.apiKey) return null;
    config = parsed;
    return config;
  } catch {
    return null;
  }
}

function decodeValue(v: any): any {
  if (!v || typeof v !== 'object') return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decodeValue);
  if ('mapValue' in v) return decodeFields(v.mapValue.fields || {});
  return undefined;
}

function decodeFields(fields: Record<string, any>): any {
  const out: any = {};
  for (const [k, v] of Object.entries(fields)) out[k] = decodeValue(v);
  return out;
}

export interface PublicArticle {
  id: string;
  title: string;
  slug: string;
  excerpt?: string;
  content?: string;
  featured_image?: string;
  seo_title?: string;
  seo_description?: string;
  status?: string;
  published_at?: string;
  updated_at?: string;
  created_at?: string;
  category?: { id?: string; name?: string; slug?: string };
  category_id?: string;
  author?: { name?: string; avatar?: string; role?: string };
  tags?: any[];
  blocks?: any[];
}

const cache = new Map<string, { at: number; value: any }>();
const TTL = 60 * 1000;

async function runQuery(filters: { field: string; value: string }[], limit = 500): Promise<PublicArticle[]> {
  const cfg = getConfig();
  if (!cfg) return [];
  const key = JSON.stringify(filters) + limit;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value;

  const dbId = cfg.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/${encodeURIComponent(dbId)}/documents:runQuery?key=${cfg.apiKey}`;
  const fieldFilters = filters.map((f) => ({
    fieldFilter: { field: { fieldPath: f.field }, op: 'EQUAL', value: { stringValue: f.value } },
  }));
  const body = {
    structuredQuery: {
      from: [{ collectionId: 'articles' }],
      where: fieldFilters.length === 1 ? fieldFilters[0] : { compositeFilter: { op: 'AND', filters: fieldFilters } },
      limit,
    },
  };

  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(t);
    if (!res.ok) {
      console.warn('[firestoreRest] query failed', res.status, (await res.text()).slice(0, 200));
      return [];
    }
    const rows = (await res.json()) as any[];
    const list: PublicArticle[] = rows
      .filter((r) => r.document)
      .map((r) => ({ id: r.document.name.split('/').pop(), ...decodeFields(r.document.fields || {}) }));
    cache.set(key, { at: Date.now(), value: list });
    return list;
  } catch (err) {
    console.warn('[firestoreRest] query error', (err as Error).message);
    return [];
  }
}

export async function getPublishedArticleBySlug(slug: string): Promise<PublicArticle | undefined> {
  const list = await runQuery(
    [
      { field: 'slug', value: slug },
      { field: 'status', value: 'published' },
    ],
    1
  );
  return list[0];
}

export async function getAllPublishedArticles(): Promise<PublicArticle[]> {
  return runQuery([{ field: 'status', value: 'published' }]);
}
