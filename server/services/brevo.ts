/**
 * Brevo (formerly Sendinblue) integration.
 *  - Transactional email: admin sign-in codes (OTP)
 *  - Contacts: newsletter sign-ups are added to your Brevo list
 *  - Email campaigns: send newsletters to the list from the admin dashboard
 *
 * Environment:
 *   BREVO_API_KEY        API key from Brevo > SMTP & API > API keys (server only, never VITE_)
 *   BREVO_LIST_ID        Numeric ID of the newsletter list (Brevo > Contacts > Lists)
 *   BREVO_SENDER_EMAIL   A sender address verified in Brevo (Brevo > Senders, domains)
 *   BREVO_SENDER_NAME    Optional, defaults to "CodeWithKakes"
 */
const BREVO_BASE = 'https://api.brevo.com/v3';

export function getBrevoConfig() {
  const apiKey = (process.env.BREVO_API_KEY || '').trim();
  const listId = Number((process.env.BREVO_LIST_ID || '').trim()) || 0;
  const senderEmail = (process.env.BREVO_SENDER_EMAIL || '').trim();
  const senderName = (process.env.BREVO_SENDER_NAME || 'CodeWithKakes').trim();
  return {
    apiKey,
    listId,
    senderEmail,
    senderName,
    canSendEmail: Boolean(apiKey && senderEmail),
    canManageList: Boolean(apiKey && listId),
  };
}

export class BrevoError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.status = status;
  }
}

async function brevoFetch(pathName: string, init: { method?: string; body?: any } = {}) {
  const { apiKey } = getBrevoConfig();
  if (!apiKey) throw new BrevoError('Brevo is not connected yet: set BREVO_API_KEY on the server.', 503);
  const res = await fetch(`${BREVO_BASE}${pathName}`, {
    method: init.method || 'GET',
    headers: {
      'api-key': apiKey,
      accept: 'application/json',
      'content-type': 'application/json',
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!res.ok) {
    const msg = json?.message || json?.code || text || `HTTP ${res.status}`;
    throw new BrevoError(`Brevo: ${msg}`, res.status);
  }
  return json;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendTransactionalEmail(params: { to: string; subject: string; html: string; text?: string }) {
  const cfg = getBrevoConfig();
  if (!cfg.canSendEmail) {
    throw new BrevoError('Email sending is not set up: add BREVO_API_KEY and BREVO_SENDER_EMAIL on the server.', 503);
  }
  return brevoFetch('/smtp/email', {
    method: 'POST',
    body: {
      sender: { email: cfg.senderEmail, name: cfg.senderName },
      to: [{ email: params.to }],
      subject: params.subject,
      htmlContent: params.html,
      textContent: params.text,
    },
  });
}

export async function addContactToList(email: string, name?: string, extra?: Record<string, any>) {
  const cfg = getBrevoConfig();
  if (!cfg.canManageList) return { skipped: true };
  const attributes: Record<string, any> = {};
  if (name) attributes.FIRSTNAME = name.slice(0, 80);
  if (extra) Object.assign(attributes, extra);
  await brevoFetch('/contacts', {
    method: 'POST',
    body: { email, attributes, listIds: [cfg.listId], updateEnabled: true },
  });
  return { skipped: false };
}

export async function getListSummary() {
  const cfg = getBrevoConfig();
  if (!cfg.canManageList) return null;
  const list = await brevoFetch(`/contacts/lists/${cfg.listId}`);
  return {
    id: list?.id,
    name: list?.name,
    subscribers: list?.uniqueSubscribers ?? list?.totalSubscribers ?? 0,
    blacklisted: list?.totalBlacklisted ?? 0,
  };
}

export async function listRecentCampaigns(limit = 10) {
  const data = await brevoFetch(`/emailCampaigns?limit=${limit}&offset=0&sort=desc&statistics=globalStats`);
  return (data?.campaigns || []).map((c: any) => ({
    id: c.id,
    name: c.name,
    subject: c.subject,
    status: c.status,
    sentDate: c.sentDate,
    createdAt: c.createdAt,
    stats: c.statistics?.globalStats
      ? {
          delivered: c.statistics.globalStats.delivered,
          opens: c.statistics.globalStats.uniqueViews,
          clicks: c.statistics.globalStats.uniqueClicks,
        }
      : undefined,
  }));
}

export async function createAndSendCampaign(params: {
  subject: string;
  previewText?: string;
  html: string;
  mode: 'test' | 'send';
  testEmails?: string[];
}) {
  const cfg = getBrevoConfig();
  if (!cfg.canSendEmail || !cfg.canManageList) {
    throw new BrevoError('Newsletter sending needs BREVO_API_KEY, BREVO_SENDER_EMAIL and BREVO_LIST_ID on the server.', 503);
  }
  const created = await brevoFetch('/emailCampaigns', {
    method: 'POST',
    body: {
      name: `${params.mode === 'test' ? '[TEST] ' : ''}${params.subject}`.slice(0, 180) + ` - ${new Date().toISOString().slice(0, 16)}`,
      subject: params.subject,
      previewText: params.previewText || undefined,
      sender: { email: cfg.senderEmail, name: cfg.senderName },
      htmlContent: params.html,
      recipients: { listIds: [cfg.listId] },
      inlineImageActivation: false,
    },
  });
  const campaignId = created?.id;
  if (!campaignId) throw new BrevoError('Brevo did not return a campaign ID.');

  if (params.mode === 'test') {
    await brevoFetch(`/emailCampaigns/${campaignId}/sendTest`, {
      method: 'POST',
      body: { emailTo: params.testEmails || [] },
    });
  } else {
    await brevoFetch(`/emailCampaigns/${campaignId}/sendNow`, { method: 'POST' });
  }
  return { campaignId };
}

/** Wraps newsletter body HTML in a clean, mobile-friendly email layout with an unsubscribe link. */
export function renderNewsletterHtml(params: { bodyHtml: string; previewText?: string; siteUrl: string }) {
  const site = params.siteUrl.replace(/\/$/, '');
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CodeWithKakes</title></head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b;">
<span style="display:none;max-height:0;overflow:hidden;">${escapeHtml(params.previewText || '')}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;">
<tr><td style="padding:24px 28px;border-bottom:1px solid #eee;">
<a href="${site}" style="text-decoration:none;font-size:22px;font-weight:800;color:#0f172a;">Code<span style="color:#dc2626;">WithKakes</span></a>
</td></tr>
<tr><td style="padding:28px;font-size:16px;line-height:1.65;color:#27272a;">${params.bodyHtml}</td></tr>
<tr><td style="padding:20px 28px;background:#fafafa;border-top:1px solid #eee;font-size:12px;line-height:1.6;color:#71717a;">
You are receiving this because you subscribed at <a href="${site}" style="color:#dc2626;">codewithkakes.com</a>.<br>
<a href="{{ unsubscribe }}" style="color:#71717a;">Unsubscribe</a>
</td></tr>
</table>
</td></tr></table>
</body></html>`;
}
