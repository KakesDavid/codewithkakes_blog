/**
 * Keeps the advertising data (advertisers, campaigns, creatives, settings and ad stats)
 * in Firestore so nothing is lost when the server restarts or is redeployed.
 *
 * Layout (server-only collections, blocked for browsers by firestore.rules):
 *   cwk_server/ads_advertisers  { items: [...] }
 *   cwk_server/ads_campaigns    { items: [...] }
 *   cwk_server/ads_assets       { items: [...] }
 *   cwk_server/ads_settings     { value: {...} }
 *   cwk_ad_events/<YYYY-MM-DDTHH> { events: [...] }   (one document per hour)
 */
import { getAdminFirestore } from './firebaseAdmin.js';
import type { QueryDocumentSnapshot } from 'firebase-admin/firestore';
import type { RelationalDatabaseSchema, AdEventEntity } from '../db/schema.js';

const TABLE_DOCS = {
  advertisers: 'ads_advertisers',
  ad_campaigns: 'ads_campaigns',
  ad_assets: 'ads_assets',
} as const;

const EVENTS_COLLECTION = 'cwk_ad_events';
const SERVER_COLLECTION = 'cwk_server';
const EVENT_HISTORY_DAYS = 90;

const lastWritten = new Map<string, string>();
let pendingTimer: NodeJS.Timeout | null = null;
let latestData: RelationalDatabaseSchema | null = null;
let writing = false;

function bucketKey(iso: string): string {
  return (iso || new Date().toISOString()).slice(0, 13); // YYYY-MM-DDTHH
}

function groupEvents(events: AdEventEntity[]): Map<string, AdEventEntity[]> {
  const buckets = new Map<string, AdEventEntity[]>();
  for (const e of events) {
    const key = bucketKey(e.timestamp);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(e);
  }
  return buckets;
}

function signature(events: AdEventEntity[]): string {
  return `${events.length}:${events[events.length - 1]?.id || ''}`;
}

export function isAdsPersistenceEnabled(): boolean {
  return Boolean(getAdminFirestore());
}

/** Load ads data from Firestore into the in-memory database (or upload local data on first run). */
export async function hydrateAdsFromFirestore(data: RelationalDatabaseSchema): Promise<boolean> {
  const db = getAdminFirestore();
  if (!db) {
    console.warn('[ads] Firestore admin access not available: ads are stored in the local JSON file only and will reset when the server restarts. Set FIREBASE_SERVICE_ACCOUNT to keep them permanently.');
    return false;
  }
  try {
    const refs = [
      db.collection(SERVER_COLLECTION).doc(TABLE_DOCS.advertisers),
      db.collection(SERVER_COLLECTION).doc(TABLE_DOCS.ad_campaigns),
      db.collection(SERVER_COLLECTION).doc(TABLE_DOCS.ad_assets),
      db.collection(SERVER_COLLECTION).doc('ads_settings'),
    ];
    const [advSnap, campSnap, assetSnap, settingsSnap] = await db.getAll(...refs);
    const hasRemote = advSnap.exists || campSnap.exists || assetSnap.exists || settingsSnap.exists;

    if (hasRemote) {
      data.advertisers = (advSnap.data()?.items as any[]) || [];
      data.ad_campaigns = (campSnap.data()?.items as any[]) || [];
      data.ad_assets = (assetSnap.data()?.items as any[]) || [];
      if (settingsSnap.exists && settingsSnap.data()?.value) {
        data.ads_settings = { ...(data.ads_settings as any), ...settingsSnap.data()!.value };
        data.ads_settings!.placements_enabled = {
          ...((data.ads_settings as any)?.placements_enabled || {}),
          ...(settingsSnap.data()!.value.placements_enabled || {}),
        };
      }

      const since = new Date(Date.now() - EVENT_HISTORY_DAYS * 86400000).toISOString().slice(0, 13);
      const eventSnaps = await db.collection(EVENTS_COLLECTION).where('bucket', '>=', since).get();
      const events: AdEventEntity[] = [];
      eventSnaps.forEach((d: QueryDocumentSnapshot) => {
        const list = (d.data().events as AdEventEntity[]) || [];
        events.push(...list);
        lastWritten.set(`events:${d.id}`, signature(list));
      });
      events.sort((a, b) => (a.timestamp < b.timestamp ? -1 : 1));
      data.ad_events = events;

      lastWritten.set(TABLE_DOCS.advertisers, JSON.stringify(data.advertisers));
      lastWritten.set(TABLE_DOCS.ad_campaigns, JSON.stringify(data.ad_campaigns));
      lastWritten.set(TABLE_DOCS.ad_assets, JSON.stringify(data.ad_assets));
      lastWritten.set('ads_settings', JSON.stringify(data.ads_settings));
      console.log(`[ads] Loaded ${data.ad_campaigns.length} campaigns, ${data.advertisers.length} advertisers and ${events.length} ad events from Firestore.`);
    } else {
      // First run with Firestore: upload whatever exists locally.
      await persistAdsNow(data);
      console.log('[ads] Firestore ad storage initialised.');
    }
    return true;
  } catch (err: any) {
    console.error('[ads] Could not load ads from Firestore, using local data:', err?.message || err);
    return false;
  }
}

async function persistAdsNow(data: RelationalDatabaseSchema) {
  const db = getAdminFirestore();
  if (!db) return;
  const batchWrites: Array<Promise<any>> = [];

  for (const [table, docId] of Object.entries(TABLE_DOCS)) {
    const items = (data as any)[table] || [];
    const json = JSON.stringify(items);
    if (lastWritten.get(docId) !== json) {
      batchWrites.push(
        db.collection(SERVER_COLLECTION).doc(docId).set({ items: JSON.parse(json), updated_at: new Date().toISOString() })
          .then(() => lastWritten.set(docId, json))
      );
    }
  }

  const settingsJson = JSON.stringify(data.ads_settings || {});
  if (lastWritten.get('ads_settings') !== settingsJson) {
    batchWrites.push(
      db.collection(SERVER_COLLECTION).doc('ads_settings').set({ value: JSON.parse(settingsJson) })
        .then(() => lastWritten.set('ads_settings', settingsJson))
    );
  }

  const buckets = groupEvents(data.ad_events || []);
  // Buckets that became empty (events purged after a campaign was deleted)
  for (const key of Array.from(lastWritten.keys())) {
    if (!key.startsWith('events:')) continue;
    const bucket = key.slice(7);
    if (!buckets.has(bucket)) {
      batchWrites.push(db.collection(EVENTS_COLLECTION).doc(bucket).delete().then(() => lastWritten.delete(key)));
    }
  }
  for (const [bucket, events] of buckets) {
    const sig = signature(events);
    if (lastWritten.get(`events:${bucket}`) !== sig) {
      batchWrites.push(
        db.collection(EVENTS_COLLECTION).doc(bucket)
          .set({ bucket, events: JSON.parse(JSON.stringify(events)) })
          .then(() => lastWritten.set(`events:${bucket}`, sig))
      );
    }
  }

  await Promise.all(batchWrites);
}

/** Debounced write of the ads data to Firestore. */
export function scheduleAdsPersist(data: RelationalDatabaseSchema) {
  if (!getAdminFirestore()) return;
  latestData = data;
  if (pendingTimer) return;
  pendingTimer = setTimeout(async () => {
    pendingTimer = null;
    if (writing) {
      scheduleAdsPersist(latestData!);
      return;
    }
    writing = true;
    try {
      await persistAdsNow(latestData!);
    } catch (err: any) {
      console.error('[ads] Failed to save ads to Firestore (will retry on next change):', err?.message || err);
      lastWritten.clear();
    } finally {
      writing = false;
    }
  }, 1500);
}
