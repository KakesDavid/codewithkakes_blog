import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { relationalDb } from '../db/database.js';
import { UserEntity } from '../db/schema.js';

/**
 * SECURITY NOTES
 * - Admin access = Google sign-in with an allow-listed email (ADMIN_EMAILS, default
 *   codewithkakes@gmail.com) + a one-time code emailed through Brevo.
 * - After the code is verified the server issues a short-lived admin session token
 *   (signed with JWT_SECRET). Only that session token opens /api/admin routes.
 * - A Google ID token on its own is never enough for admin routes.
 */

export function isJwtSecretConfigured(): boolean {
  const fromEnv = process.env.JWT_SECRET?.trim();
  return Boolean(fromEnv && fromEnv !== 'YOUR_SERVER_SIDE_JWT_SECRET' && fromEnv.length >= 32);
}

function resolveJwtSecret(): string {
  const fromEnv = process.env.JWT_SECRET?.trim();
  if (fromEnv && isJwtSecretConfigured()) {
    return fromEnv;
  }
  // No hardcoded fallback: generate a random secret for this process.
  // Sessions will reset on restart until JWT_SECRET (32+ chars) is set.
  console.warn('[security] JWT_SECRET is missing or too short (needs 32+ characters). Using a random per-process secret.');
  return crypto.randomBytes(48).toString('hex');
}

const JWT_SECRET = resolveJwtSecret();
export const ADMIN_SESSION_HOURS = 12;

export function signServerToken(payload: object, expiresIn: string | number): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: expiresIn as any, algorithm: 'HS256' });
}

export function verifyServerToken<T = any>(token: string): T | null {
  try {
    return jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as T;
  } catch {
    return null;
  }
}

export function otpHash(code: string, email: string): string {
  return crypto.createHmac('sha256', JWT_SECRET).update(`${email.toLowerCase()}:${code}`).digest('hex');
}

export function getAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || 'codewithkakes@gmail.com')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

function getFirebaseProjectId(): string {
  if (process.env.FIREBASE_PROJECT_ID) return process.env.FIREBASE_PROJECT_ID.trim();
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf-8');
    return JSON.parse(raw).projectId || '';
  } catch {
    return '';
  }
}

export interface AuthenticatedRequest extends Request {
  user?: Omit<UserEntity, 'password_hash'>;
}

export function hashPassword(plain: string): string {
  return bcrypt.hashSync(plain, 10);
}

export function comparePassword(plain: string, hash: string): boolean {
  if (!hash) return false;
  return bcrypt.compareSync(plain, hash);
}

export function generateAdminSession(user: { id: string; email: string; name?: string; avatar?: string }): string {
  return signServerToken(
    { typ: 'cwk-admin', mfa: true, id: user.id, email: user.email, name: user.name || 'Admin', avatar: user.avatar },
    `${ADMIN_SESSION_HOURS}h`
  );
}

// ---- Firebase ID token verification (no firebase-admin dependency needed) ----
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
let certCache: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getGoogleCerts(): Promise<Record<string, string>> {
  if (certCache && certCache.expiresAt > Date.now()) return certCache.certs;
  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) throw new Error(`Could not fetch Google signing keys (${res.status})`);
  const certs = (await res.json()) as Record<string, string>;
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') || '')?.[1] || 3600);
  certCache = { certs, expiresAt: Date.now() + maxAge * 1000 };
  return certs;
}

export async function verifyFirebaseIdToken(token: string): Promise<any | null> {
  const projectId = getFirebaseProjectId();
  if (!projectId) return null;
  const decodedHeader = jwt.decode(token, { complete: true }) as any;
  const kid = decodedHeader?.header?.kid;
  if (!kid || decodedHeader?.header?.alg !== 'RS256') return null;
  const certs = await getGoogleCerts();
  const cert = certs[kid];
  if (!cert) return null;
  try {
    return jwt.verify(token, cert, {
      algorithms: ['RS256'],
      audience: projectId,
      issuer: `https://securetoken.google.com/${projectId}`,
    });
  } catch {
    return null;
  }
}

/** Verifies a Google (Firebase) ID token AND that it belongs to an allow-listed admin email. */
export async function verifyFirebaseAdmin(token: string): Promise<{ uid: string; email: string; name?: string; picture?: string } | null> {
  if (!token) return null;
  const fb = await verifyFirebaseIdToken(token);
  const email = String(fb?.email || '').toLowerCase();
  if (!fb || fb.email_verified !== true || !getAdminEmails().includes(email)) return null;
  const provider = fb.firebase?.sign_in_provider;
  if (provider && provider !== 'google.com') return null; // Google sign-in only
  return { uid: fb.sub || fb.user_id, email, name: fb.name, picture: fb.picture };
}

export function bearerToken(req: Request): string {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  return token && token !== 'null' && token !== 'undefined' ? token : '';
}

export async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = bearerToken(req);
  if (!token) {
    return res.status(401).json({ success: false, error: 'Authentication required. Please log in.' });
  }

  const session = verifyServerToken<any>(token);
  if (session && session.typ === 'cwk-admin' && session.mfa === true && getAdminEmails().includes(String(session.email).toLowerCase())) {
    req.user = {
      id: session.id,
      email: session.email,
      name: session.name || 'Admin',
      role: 'admin',
      avatar: session.avatar || '/kakes_david.jpeg',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    return next();
  }

  return res.status(401).json({ success: false, error: 'Your admin session has expired. Please sign in again.', code: 'session_expired' });
}

/** Returns true when the request carries a valid admin/author token (used for draft previews). */
export async function isAuthenticatedRequest(req: Request): Promise<boolean> {
  return new Promise((resolve) => {
    const fakeRes: any = { status: () => ({ json: () => resolve(false) }) };
    requireAuth(req as AuthenticatedRequest, fakeRes, () => resolve(true));
  });
}

export function requireRole(allowedRoles: ('admin' | 'author')[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: 'Unauthorized.' });
    }
    if (!allowedRoles.includes(req.user.role as any)) {
      return res.status(403).json({ success: false, error: 'Forbidden: Insufficient privileges for this operation.' });
    }
    next();
  };
}

// ---- Simple in-memory rate limiter (login brute-force protection) ----
const attempts = new Map<string, { count: number; resetAt: number }>();
export function rateLimit(maxAttempts: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    const entry = attempts.get(key);
    if (!entry || entry.resetAt < now) {
      attempts.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    entry.count += 1;
    if (entry.count > maxAttempts) {
      res.setHeader('Retry-After', Math.ceil((entry.resetAt - now) / 1000).toString());
      return res.status(429).json({ success: false, error: 'Too many attempts. Please wait and try again.' });
    }
    next();
  };
}
