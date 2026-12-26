/**
 * Utility functions and fallbacks for reliable ad creative rendering
 */

export function resolveAdImageUrl(url?: string): string {
  if (!url) return '';
  // Normalize double slashes or extra whitespace
  const trimmed = url.trim();
  return trimmed;
}

/**
 * Fallback handler for ad images that encounter CORS, 404, or decoding errors.
 * Tries alternative static paths if the initial path fails.
 */
export function handleAdImageError(
  e: React.SyntheticEvent<HTMLImageElement, Event>,
  originalUrl?: string
) {
  const target = e.currentTarget;
  if (!originalUrl) return;

  // If failed with /src/assets/images/, attempt /images/
  if (originalUrl.includes('/src/assets/images/')) {
    const filename = originalUrl.split('/').pop();
    if (filename && !target.src.includes(`/images/${filename}`)) {
      target.src = `/images/${filename}`;
      return;
    }
  }

  // If failed with /images/, attempt /assets/images/
  if (originalUrl.includes('/images/') && !originalUrl.includes('/assets/images/')) {
    const filename = originalUrl.split('/').pop();
    if (filename && !target.src.includes(`/assets/images/${filename}`)) {
      target.src = `/assets/images/${filename}`;
      return;
    }
  }

  // Final fallback: Use reliable inline SVG creative banner
  const svgDataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="800" height="400" viewBox="0 0 800 400">
      <defs>
        <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#1e293b" />
          <stop offset="50%" stop-color="#0f172a" />
          <stop offset="100%" stop-color="#020617" />
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#grad)" />
      <circle cx="700" cy="80" r="120" fill="#dc2626" opacity="0.15" />
      <circle cx="100" cy="320" r="160" fill="#2563eb" opacity="0.15" />
      <text x="400" y="190" font-family="system-ui, sans-serif" font-size="28" font-weight="bold" fill="#f8fafc" text-anchor="middle">
        Featured Sponsor
      </text>
      <text x="400" y="230" font-family="system-ui, sans-serif" font-size="16" fill="#94a3b8" text-anchor="middle">
        Click to explore partner offers and announcements
      </text>
    </svg>
  `)}`;

  if (target.src !== svgDataUri) {
    target.src = svgDataUri;
  }
}
