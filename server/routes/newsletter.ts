import { Router } from 'express';
import { relationalDb } from '../db/database.js';
import { requireAuth, requireRole, rateLimit, AuthenticatedRequest } from '../middleware/auth.js';
import {
  addContactToList,
  getBrevoConfig,
  getListSummary,
  listRecentCampaigns,
  createAndSendCampaign,
  renderNewsletterHtml,
  escapeHtml,
  BrevoError,
} from '../services/brevo.js';
import { getServerBaseUrl } from '../seo/serverSeo.js';

export const newsletterRouter = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function siteUrl(): string {
  return getServerBaseUrl().replace(/\/$/, '');
}

// POST /api/newsletter  - public sign-up (adds the reader to your Brevo list)
newsletterRouter.post('/', rateLimit(5, 60 * 60 * 1000), async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const name = req.body?.name ? String(req.body.name).trim().slice(0, 80) : undefined;
  const role = req.body?.role ? String(req.body.role).trim().slice(0, 60) : undefined;
  // Honeypot field: real readers never fill it
  if (req.body?.website) return res.json({ success: true, message: 'Thanks for subscribing!' });

  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
  }

  try {
    relationalDb.subscribeNewsletter(email, name);
  } catch {
    // local copy is best-effort
  }

  const cfg = getBrevoConfig();
  if (!cfg.canManageList) {
    return res.json({ success: true, brevo: false, message: "You're subscribed. Welcome to CodeWithKakes!" });
  }
  try {
    await addContactToList(email, name, role ? { JOB_TITLE: role } : undefined);
    return res.json({ success: true, brevo: true, message: "You're subscribed. Welcome to CodeWithKakes!" });
  } catch (err: any) {
    console.error('[newsletter] Brevo contact error:', err?.message || err);
    return res.status(502).json({ success: false, error: "We couldn't add you right now. Please try again in a minute." });
  }
});

// GET /api/newsletter (admin) - local sign-ups recorded by this server
newsletterRouter.get('/', requireAuth, requireRole(['admin']), (_req, res) => {
  const subscribers = relationalDb.getSubscribers();
  res.json({ success: true, count: subscribers.length, data: subscribers });
});

// GET /api/newsletter/brevo/overview (admin)
newsletterRouter.get('/brevo/overview', requireAuth, requireRole(['admin']), async (_req, res) => {
  const cfg = getBrevoConfig();
  const data: any = {
    connected: Boolean(cfg.apiKey),
    canSend: cfg.canSendEmail && cfg.canManageList,
    senderEmail: cfg.senderEmail || null,
    listId: cfg.listId || null,
    list: null,
    campaigns: [],
  };
  if (!cfg.apiKey) return res.json({ success: true, data });
  try {
    data.list = await getListSummary();
    data.campaigns = await listRecentCampaigns(10);
  } catch (err: any) {
    data.error = err?.message || 'Could not reach Brevo.';
  }
  res.json({ success: true, data });
});

function textToHtml(body: string): string {
  const linkify = (s: string) =>
    s.replace(/(https?:\/\/[^\s<]+)/g, (u) => `<a href="${u}" style="color:#dc2626;">${u}</a>`);
  const inline = (s: string) =>
    linkify(escapeHtml(s))
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>');
  return body
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      if (block.startsWith('## ')) return `<h2 style="font-size:20px;line-height:1.3;margin:24px 0 8px;color:#0f172a;">${inline(block.slice(3))}</h2>`;
      if (block.startsWith('# ')) return `<h1 style="font-size:24px;line-height:1.25;margin:0 0 12px;color:#0f172a;">${inline(block.slice(2))}</h1>`;
      const lines = block.split('\n');
      if (lines.every((l) => /^[-*] /.test(l.trim()))) {
        return `<ul style="padding-left:20px;margin:0 0 16px;">${lines.map((l) => `<li style="margin:0 0 6px;">${inline(l.trim().slice(2))}</li>`).join('')}</ul>`;
      }
      return `<p style="margin:0 0 16px;">${lines.map(inline).join('<br>')}</p>`;
    })
    .join('\n');
}

function articleCardsHtml(articles: Array<{ title: string; excerpt?: string; url: string; image?: string }>): string {
  if (!articles.length) return '';
  return articles
    .map(
      (a) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;border:1px solid #e4e4e7;border-radius:10px;overflow:hidden;">
${a.image ? `<tr><td><a href="${a.url}"><img src="${a.image}" alt="" width="544" style="display:block;width:100%;height:auto;border:0;"></a></td></tr>` : ''}
<tr><td style="padding:14px 16px;">
<a href="${a.url}" style="font-size:17px;font-weight:700;line-height:1.35;color:#0f172a;text-decoration:none;">${escapeHtml(a.title)}</a>
${a.excerpt ? `<p style="margin:6px 0 10px;font-size:14px;line-height:1.55;color:#52525b;">${escapeHtml(a.excerpt)}</p>` : ''}
<a href="${a.url}" style="font-size:14px;font-weight:700;color:#dc2626;text-decoration:none;">Read the article &rarr;</a>
</td></tr></table>`
    )
    .join('\n');
}

// POST /api/newsletter/brevo/send (admin) - body: { subject, previewText, body, articles, mode: 'test'|'send', testEmail }
newsletterRouter.post('/brevo/send', requireAuth, requireRole(['admin']), rateLimit(20, 60 * 60 * 1000), async (req: AuthenticatedRequest, res) => {
  const subject = String(req.body?.subject || '').trim().slice(0, 200);
  const previewText = String(req.body?.previewText || '').trim().slice(0, 200);
  const body = String(req.body?.body || '').trim().slice(0, 50000);
  const mode = req.body?.mode === 'send' ? 'send' : 'test';
  const testEmail = String(req.body?.testEmail || req.user?.email || '').trim().toLowerCase();
  const base = siteUrl();
  const articles = Array.isArray(req.body?.articles)
    ? req.body.articles.slice(0, 6).map((a: any) => {
        const slug = String(a?.slug || '').replace(/[^a-z0-9-]/gi, '');
        const image = String(a?.image || '');
        return {
          title: String(a?.title || '').slice(0, 200),
          excerpt: String(a?.excerpt || '').slice(0, 300),
          url: `${base}/article/${slug}`,
          image: /^https:\/\//.test(image) ? image : undefined,
        };
      }).filter((a: any) => a.title)
    : [];

  if (!subject) return res.status(400).json({ success: false, error: 'Add a subject line.' });
  if (!body && !articles.length) return res.status(400).json({ success: false, error: 'Write a message or pick at least one article.' });
  if (mode === 'test' && !EMAIL_RE.test(testEmail)) return res.status(400).json({ success: false, error: 'Enter a valid test email.' });
  if (mode === 'send' && req.body?.confirm !== 'SEND') {
    return res.status(400).json({ success: false, error: 'Confirmation missing.' });
  }

  const html = renderNewsletterHtml({
    bodyHtml: `${textToHtml(body)}${articleCardsHtml(articles)}`,
    previewText,
    siteUrl: base,
  });

  try {
    const result = await createAndSendCampaign({ subject, previewText, html, mode, testEmails: [testEmail] });
    res.json({
      success: true,
      data: result,
      message: mode === 'test' ? `Test email sent to ${testEmail}.` : 'Your newsletter is on its way to your subscribers.',
    });
  } catch (err: any) {
    const status = err instanceof BrevoError && err.status === 503 ? 503 : 502;
    res.status(status).json({ success: false, error: err?.message || 'Brevo could not send this newsletter.' });
  }
});
