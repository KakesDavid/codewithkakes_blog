import crypto from 'crypto';
import { relationalDb } from '../db/database.js';

export interface CloudinaryDestroyResult {
  result: 'ok' | 'not found' | string;
  error?: { message: string };
}

/**
 * Server-side safe Cloudinary asset destruction.
 * Never called from client code; keeps API secrets secure on the server.
 */
export async function destroyCloudinaryAsset(
  publicId: string,
  resourceType: string = 'image',
  invalidate: boolean = true
): Promise<CloudinaryDestroyResult> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error('Cloudinary environment credentials (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) are missing.');
  }

  const timestamp = Math.floor(Date.now() / 1000);

  // According to official Cloudinary Destroy API documentation:
  // Signature payload: invalidate=true&public_id=...&timestamp=...<apiSecret>
  const paramsToSign: Record<string, string> = {
    public_id: publicId,
    timestamp: timestamp.toString(),
  };

  if (invalidate) {
    paramsToSign.invalidate = 'true';
  }

  // Sort keys alphabetically for correct Cloudinary signature generation
  const sortedKeys = Object.keys(paramsToSign).sort();
  const paramString = sortedKeys.map((k) => `${k}=${paramsToSign[k]}`).join('&');
  const strToSign = `${paramString}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(strToSign).digest('hex');

  const formData = new FormData();
  formData.append('public_id', publicId);
  formData.append('api_key', apiKey);
  formData.append('timestamp', timestamp.toString());
  if (invalidate) {
    formData.append('invalidate', 'true');
  }
  formData.append('signature', signature);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${encodeURIComponent(resourceType)}/destroy`;

  const response = await fetch(endpoint, {
    method: 'POST',
    body: formData,
  });

  const responseText = await response.text();
  let data: any;
  try {
    data = JSON.parse(responseText);
  } catch {
    throw new Error(`Cloudinary returned non-JSON response (HTTP ${response.status}): ${responseText.slice(0, 160)}`);
  }

  if (!response.ok && !data.result) {
    throw new Error(data.error?.message || `Cloudinary destroy request failed with HTTP status ${response.status}`);
  }

  return data;
}

export interface CleanupExecutionReport {
  timestamp: string;
  processed_count: number;
  deleted_count: number;
  failed_count: number;
  skipped_count: number;
  manual_review_count: number;
  details: Array<{
    asset_id: string;
    public_id: string;
    action: 'deleted' | 'failed' | 'skipped' | 'manual_review' | 'cancelled';
    reason: string;
  }>;
}

/**
 * Re-entrant, reliable scheduled cleanup runner:
 * 1. Syncs campaign schedules so completed/expired campaigns are flagged.
 * 2. Finds assets scheduled for deletion whose grace period has ended.
 * 3. Rechecks campaign state (if renewed/reactivated, cancels cleanup).
 * 4. Checks references across articles, other active campaigns, and settings.
 * 5. Calls Cloudinary destroy server-side with CDN invalidation.
 * 6. Records audit outcome and updates asset state to 'deleted' or 'failed'.
 */
export async function runScheduledAssetCleanup(): Promise<CleanupExecutionReport> {
  // 1. Sync schedules first
  relationalDb.syncCampaignSchedules();

  const nowMs = new Date().getTime();
  const settings = relationalDb.getAdsSettings();
  const maxRetries = settings.default_cleanup_retry_limit || 5;

  const assets = relationalDb.getAdAssets();
  const eligible = assets.filter((a) => {
    if (a.cleanup_status === 'scheduled') {
      const scheduledTime = a.scheduled_deletion_at ? new Date(a.scheduled_deletion_at).getTime() : 0;
      return nowMs >= scheduledTime;
    }
    if (a.cleanup_status === 'failed') {
      return a.attempt_count < maxRetries;
    }
    return false;
  });

  const report: CleanupExecutionReport = {
    timestamp: new Date().toISOString(),
    processed_count: eligible.length,
    deleted_count: 0,
    failed_count: 0,
    skipped_count: 0,
    manual_review_count: 0,
    details: [],
  };

  for (const asset of eligible) {
    const campaign = relationalDb.getCampaignById(asset.campaign_id);

    // Safety Check 1: If campaign was renewed, extended, or reactivated, cancel cleanup
    if (campaign && ['active', 'scheduled', 'draft', 'pending_approval'].includes(campaign.status)) {
      relationalDb.updateAdAsset(asset.id, {
        cleanup_status: 'not_eligible',
        scheduled_deletion_at: undefined,
        last_error: undefined,
      });
      report.skipped_count++;
      report.details.push({
        asset_id: asset.id,
        public_id: asset.cloudinary_public_id,
        action: 'cancelled',
        reason: `Campaign "${campaign.name}" is now ${campaign.status}; cleanup cancelled.`,
      });
      continue;
    }

    // Safety Check 2: Check references in articles or other campaigns
    const refCheck = relationalDb.checkAssetReferences(asset.cloudinary_public_id, asset.campaign_id);
    if (refCheck.isReferenced) {
      relationalDb.updateAdAsset(asset.id, {
        cleanup_status: 'manual_review',
        last_error: `Safety check prevented automatic deletion: Asset is still referenced in ${refCheck.referencedIn.join('; ')}`,
      });
      report.manual_review_count++;
      report.details.push({
        asset_id: asset.id,
        public_id: asset.cloudinary_public_id,
        action: 'manual_review',
        reason: `Referenced elsewhere: ${refCheck.referencedIn.join('; ')}`,
      });
      continue;
    }

    // Safety Check 3: Check exclusivity
    if (!asset.is_exclusive) {
      relationalDb.updateAdAsset(asset.id, {
        cleanup_status: 'manual_review',
        last_error: 'Asset is not marked as exclusively owned by the advertising system.',
      });
      report.manual_review_count++;
      report.details.push({
        asset_id: asset.id,
        public_id: asset.cloudinary_public_id,
        action: 'manual_review',
        reason: 'Asset ownership is not exclusive.',
      });
      continue;
    }

    // Perform server-side Cloudinary destruction
    const attemptTime = new Date().toISOString();
    try {
      relationalDb.updateAdAsset(asset.id, {
        cleanup_status: 'processing',
        last_attempted_at: attemptTime,
        attempt_count: asset.attempt_count + 1,
      });

      const res = await destroyCloudinaryAsset(asset.cloudinary_public_id, asset.resource_type || 'image', true);

      // Cloudinary returns { result: 'ok' } or { result: 'not found' }
      if (res.result === 'ok' || res.result === 'not found') {
        relationalDb.updateAdAsset(asset.id, {
          cleanup_status: 'deleted',
          deleted_at: new Date().toISOString(),
          last_error: undefined,
        });
        report.deleted_count++;
        report.details.push({
          asset_id: asset.id,
          public_id: asset.cloudinary_public_id,
          action: 'deleted',
          reason: `Cloudinary response: ${res.result}`,
        });
      } else {
        throw new Error(`Cloudinary returned unexpected result: ${res.result}`);
      }
    } catch (err: any) {
      const errMsg = err?.message || 'Unknown Cloudinary deletion error';
      relationalDb.updateAdAsset(asset.id, {
        cleanup_status: asset.attempt_count + 1 >= maxRetries ? 'manual_review' : 'failed',
        last_error: errMsg,
      });
      report.failed_count++;
      report.details.push({
        asset_id: asset.id,
        public_id: asset.cloudinary_public_id,
        action: 'failed',
        reason: errMsg,
      });
    }
  }

  return report;
}
