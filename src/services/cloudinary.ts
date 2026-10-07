/**
 * Cloudinary image upload and optimization service for CodeWithKakes
 * Uses secure server-side authenticated proxy routes. Secrets are NEVER stored in browser.
 */

export interface CloudinaryStatus {
  configured: boolean;
  cloudName: string | null;
}

export interface CloudinaryConfig {
  cloudName: string;
  uploadPreset: string;
}

const STORAGE_KEY_CLOUD_NAME = 'cwk_cloudinary_cloud_name';
const STORAGE_KEY_UPLOAD_PRESET = 'cwk_cloudinary_upload_preset';

export function getSavedCloudinaryConfig(): CloudinaryConfig {
  try {
    return {
      cloudName: localStorage.getItem(STORAGE_KEY_CLOUD_NAME) || '',
      uploadPreset: localStorage.getItem(STORAGE_KEY_UPLOAD_PRESET) || '',
    };
  } catch {
    return { cloudName: '', uploadPreset: '' };
  }
}

export function saveCloudinaryConfig(configOrName: CloudinaryConfig | string, preset?: string): void {
  try {
    if (typeof configOrName === 'object') {
      localStorage.setItem(STORAGE_KEY_CLOUD_NAME, (configOrName.cloudName || '').trim());
      localStorage.setItem(STORAGE_KEY_UPLOAD_PRESET, (configOrName.uploadPreset || '').trim());
    } else {
      localStorage.setItem(STORAGE_KEY_CLOUD_NAME, (configOrName || '').trim());
      localStorage.setItem(STORAGE_KEY_UPLOAD_PRESET, (preset || '').trim());
    }
  } catch {
    // Ignore storage errors
  }
}

export function isCloudinaryUrl(url: string): boolean {
  if (!url) return false;
  return url.includes('cloudinary.com') || url.includes('res.cloudinary.com');
}

/**
 * Automatically applies Cloudinary transformations (auto format, auto quality, max width)
 */
export function getOptimizedCloudinaryUrl(
  url: string,
  options: { width?: number; quality?: string; format?: string } = {}
): string {
  if (!url || !isCloudinaryUrl(url)) return url;

  const { width = 1200, quality = 'auto', format = 'auto' } = options;
  const transform = `f_${format},q_${quality},w_${width},c_limit`;

  // Matches https://res.cloudinary.com/<cloud_name>/image/upload/(v.../...)
  const uploadIndex = url.indexOf('/upload/');
  if (uploadIndex === -1) return url;

  // Check if transformations already exist
  const afterUpload = url.slice(uploadIndex + 8);
  if (afterUpload.startsWith('f_') || afterUpload.startsWith('w_') || afterUpload.startsWith('q_')) {
    return url;
  }

  return `${url.slice(0, uploadIndex + 8)}${transform}/${afterUpload}`;
}

/**
 * Check if Cloudinary is configured on server without exposing any secret keys to browser
 */
export async function getCloudinaryStatus(token?: string): Promise<CloudinaryStatus> {
  try {
    let authToken = token;
    if (!authToken && typeof window !== 'undefined') {
      authToken = localStorage.getItem('cwk_admin_token') || undefined;
    }

    const headers: Record<string, string> = {};
    if (authToken) {
      headers['Authorization'] = authToken.startsWith('Bearer ') ? authToken : `Bearer ${authToken}`;
    }

    const res = await fetch('/api/admin/media/status', { headers });
    const text = await res.text();
    let json: any;
    try {
      json = JSON.parse(text);
    } catch {
      return { configured: false, cloudName: null };
    }

    if (json.success && json.data) {
      return json.data;
    }
  } catch (err) {
    console.warn('Unable to query server media status:', err);
  }
  return { configured: false, cloudName: null };
}

/**
 * Image upload supporting either direct unsigned upload or secure server proxy endpoint
 */
export async function uploadToCloudinary(
  file: File,
  cloudNameOrToken?: string,
  uploadPreset?: string
): Promise<{ secure_url: string; public_id: string; format?: string }> {
  // If uploadPreset is provided, perform direct client-side unsigned upload to Cloudinary API
  if (cloudNameOrToken && uploadPreset) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', uploadPreset);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudNameOrToken)}/image/upload`,
      {
        method: 'POST',
        body: formData,
      }
    );

    const text = await response.text();
    let data: any;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`Cloudinary returned non-JSON response (${response.status}): ${text.slice(0, 160)}`);
    }

    if (!response.ok) {
      throw new Error(data.error?.message || `Cloudinary direct upload failed (${response.status})`);
    }

    return {
      secure_url: data.secure_url,
      public_id: data.public_id,
      format: data.format,
    };
  }

  // Otherwise, use secure authenticated server proxy
  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });

  let authToken = cloudNameOrToken;
  if (!authToken && typeof window !== 'undefined') {
    authToken = localStorage.getItem('cwk_admin_token') || undefined;
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (authToken) {
    headers['Authorization'] = authToken.startsWith('Bearer ') ? authToken : `Bearer ${authToken}`;
  }

  const response = await fetch('/api/admin/media/upload', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      image: base64Data,
      alt: file.name,
    }),
  });

  const text = await response.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(
      `Server media upload failed (${response.status}). ${
        response.status === 413
          ? 'Image file size is too large (maximum 20MB).'
          : text.slice(0, 160)
      }`
    );
  }

  if (!response.ok || !json.success) {
    throw new Error(json.error || `Failed to upload image through server media endpoint (HTTP ${response.status}).`);
  }

  return json.data;
}
