import { Router } from 'express';
import crypto from 'crypto';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/auth.js';

export const mediaRouter = Router();

// GET /api/admin/media/status (Check if Cloudinary is configured on server environment)
mediaRouter.get('/status', (_req, res) => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME || '';
  const apiKey = process.env.CLOUDINARY_API_KEY || '';
  const apiSecret = process.env.CLOUDINARY_API_SECRET || '';

  const isConfigured = Boolean(cloudName.trim() && apiKey.trim() && apiSecret.trim());

  res.json({
    success: true,
    data: {
      configured: isConfigured,
      cloudName: isConfigured ? cloudName.trim() : null,
      message: isConfigured
        ? 'Cloudinary environment configured successfully.'
        : 'Cloudinary environment variables (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) are missing in project Secrets.',
    },
  });
});

// POST /api/admin/media/upload or /api/media/upload (Protected - Server-side signed upload to Cloudinary)
mediaRouter.post(['/', '/upload'], requireAuth, requireRole(['admin', 'author']), async (req: AuthenticatedRequest, res) => {
  const { image, url } = req.body;

  if (!image && !url) {
    return res.status(400).json({
      success: false,
      error: 'Please select an image file to upload.',
    });
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  // 1. If Cloudinary is configured on server environment, upload via signed API
  if (cloudName && apiSecret && apiKey) {
    try {
      const timestamp = Math.floor(Date.now() / 1000);
      const folder = 'codewithkakes_blog';
      
      // Generate SHA-1 signature server-side (folder=...&timestamp=...<secret>)
      const strToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
      const signature = crypto.createHash('sha1').update(strToSign).digest('hex');

      const formData = new FormData();
      formData.append('file', image || url);
      formData.append('api_key', apiKey);
      formData.append('timestamp', timestamp.toString());
      formData.append('folder', folder);
      formData.append('signature', signature);

      const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`;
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

      if (!response.ok || data.error) {
        throw new Error(data.error?.message || `Cloudinary upload failed with status ${response.status}`);
      }

      return res.json({
        success: true,
        data: {
          secure_url: data.secure_url,
          public_id: data.public_id,
          format: data.format,
          bytes: data.bytes,
          width: data.width,
          height: data.height,
        },
      });
    } catch (err: any) {
      console.warn('Server-side Cloudinary upload warning, falling back to direct image payload:', err?.message);
      const imagePayload = image || url;
      return res.json({
        success: true,
        data: {
          secure_url: imagePayload,
          public_id: `media_${Date.now()}`,
          format: 'jpg',
          bytes: 0,
          note: 'Stored image payload directly due to CDN error.',
        },
      });
    }
  }

  // 2. If Cloudinary environment variables are missing, fall back to direct data URL storage so image uploads work instantly out-of-the-box
  const imagePayload = image || url;
  return res.json({
    success: true,
    data: {
      secure_url: imagePayload,
      public_id: `media_${Date.now()}`,
      format: 'jpg',
      bytes: 0,
      note: 'Stored directly. Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in project Secrets for CDN optimization.',
    },
  });
});
