import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import {
  requireAuth,
  AuthenticatedRequest,
  rateLimit,
  verifyFirebaseAdmin,
  bearerToken,
  signServerToken,
  verifyServerToken,
  otpHash,
  generateAdminSession,
  isJwtSecretConfigured,
  ADMIN_SESSION_HOURS,
} from '../middleware/auth.js';
import { sendTransactionalEmail, getBrevoConfig, escapeHtml, BrevoError } from '../services/brevo.js';
import { getAdminAuth } from '../services/firebaseAdmin.js';

export const authRouter = Router();

const OTP_MINUTES = 10;
const MAX_CODE_TRIES = 5;
const usedTickets = new Map<string, number>(); // jti -> expiry
const ticketTries = new Map<string, number>(); // jti -> wrong attempts

function cleanup() {
  const now = Date.now();
  for (const [k, exp] of usedTickets) if (exp < now) usedTickets.delete(k);
  if (ticketTries.size > 5000) ticketTries.clear();
}

function maskEmail(email: string) {
  const [user, domain] = email.split('@');
  return `${user.slice(0, 2)}${'*'.repeat(Math.max(1, user.length - 2))}@${domain}`;
}

async function verifyAdminForOtp(req: Request, res: Response) {
  try {
    const admin = await verifyFirebaseAdmin(bearerToken(req));
    if (!admin) {
      res.status(403).json({ success: false, error: 'This Google account is not allowed to access the admin dashboard.' });
      return undefined;
    }
    return admin;
  } catch (err: any) {
    console.error('[auth] Could not verify Google sign-in:', err?.message || err);
    res.status(503).json({
      success: false,
      error: 'Google sign-in could not be verified right now. Please try again shortly.',
    });
    return undefined;
  }
}

// Password login has been removed: admin access is Google sign-in + emailed one-time code only.
authRouter.post('/login', (_req, res) => {
  res.status(410).json({ success: false, error: 'Password login is disabled. Sign in with Google.' });
});

// GET /api/auth/otp/status - what is configured (no secrets)
authRouter.get('/otp/status', (_req, res) => {
  const cfg = getBrevoConfig();
  res.json({
    success: true,
    data: {
      emailReady: cfg.canSendEmail,
      sessionSecretReady: isJwtSecretConfigured(),
    },
  });
});

// POST /api/auth/otp/request  (Authorization: Bearer <Google/Firebase ID token>)
authRouter.post('/otp/request', rateLimit(5, 15 * 60 * 1000), async (req, res) => {
  const admin = await verifyAdminForOtp(req, res);
  if (!admin) return;
  if (!getBrevoConfig().canSendEmail) {
    return res.status(503).json({
      success: false,
      error: 'Sign-in codes cannot be sent yet. Add BREVO_API_KEY and BREVO_SENDER_EMAIL to the server settings.',
    });
  }

  const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
  const jti = crypto.randomUUID();
  const ticket = signServerToken(
    { typ: 'cwk-otp', jti, uid: admin.uid, email: admin.email, h: otpHash(code, admin.email) },
    `${OTP_MINUTES}m`
  );

  const when = new Date().toUTCString();
  const ip = escapeHtml(String(req.ip || 'unknown'));
  try {
    await sendTransactionalEmail({
      to: admin.email,
      subject: `${code} is your CodeWithKakes admin sign-in code`,
      text: `Your CodeWithKakes admin sign-in code is ${code}. It expires in ${OTP_MINUTES} minutes. If you did not try to sign in, change your Google password now.`,
      html: `<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#18181b">
<p style="font-size:20px;font-weight:800;margin:0 0 16px">Code<span style="color:#dc2626">WithKakes</span> admin</p>
<p style="font-size:15px;line-height:1.6;margin:0 0 16px">Use this code to finish signing in to your dashboard:</p>
<p style="font-size:34px;font-weight:800;letter-spacing:8px;margin:0 0 16px;font-family:'Courier New',monospace">${code}</p>
<p style="font-size:13px;line-height:1.6;color:#52525b;margin:0">It expires in ${OTP_MINUTES} minutes. Requested ${escapeHtml(when)} from IP ${ip}.<br>If this wasn't you, don't share the code and change your Google password.</p>
</div>`,
    });
  } catch (err: any) {
    const status = err instanceof BrevoError ? err.status : 500;
    console.error('[auth] Could not send OTP email:', err?.message || err);
    return res.status(status >= 400 && status < 600 ? 502 : 500).json({
      success: false,
      error: 'The sign-in code could not be sent. Check the Brevo API key and that the sender email is verified in Brevo.',
    });
  }

  res.json({ success: true, data: { ticket, sentTo: maskEmail(admin.email), expiresInMinutes: OTP_MINUTES } });
});

// POST /api/auth/otp/verify  (Authorization: Bearer <Google ID token>, body: { ticket, code })
authRouter.post('/otp/verify', rateLimit(10, 15 * 60 * 1000), async (req, res) => {
  cleanup();
  const admin = await verifyAdminForOtp(req, res);
  if (!admin) return;
  const code = String(req.body?.code || '').replace(/\D/g, '');
  const ticket = verifyServerToken<any>(String(req.body?.ticket || ''));
  if (!ticket || ticket.typ !== 'cwk-otp' || ticket.email !== admin.email || ticket.uid !== admin.uid) {
    return res.status(400).json({ success: false, error: 'This code has expired. Request a new one.', code: 'expired' });
  }
  if (usedTickets.has(ticket.jti)) {
    return res.status(400).json({ success: false, error: 'This code was already used. Request a new one.', code: 'expired' });
  }
  const tries = ticketTries.get(ticket.jti) || 0;
  if (tries >= MAX_CODE_TRIES) {
    return res.status(429).json({ success: false, error: 'Too many wrong codes. Request a new one.', code: 'expired' });
  }

  const expected = Buffer.from(ticket.h, 'hex');
  const given = Buffer.from(otpHash(code.padStart(6, '0').slice(0, 6), admin.email), 'hex');
  if (code.length !== 6 || expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) {
    ticketTries.set(ticket.jti, tries + 1);
    const left = MAX_CODE_TRIES - tries - 1;
    return res.status(401).json({ success: false, error: left > 0 ? `That code isn't right. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many wrong codes. Request a new one.' });
  }

  usedTickets.set(ticket.jti, Date.now() + OTP_MINUTES * 60 * 1000);
  ticketTries.delete(ticket.jti);

  const user = { id: admin.uid, email: admin.email, name: admin.name || 'Kakes David', avatar: admin.picture || '/kakes_david.jpeg' };
  const token = generateAdminSession(user);

  // Optional extra lock: mark the Firebase account as OTP-verified so Firestore rules
  // can require it for direct database writes (see firestore.rules).
  let databaseLock = false;
  const adminAuth = getAdminAuth();
  if (adminAuth) {
    try {
      await adminAuth.setCustomUserClaims(admin.uid, {
        cwk_admin_until: Math.floor(Date.now() / 1000) + ADMIN_SESSION_HOURS * 3600,
      });
      databaseLock = true;
    } catch (err: any) {
      console.warn('[auth] Could not set admin claim:', err?.message || err);
    }
  }

  res.json({
    success: true,
    data: {
      token,
      expiresAt: new Date(Date.now() + ADMIN_SESSION_HOURS * 3600 * 1000).toISOString(),
      databaseLock,
      user: { ...user, role: 'admin' },
    },
  });
});

// GET /api/auth/me
authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ success: true, data: req.user });
});

// POST /api/auth/logout - ends the database lock early
authRouter.post('/logout', requireAuth, async (req: AuthenticatedRequest, res) => {
  const adminAuth = getAdminAuth();
  if (adminAuth && req.user?.id) {
    try {
      await adminAuth.setCustomUserClaims(req.user.id, { cwk_admin_until: 0 });
    } catch {
      // ignore
    }
  }
  res.json({ success: true, message: 'Logged out successfully.' });
});
