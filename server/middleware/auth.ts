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
 * - There is NO development "auto-admin" fallback any more. Every protected route
 *   needs a real, verified token.
 * - Tokens are accepted only if they are either:
 *     1. A server JWT signed with JWT_SECRET (email/password login), or
 *     2. A Firebase ID token whose signature is verified against Google's public keys,
 *        for this Firebase project, from a verified email listed in ADMIN_EMAILS.
 */

function resolveJwtSecret(): string {
  const fromEnv = process.env.JWT_SECRET?.trim();
  if (fromEnv && fromEnv !== 'YOUR_SERVER_SIDE_JWT_SECRET' && fromEnv.length >= 32) {
    return fromEnv;
  }
  // No hardcoded fallback: generate a random secret for this process.
  // Sessions will reset on restart until JWT_SECRET (32+ chars) is set.
  console.warn('[security] JWT_SECRET is missing or too short (needs 32+ characters). Using a random per-process secret.');
  return crypto.randomBytes(48).toString('hex');
}

const JWT_SECRET = resolveJwtSecret();
const JWT_EXPIRES_IN = '7d';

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

export function generateToken(user: UserEntity): string {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name, typ: 'cwk' },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN, algorithm: 'HS256' }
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

async function verifyFirebaseIdToken(token: string): Promise<any | null> {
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

export async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token || token === 'null' || token === 'undefined') {
    return res.status(401).json({ success: false, error: 'Authentication required. Please log in.' });
  }

  try {
    // 1. Server-issued JWT (email/password login)
    try {
      const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as { id: string };
      const user = relationalDb.findUserById(decoded.id);
      if (!user) {
        return res.status(401).json({ success: false, error: 'Account no longer exists.' });
      }
      const { password_hash, ...safeUser } = user;
      req.user = safeUser;
      return next();
    } catch {
      // not a server JWT; try Firebase below
    }

    // 2. Firebase ID token (Google sign-in) - signature verified, admin email allow-list
    const fb = await verifyFirebaseIdToken(token);
    const email = String(fb?.email || '').toLowerCase();
    if (fb && fb.email_verified === true && getAdminEmails().includes(email)) {
      req.user = {
        id: fb.sub || fb.user_id,
        email,
        name: fb.name || 'Admin',
        role: 'admin',
        avatar: fb.picture || '/kakes_david.jpeg',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      return next();
    }

    return res.status(401).json({ success: false, error: 'Invalid or expired authentication token.' });
  } catch (err) {
    console.error('[auth] verification error:', err);
    return res.status(401).json({ success: false, error: 'Could not verify your session. Please log in again.' });
  }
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
