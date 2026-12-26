/**
 * Firebase Admin (server-side) access.
 *
 * Used to keep ad campaigns, advertisers and ad stats in Firestore so they survive
 * server restarts and redeploys (the local JSON file is wiped whenever the host restarts),
 * and to mark the admin's Firebase account as "OTP verified" for Firestore rules.
 *
 * Credentials, in order:
 *   1. FIREBASE_SERVICE_ACCOUNT  - the full service-account JSON (or base64 of it)
 *   2. Application Default Credentials (works automatically on Google Cloud Run / AI Studio)
 * If neither works, the server falls back to the local JSON file (fine for local development).
 */
import fs from 'fs';
import path from 'path';
import { initializeApp, getApps, cert, applicationDefault, App } from 'firebase-admin/app';
import { getFirestore, Firestore } from 'firebase-admin/firestore';
import { getAuth, Auth } from 'firebase-admin/auth';

interface AppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function readAppletConfig(): AppletConfig {
  try {
    return JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf-8'));
  } catch {
    return {};
  }
}

let app: App | null = null;
let firestore: Firestore | null = null;
let initError: string | null = null;
let initialized = false;

function parseServiceAccount(raw: string): any | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    try {
      return JSON.parse(Buffer.from(trimmed, 'base64').toString('utf-8'));
    } catch {
      return null;
    }
  }
}

function init() {
  if (initialized) return;
  initialized = true;
  if (process.env.DISABLE_FIREBASE_ADMIN === 'true') {
    initError = 'Disabled by DISABLE_FIREBASE_ADMIN.';
    return;
  }
  const cfg = readAppletConfig();
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim() || cfg.projectId;
  try {
    const sa = parseServiceAccount(process.env.FIREBASE_SERVICE_ACCOUNT || '');
    const existing = getApps().find((a) => a.name === 'cwk-admin');
    if (existing) {
      app = existing;
    } else if (sa) {
      app = initializeApp({ credential: cert(sa), projectId: sa.project_id || projectId }, 'cwk-admin');
    } else if (process.env.K_SERVICE || process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.USE_GOOGLE_ADC === 'true') {
      // Running on Google Cloud (Cloud Run sets K_SERVICE) or ADC explicitly configured
      app = initializeApp({ credential: applicationDefault(), projectId }, 'cwk-admin');
    } else {
      initError = 'No FIREBASE_SERVICE_ACCOUNT set and not running on Google Cloud.';
      return;
    }
    const databaseId = process.env.FIRESTORE_DATABASE_ID?.trim() || cfg.firestoreDatabaseId;
    firestore = databaseId && databaseId !== '(default)' ? getFirestore(app, databaseId) : getFirestore(app);
    firestore.settings({ ignoreUndefinedProperties: true });
  } catch (err: any) {
    initError = err?.message || String(err);
    app = null;
    firestore = null;
  }
}

export function getAdminFirestore(): Firestore | null {
  init();
  return firestore;
}

export function getAdminAuth(): Auth | null {
  init();
  return app ? getAuth(app) : null;
}

export function getFirebaseAdminStatus(): { available: boolean; error?: string } {
  init();
  return firestore ? { available: true } : { available: false, error: initError || 'Not configured' };
}
