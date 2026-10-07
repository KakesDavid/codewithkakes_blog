import { Article, Category } from '../types/blog';

export const DEFAULT_SEO_CONFIG = {
  siteName: 'CodeWithKakes',
  siteTitle: 'CodeWithKakes — AI, Technology & Developer Resources',
  siteDescription:
    'CodeWithKakes is a technology publication covering AI, software development, cybersecurity, cloud, developer tools, tutorials, and practical technology resources.',
  defaultImage: '/kakes_david.jpeg',
  language: 'en',
  twitterCard: 'summary_large_image',
  publisherLogo: '/kakes_david.jpeg',
};

/**
 * Returns the configured production base URL for the publication.
 * Prefers VITE_SITE_URL or VITE_APP_URL if defined, falling back to window.location.origin or production domain.
 */
export function getSiteBaseUrl(): string {
  const envUrl =
    (import.meta.env && (import.meta.env.VITE_SITE_URL || import.meta.env.VITE_APP_URL)) || '';

  if (envUrl && typeof envUrl === 'string' && envUrl.trim().length > 0) {
    return envUrl.trim().replace(/\/$/, '');
  }

  if (typeof window !== 'undefined' && window.location && window.location.origin) {
    return window.location.origin.replace(/\/$/, '');
  }

  return 'https://codewithkakes.com';
}

/**
 * Generates an absolute clean canonical URL without query params or hashes.
 */
export function getCanonicalUrl(pathOrUrl?: string): string {
  const baseUrl = getSiteBaseUrl();
  if (!pathOrUrl) return baseUrl;

  let pathname = pathOrUrl;
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) {
    try {
      const parsed = new URL(pathOrUrl);
      pathname = parsed.pathname;
    } catch {
      pathname = pathOrUrl;
    }
  } else {
    pathname = pathOrUrl.split('?')[0].split('#')[0];
  }

  if (!pathname.startsWith('/')) {
    pathname = `/${pathname}`;
  }

  return `${baseUrl}${pathname}`.replace(/\/$/, '') || baseUrl;
}

/**
 * Resolves an image path to a publicly accessible absolute URL.
 */
export function getAbsoluteImageUrl(imagePath?: string): string {
  if (!imagePath || imagePath.trim().length === 0) {
    return `${getSiteBaseUrl()}${DEFAULT_SEO_CONFIG.defaultImage}`;
  }

  const trimmed = imagePath.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }

  const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${getSiteBaseUrl()}${path}`;
}

/**
 * Strips markdown and HTML formatting characters to produce clean plain text.
 */
export function stripMarkdown(text: string): string {
  if (!text) return '';
  return text
    .replace(/```[\s\S]*?```/g, '') // Remove code blocks
    .replace(/`([^`]+)`/g, '$1') // Inline code
    .replace(/!\[.*?\]\(.*?\)/g, '') // Images
    .replace(/\[(.*?)\]\(.*?\)/g, '$1') // Links
    .replace(/#{1,6}\s+/g, '') // Headers
    .replace(/[*_~`>#-]/g, '') // Format chars
    .replace(/\s+/g, ' ') // Collapse whitespace
    .trim();
}

/**
 * Builds standard title for articles.
 */
export function buildArticleTitle(article: { title: string; seo_title?: string }): string {
  const base = article.seo_title && article.seo_title.trim() ? article.seo_title.trim() : article.title;
  return `${base} | ${DEFAULT_SEO_CONFIG.siteName}`;
}

/**
 * Builds title for categories.
 */
export function buildCategoryTitle(category: { name: string }): string {
  return `${category.name} | ${DEFAULT_SEO_CONFIG.siteName}`;
}

/**
 * Builds clean meta description for an article with fallback chain.
 */
export function buildArticleDescription(article: {
  seo_description?: string;
  excerpt?: string;
  content?: string;
}): string {
  if (article.seo_description && article.seo_description.trim()) {
    return article.seo_description.trim();
  }
  if (article.excerpt && article.excerpt.trim()) {
    return article.excerpt.trim();
  }
  if (article.content && article.content.trim()) {
    const clean = stripMarkdown(article.content);
    if (clean.length > 0) {
      return clean.length > 155 ? `${clean.slice(0, 152)}...` : clean;
    }
  }
  return DEFAULT_SEO_CONFIG.siteDescription;
}
