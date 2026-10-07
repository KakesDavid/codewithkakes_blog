import { Router } from 'express';
import crypto from 'crypto';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/auth.js';

export const mediaRouter = Router();

// GET /api/admin/media/status (Protected - Check if Cloudinary is configured without revealing secrets)
mediaRouter.get('/status', requireAuth, requireRole(['admin', 'author']), (_req, res) => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME || '';
  const apiKey = process.env.CLOUDINARY_API_KEY || '';
  const apiSecret = process.env.CLOUDINARY_API_SECRET || '';

  const isConfigured = Boolean(cloudName.trim() && (apiSecret.trim() || apiKey.trim()));

  res.json({
    success: true,
    data: {
      configured: isConfigured,
      cloudName: isConfigured ? cloudName.trim() : null,
    },
  });
});

// POST /api/admin/media/upload (Protected - Server-side signed upload to Cloudinary)
mediaRouter.post('/upload', requireAuth, requireRole(['admin', 'author']), async (req: AuthenticatedRequest, res) => {
  const { image, url, alt } = req.body;

  if (!image && !url) {
    return res.status(400).json({
      success: false,
      error: 'Please provide image data (base64 data URL or remote URL) to upload.',
    });
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  // 1. If Cloudinary is configured on server environment, upload via signed API
  if (cloudName && apiSecret && apiKey) {
    try {
      const timestamp = Math.floor(Date.now() / 1000);
      const folder = 'codewithkakes_blog';
      
      // Generate SHA-1 signature server-side
      const strToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
      const signature = crypto.createHash('sha1').update(strToSign).digest('hex');

      const formData = new URLSearchParams();
      formData.append('file', image || url);
      formData.append('api_key', apiKey);
      formData.append('timestamp', timestamp.toString());
      formData.append('folder', folder);
      formData.append('signature', signature);

      const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData.toString(),
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.error?.message || 'Cloudinary upload failed.');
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
      console.error('Server-side Cloudinary upload error:', err);
      return res.status(500).json({
        success: false,
        error: err.message || 'Server-side media upload failed.',
      });
    }
  }

  // 2. Fallback if Cloudinary environment is not configured: Accept data URL or remote URL directly
  const imagePayload = image || url;
  return res.json({
    success: true,
    data: {
      secure_url: imagePayload,
      public_id: `media_${Date.now()}`,
      format: 'jpg',
      bytes: 0,
      note: 'Stored directly. Configure CLOUDINARY_API_SECRET on server for CDN optimization.',
    },
  });
});
