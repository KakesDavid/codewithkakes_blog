import { Router, Response } from 'express';
import { relationalDb, adsStorageReady } from '../db/database.js';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/auth.js';
import { runScheduledAssetCleanup, destroyCloudinaryAsset } from '../services/cloudinaryCleanup.js';

export const adsRouter = Router();

// Wait until ads have been loaded from durable storage before serving or editing them.
adsRouter.use(async (_req, _res, next) => {
  try {
    await Promise.race([adsStorageReady, new Promise((r) => setTimeout(r, 8000))]);
  } catch {
    // fall through with local data
  }
  next();
});

const BOT_UA = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegrambot|preview|curl|wget|python|headless|lighthouse/i;
function isLikelyBot(ua?: string) {
  return !ua || BOT_UA.test(ua);
}

// De-duplicate events: one impression/click per visitor, campaign and placement every 30 minutes
const recentEvents = new Map<string, number>();
const ipEventCounts = new Map<string, { count: number; resetAt: number }>();
function shouldCountEvent(ip: string, campaignId: string, placementId: string, type: string): boolean {
  const now = Date.now();
  const ipEntry = ipEventCounts.get(ip);
  if (!ipEntry || ipEntry.resetAt < now) {
    ipEventCounts.set(ip, { count: 1, resetAt: now + 60 * 60 * 1000 });
  } else if (++ipEntry.count > 300) {
    return false; // more than 300 events/hour from one address is not a real reader
  }
  const key = `${ip}|${campaignId}|${placementId}|${type}`;
  const last = recentEvents.get(key);
  if (last && now - last < 30 * 60 * 1000) return false;
  recentEvents.set(key, now);
  if (recentEvents.size > 50000) {
    for (const [k, t] of recentEvents) if (now - t > 30 * 60 * 1000) recentEvents.delete(k);
  }
  return true;
}

function displayDomain(url?: string): string {
  try {
    return new URL(sanitizeUrl(url)).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function labelFor(kind?: string, custom?: string): string {
  if (custom && custom.trim() && custom.trim().toLowerCase() !== 'sponsored') return custom.trim();
  if (kind === 'affiliate') return 'Affiliate';
  if (kind === 'own') return 'From CodeWithKakes';
  return 'Sponsored';
}

function sanitizeUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (!/^https?:\/\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

// ==============================================================
// 1. PUBLIC AD SERVING & CLICK REDIRECT (Non-blocking, fast)
// ==============================================================

/**
 * GET /api/ads/serve?placement=...&category=...
 * Public engine: returns eligible active ads for placement with minimal public data
 */
adsRouter.get('/serve', (req, res) => {
  const placementId = (req.query.placement as string) || '';
  const categorySlug = (req.query.category as string) || undefined;

  if (!placementId) {
    return res.status(400).json({ success: false, error: 'Placement ID is required.' });
  }

  try {
    const eligible = relationalDb.getEligibleAdsForPlacement(placementId, categorySlug);

    if (eligible.length === 0) {
      return res.json({ success: true, data: [] });
    }

    // Format safe public payloads with server tracking click URLs
    const safePayloads = eligible.map((c) => {
      const clickUrl = `/api/ads/click/${encodeURIComponent(c.id)}?placement=${encodeURIComponent(c.placement_id)}`;
      const advertiser = c.advertiser_id ? relationalDb.getAdvertiserById(c.advertiser_id) : undefined;
      const kind = c.ad_kind || (c.advertiser_id ? 'sponsor' : 'own');

      return {
        campaign_id: c.id,
        placement_id: c.placement_id,
        ad_format: c.ad_format,
        headline: c.headline,
        description: c.description,
        image_url: c.image_url,
        mobile_image_url: c.mobile_image_url,
        alt_text: c.alt_text || c.headline || 'Sponsored advertisement',
        cta_label: c.cta_label || 'Learn More',
        advertiser_name: advertiser?.name || (kind === 'own' ? 'CodeWithKakes' : displayDomain(c.destination_url) || 'Partner'),
        sponsored_label: labelFor(kind, c.sponsored_label),
        ad_kind: kind,
        display_domain: displayDomain(c.destination_url || c.carousel_items?.[0]?.destination_url),
        click_url: clickUrl,
        carousel_items: c.carousel_items?.map((item) => ({
          ...item,
          click_url: `/api/ads/click/${encodeURIComponent(c.id)}?placement=${encodeURIComponent(c.placement_id)}&item=${encodeURIComponent(item.id)}`,
        })),
        popup_config:
          c.ad_format === 'popup' || c.placement_id === 'global_popup'
            ? {
                delay_seconds: c.popup_delay_seconds || 5,
                scroll_threshold: c.popup_scroll_threshold || 0,
                frequency_cap_hours: c.popup_frequency_cap_hours || 24,
                allow_mobile: c.popup_allow_mobile !== false,
              }
            : undefined,
      };
    });

    return res.json({ success: true, data: safePayloads });
  } catch (err: any) {
    console.error('Ad serving error:', err);
    // Graceful fallback: return empty array rather than breaking page
    return res.json({ success: true, data: [] });
  }
});

/**
 * POST /api/ads/event (Public impression logging)
 * Records impressions safely with rate-limiting / deduplication
 */
adsRouter.post('/event', (req, res) => {
  const { campaign_id, placement_id, event_type, session_id, page_path, device_type, referrer } = req.body;

  if (!campaign_id || !placement_id || !event_type) {
    return res.status(400).json({ success: false, error: 'Missing event parameters.' });
  }

  if (event_type !== 'impression' && event_type !== 'click') {
    return res.status(400).json({ success: false, error: 'Invalid event type.' });
  }

  // Verify campaign exists
  const campaign = relationalDb.getCampaignById(campaign_id);
  if (!campaign) {
    return res.status(404).json({ success: false, error: 'Campaign not found.' });
  }

  // Only impressions are reported by the browser; clicks are counted by the /click redirect.
  if (event_type !== 'impression') {
    return res.json({ success: true });
  }
  if (isLikelyBot(req.headers['user-agent']) || !shouldCountEvent(req.ip || 'unknown', campaign_id, placement_id, 'impression')) {
    return res.json({ success: true });
  }

  relationalDb.recordAdEvent({
    campaign_id,
    placement_id: String(placement_id).slice(0, 64),
    event_type,
    session_id: session_id ? String(session_id).slice(0, 64) : undefined,
    page_path: page_path ? String(page_path).slice(0, 300) : undefined,
    device_type: ['desktop', 'tablet', 'mobile'].includes(device_type) ? device_type : undefined,
    referrer: referrer ? String(referrer).slice(0, 300) : undefined,
  });

  return res.json({ success: true });
});

/**
 * GET /api/ads/click/:campaignId
 * Tracks click and safely redirects to trusted destination URL
 */
adsRouter.get('/click/:campaignId', (req, res: Response) => {
  const { campaignId } = req.params;
  const placementId = String((req.query.placement as string) || 'unknown').slice(0, 64);
  const itemId = (req.query.item as string) || undefined;

  const campaign = relationalDb.getCampaignById(campaignId);
  if (!campaign) {
    return res.redirect(302, '/');
  }

  // Destination comes only from the campaign itself (never from the URL), so this
  // endpoint cannot be abused to redirect people to arbitrary sites.
  const item = itemId ? campaign.carousel_items?.find((i) => i.id === itemId) : undefined;
  const destination = sanitizeUrl(item?.destination_url || campaign.destination_url);
  if (!destination) {
    return res.redirect(302, '/');
  }

  if (!isLikelyBot(req.headers['user-agent']) && shouldCountEvent(req.ip || 'unknown', campaign.id, placementId, 'click')) {
    relationalDb.recordAdEvent({
      campaign_id: campaign.id,
      placement_id: placementId,
      event_type: 'click',
      page_path: String(req.headers.referer || '/').slice(0, 300),
      referrer: req.headers.referer ? String(req.headers.referer).slice(0, 300) : undefined,
    });
  }

  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  return res.redirect(302, destination);
});

// ==============================================================
// 2. ADMIN ADVERTISERS CRUD
// ==============================================================

adsRouter.get('/advertisers', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res) => {
  const search = req.query.search as string;
  const includeArchived = req.query.include_archived === 'true';
  const advertisers = relationalDb.getAdvertisers({ search, includeArchived });

  // Attach active campaign count
  const allCampaigns = relationalDb.getCampaigns();
  const enriched = advertisers.map((adv) => ({
    ...adv,
    campaign_count: allCampaigns.filter((c) => c.advertiser_id === adv.id).length,
  }));

  return res.json({ success: true, data: enriched });
});

adsRouter.get('/advertisers/:id', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res) => {
  const advertiser = relationalDb.getAdvertiserById(req.params.id);
  if (!advertiser) {
    return res.status(404).json({ success: false, error: 'Advertiser not found.' });
  }

  const campaigns = relationalDb.getCampaigns({ advertiserId: advertiser.id });
  return res.json({ success: true, data: { ...advertiser, campaigns } });
});

adsRouter.post('/advertisers', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res) => {
  const { name, contact_name, email, phone, website_url, description, internal_notes } = req.body;

  const cleanName = (name || '').trim();
  if (!cleanName) {
    return res.status(400).json({ success: false, error: 'Advertiser name is required.' });
  }

  const cleanContact = (contact_name || cleanName).trim();
  const cleanEmail = (email || `sponsor@${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'partner'}.com`).trim();

  const created = relationalDb.createAdvertiser({
    name: cleanName,
    contact_name: cleanContact,
    email: cleanEmail,
    phone: phone?.trim(),
    website_url: website_url?.trim(),
    description: description?.trim(),
    internal_notes: internal_notes?.trim(),
  });

  return res.status(201).json({ success: true, data: created });
});

adsRouter.put('/advertisers/:id', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res) => {
  const updated = relationalDb.updateAdvertiser(req.params.id, req.body);
  if (!updated) {
    return res.status(404).json({ success: false, error: 'Advertiser not found.' });
  }
  return res.json({ success: true, data: updated });
});

adsRouter.delete('/advertisers/:id', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res) => {
  const success = relationalDb.deleteAdvertiser(req.params.id);
  if (!success) {
    return res.status(404).json({ success: false, error: 'Advertiser not found.' });
  }
  return res.json({ success: true, message: 'Advertiser deleted successfully.' });
});

adsRouter.patch('/advertisers/:id/archive', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res) => {
  const isArchived = req.body.is_archived !== undefined ? Boolean(req.body.is_archived) : true;
  const updated = relationalDb.archiveAdvertiser(req.params.id, isArchived);
  if (!updated) {
    return res.status(404).json({ success: false, error: 'Advertiser not found.' });
  }
  return res.json({ success: true, data: updated });
});

// ==============================================================
// 3. ADMIN CAMPAIGNS CRUD & LIFECYCLE
// ==============================================================

adsRouter.get('/campaigns', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res) => {
  relationalDb.syncCampaignSchedules();

  const advertiserId = req.query.advertiser_id as string;
  const placementId = req.query.placement_id as string;
  const status = req.query.status as string;
  const search = req.query.search as string;

  const campaigns = relationalDb.getCampaigns({ advertiserId, placementId, status, search });
  const advertisers = relationalDb.getAdvertisers({ includeArchived: true });

  // Attach advertiser and real database analytics
  const enriched = campaigns.map((c) => {
    const adv = advertisers.find((a) => a.id === c.advertiser_id);
    const analytics = relationalDb.getAdAnalyticsSummary({ campaignId: c.id });

    return {
      ...c,
      advertiser: adv,
      impressions_count: analytics.total_impressions,
      clicks_count: analytics.total_clicks,
      ctr: analytics.ctr,
    };
  });

  return res.json({ success: true, data: enriched });
});

adsRouter.get('/campaigns/:id', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res) => {
  relationalDb.syncCampaignSchedules();

  const campaign = relationalDb.getCampaignById(req.params.id);
  if (!campaign) {
    return res.status(404).json({ success: false, error: 'Campaign not found.' });
  }

  const advertiser = relationalDb.getAdvertiserById(campaign.advertiser_id);
  const analytics = relationalDb.getAdAnalyticsSummary({ campaignId: campaign.id });
  const assets = relationalDb.getAdAssets({ campaignId: campaign.id });

  return res.json({
    success: true,
    data: {
      ...campaign,
      advertiser,
      impressions_count: analytics.total_impressions,
      clicks_count: analytics.total_clicks,
      ctr: analytics.ctr,
      assets,
    },
  });
});

adsRouter.post('/campaigns', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res) => {
  const {
    name,
    advertiser_id,
    ad_format,
    placement_id,
    start_at,
    end_at,
    destination_url,
    image_url,
  } = req.body;

  if (!name?.trim() || !ad_format || !placement_id || !start_at || !end_at) {
    return res.status(400).json({ success: false, error: 'Required fields are missing: campaign name, format, placement, and timeline are required.' });
  }

  const startDate = new Date(start_at);
  const endDate = new Date(end_at);
  if (isNaN(startDate.getTime()) || isNaN(endDate.getTime()) || endDate <= startDate) {
    return res.status(400).json({ success: false, error: 'Campaign end date must be after start date.' });
  }

  if (ad_format !== 'carousel' && (!destination_url?.trim() || !image_url?.trim())) {
    return res.status(400).json({ success: false, error: 'Destination URL and creative image are required for banners.' });
  }

  const ad_kind = ['sponsor', 'affiliate', 'own'].includes(req.body.ad_kind) ? req.body.ad_kind : (advertiser_id ? 'sponsor' : 'own');
  if (ad_kind === 'sponsor' && !advertiser_id) {
    return res.status(400).json({ success: false, error: 'Choose the advertiser who paid for this sponsored ad.' });
  }

  const sanitizedBody = {
    ...req.body,
    ad_kind,
    advertiser_id: ad_kind === 'sponsor' ? advertiser_id : '',
    destination_url: sanitizeUrl(req.body.destination_url),
    carousel_items: Array.isArray(req.body.carousel_items)
      ? req.body.carousel_items.map((item: any) => ({ ...item, destination_url: sanitizeUrl(item.destination_url) }))
      : req.body.carousel_items,
    created_by: req.user?.id || 'admin',
  };

  const created = relationalDb.createCampaign(sanitizedBody);

  return res.status(201).json({ success: true, data: created });
});

adsRouter.put('/campaigns/:id', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res) => {
  const payload = {
    ...req.body,
    ...(req.body.ad_kind && !['sponsor', 'affiliate', 'own'].includes(req.body.ad_kind) ? { ad_kind: 'sponsor' } : {}),
    ...(req.body.destination_url ? { destination_url: sanitizeUrl(req.body.destination_url) } : {}),
    ...(req.body.carousel_items ? {
      carousel_items: req.body.carousel_items.map((item: any) => ({ ...item, destination_url: sanitizeUrl(item.destination_url) }))
    } : {}),
  };
  const updated = relationalDb.updateCampaign(req.params.id, payload);
  if (!updated) {
    return res.status(404).json({ success: false, error: 'Campaign not found.' });
  }
  return res.json({ success: true, data: updated });
});

adsRouter.post('/campaigns/:id/duplicate', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res) => {
  const duplicated = relationalDb.duplicateCampaign(req.params.id);
  if (!duplicated) {
    return res.status(404).json({ success: false, error: 'Campaign not found.' });
  }
  return res.json({ success: true, data: duplicated });
});

adsRouter.patch('/campaigns/:id/status', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res) => {
  const { status } = req.body;
  const validStatuses = ['draft', 'pending_approval', 'scheduled', 'active', 'paused', 'completed', 'expired', 'archived'];

  if (!validStatuses.includes(status)) {
    return res.status(400).json({ success: false, error: `Invalid status: ${status}` });
  }

  const updated = relationalDb.updateCampaign(req.params.id, { status });
  if (!updated) {
    return res.status(404).json({ success: false, error: 'Campaign not found.' });
  }
  return res.json({ success: true, data: updated });
});

adsRouter.delete('/campaigns/:id', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res) => {
  const ok = relationalDb.deleteCampaign(req.params.id);
  if (!ok) {
    return res.status(404).json({ success: false, error: 'Campaign not found.' });
  }
  return res.json({ success: true, message: 'Campaign deleted.' });
});

// ==============================================================
// 4. ADMIN DASHBOARD METRICS & ANALYTICS
// ==============================================================

adsRouter.get('/dashboard-metrics', requireAuth, requireRole(['admin']), (_req: AuthenticatedRequest, res) => {
  relationalDb.syncCampaignSchedules();

  const campaigns = relationalDb.getCampaigns();
  const assets = relationalDb.getAdAssets();
  const analytics = relationalDb.getAdAnalyticsSummary();

  const nowMs = Date.now();
  const threeDaysMs = 3 * 24 * 60 * 60 * 1000;

  const active = campaigns.filter((c) => c.status === 'active');
  const scheduled = campaigns.filter((c) => c.status === 'scheduled');
  const paused = campaigns.filter((c) => c.status === 'paused');
  const completed = campaigns.filter((c) => c.status === 'completed');
  const expired = campaigns.filter((c) => c.status === 'expired');
  const pending = campaigns.filter((c) => c.status === 'pending_approval');

  // Approaching expiration (active and ends within 3 days)
  const approaching = active.filter((c) => {
    const end = new Date(c.end_at).getTime();
    return end > nowMs && end - nowMs <= threeDaysMs;
  });

  return res.json({
    success: true,
    data: {
      total_campaigns: campaigns.length,
      active_campaigns: active.length,
      scheduled_campaigns: scheduled.length,
      paused_campaigns: paused.length,
      completed_campaigns: completed.length,
      pending_approval_campaigns: pending.length,
      total_impressions: analytics.total_impressions,
      total_clicks: analytics.total_clicks,
      overall_ctr: analytics.ctr,
      approaching_expiration_count: approaching.length,
      expired_awaiting_cleanup_count: expired.length,
      assets_pending_deletion_count: assets.filter((a) => a.cleanup_status === 'scheduled').length,
      assets_failed_deletion_count: assets.filter((a) => a.cleanup_status === 'failed' || a.cleanup_status === 'manual_review').length,
      assets_deleted_count: assets.filter((a) => a.cleanup_status === 'deleted').length,
    },
  });
});

adsRouter.get('/analytics', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res) => {
  const days = req.query.days ? parseInt(req.query.days as string, 10) : 30;
  const campaignId = req.query.campaign_id as string;
  const placementId = req.query.placement_id as string;
  const advertiserId = req.query.advertiser_id as string;

  const data = relationalDb.getAdAnalyticsSummary({ days, campaignId, placementId, advertiserId });
  return res.json({ success: true, data });
});

// ==============================================================
// 5. CLOUDINARY ASSET MANAGEMENT & CLEANUP
// ==============================================================

adsRouter.get('/assets', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res) => {
  const cleanupStatus = req.query.cleanup_status as string;
  const campaignId = req.query.campaign_id as string;

  const assets = relationalDb.getAdAssets({ cleanupStatus, campaignId });
  const campaigns = relationalDb.getCampaigns();

  const enriched = assets.map((a) => {
    const camp = campaigns.find((c) => c.id === a.campaign_id);
    const refCheck = relationalDb.checkAssetReferences(a.cloudinary_public_id, a.campaign_id);
    return {
      ...a,
      campaign_name: camp?.name || a.campaign_id,
      campaign_status: camp?.status,
      is_referenced_elsewhere: refCheck.isReferenced,
      references: refCheck.referencedIn,
    };
  });

  return res.json({ success: true, data: enriched });
});

/**
 * POST /api/admin/ads/cleanup/run
 * Manual or Cron-triggered Asset Cleanup execution
 */
adsRouter.post('/cleanup/run', requireAuth, requireRole(['admin']), async (_req: AuthenticatedRequest, res) => {
  try {
    const report = await runScheduledAssetCleanup();
    return res.json({ success: true, data: report });
  } catch (err: any) {
    console.error('Asset cleanup runner failed:', err);
    return res.status(500).json({ success: false, error: err.message || 'Cleanup job failed.' });
  }
});

/**
 * POST /api/admin/ads/assets/:id/delete (Explicit manual cleanup of single verified asset)
 */
adsRouter.post('/assets/:id/delete', requireAuth, requireRole(['admin']), async (req: AuthenticatedRequest, res) => {
  const asset = relationalDb.getAdAssetById(req.params.id);
  if (!asset) {
    return res.status(404).json({ success: false, error: 'Asset not found.' });
  }

  // Safety Reference Check
  const refCheck = relationalDb.checkAssetReferences(asset.cloudinary_public_id, asset.campaign_id);
  if (refCheck.isReferenced) {
    return res.status(400).json({
      success: false,
      error: `Cannot delete asset. It is referenced in: ${refCheck.referencedIn.join(', ')}`,
    });
  }

  try {
    const cloudinaryRes = await destroyCloudinaryAsset(asset.cloudinary_public_id, asset.resource_type || 'image', true);
    relationalDb.updateAdAsset(asset.id, {
      cleanup_status: 'deleted',
      deleted_at: new Date().toISOString(),
      last_error: undefined,
    });
    return res.json({ success: true, message: 'Asset deleted from Cloudinary successfully.', result: cloudinaryRes });
  } catch (err: any) {
    relationalDb.updateAdAsset(asset.id, {
      cleanup_status: 'failed',
      last_error: err.message,
    });
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/admin/ads/assets/:id/retry (Retry a failed deletion)
 */
adsRouter.post('/assets/:id/retry', requireAuth, requireRole(['admin']), async (req: AuthenticatedRequest, res) => {
  const asset = relationalDb.getAdAssetById(req.params.id);
  if (!asset) {
    return res.status(404).json({ success: false, error: 'Asset not found.' });
  }

  relationalDb.updateAdAsset(asset.id, {
    cleanup_status: 'scheduled',
    scheduled_deletion_at: new Date().toISOString(), // Immediate eligibility
    last_error: undefined,
  });

  try {
    const report = await runScheduledAssetCleanup();
    return res.json({ success: true, message: 'Cleanup retry processed.', report });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// ==============================================================
// 6. ADS SYSTEM SETTINGS
// ==============================================================

adsRouter.get('/settings', requireAuth, requireRole(['admin']), (_req: AuthenticatedRequest, res) => {
  const settings = relationalDb.getAdsSettings();
  return res.json({ success: true, data: settings });
});

adsRouter.put('/settings', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res) => {
  const updated = relationalDb.updateAdsSettings(req.body);
  return res.json({ success: true, data: updated });
});
