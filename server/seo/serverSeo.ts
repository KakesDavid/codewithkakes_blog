import { relationalDb } from '../db/database.js';
import { getPublishedArticleBySlug, getAllPublishedArticles } from '../services/firestoreRest.js';

export function getServerBaseUrl(): string {
  const envUrl =
    process.env.VITE_SITE_URL ||
    process.env.VITE_APP_URL ||
    process.env.APP_URL ||
    process.env.SITE_URL ||
    '';

  if (envUrl && typeof envUrl === 'string' && envUrl.trim().length > 0) {
    return envUrl.trim().replace(/\/$/, '');
  }

  const port = process.env.PORT || '3000';
  return `http://localhost:${port}`;
}

export function escapeXml(str: string): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function stripMarkdown(text: string): string {
  if (!text) return '';
  return text
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    .replace(/#{1,6}\s+/g, '')
    .replace(/[*_~`>#-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getAbsoluteImageUrl(imagePath?: string): string {
  const baseUrl = getServerBaseUrl();
  const defaultImage = `${baseUrl}/kakes_david.jpeg`;

  if (!imagePath || imagePath.trim().length === 0) {
    return defaultImage;
  }

  const trimmed = imagePath.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }

  const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${baseUrl}${path}`;
}

/**
 * Social preview image: Cloudinary images are resized/cropped to exactly 1200x630
 * (the size Facebook, WhatsApp, LinkedIn and X want), compressed and served as JPG.
 */
export function getSocialImage(imagePath?: string): { url: string; width?: number; height?: number } {
  const url = getAbsoluteImageUrl(imagePath);
  const m = url.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.*)$/);
  if (m) {
    return { url: `${m[1]}c_fill,g_auto,w_1200,h_630,q_auto:good,f_jpg/${m[2]}`, width: 1200, height: 630 };
  }
  return { url };
}

function markdownToPlainParagraphs(md: string): string[] {
  return md
    .replace(/```[\s\S]*?```/g, '')
    .split(/\n{2,}/)
    .map((p) => stripMarkdown(p))
    .filter((p) => p.length > 0)
    .slice(0, 60);
}

function blocksToText(blocks: any[]): string[] {
  const out: string[] = [];
  for (const b of blocks || []) {
    const t = b?.text || b?.content || b?.data?.text || (Array.isArray(b?.items) ? b.items.join('. ') : '');
    if (typeof t === 'string' && t.trim()) out.push(stripMarkdown(t.replace(/<[^>]+>/g, '')));
  }
  return out.slice(0, 60);
}

export async function getSitemapArticles(): Promise<{ slug: string; lastmod: string; category_slug?: string }[]> {
  const map = new Map<string, { slug: string; lastmod: string; category_slug?: string }>();
  const local = relationalDb.getArticles({ status: 'published' }).articles;
  for (const a of local) {
    map.set(a.slug, {
      slug: a.slug,
      lastmod: (a.updated_at || a.published_at || a.created_at || '').split('T')[0],
      category_slug: a.category?.slug,
    });
  }
  for (const a of await getAllPublishedArticles()) {
    if (!a.slug) continue;
    map.set(a.slug, {
      slug: a.slug,
      lastmod: String(a.updated_at || a.published_at || a.created_at || '').split('T')[0],
      category_slug: a.category?.slug || (a.category_id || '').replace(/^cat-/, ''),
    });
  }
  return [...map.values()];
}

export interface RenderedSeoResult {
  html: string;
  statusCode: number;
}

export async function renderPageSeo(
  htmlTemplate: string,
  reqPath: string
): Promise<RenderedSeoResult> {
  const baseUrl = getServerBaseUrl();
  const cleanPath = reqPath.split('?')[0].split('#')[0] || '/';

  let title = 'CodeWithKakes — AI, Technology & Developer Resources';
  let description =
    'CodeWithKakes is a technology publication covering AI, software development, cybersecurity, cloud, developer tools, tutorials, and practical technology resources.';
  let type = 'website';
  let robots = 'index, follow';
  let imageUrl = getAbsoluteImageUrl(process.env.DEFAULT_SHARE_IMAGE || '/hero_openai_laptop_1791327071378.jpg');
  let imageWidth: number | undefined;
  let imageHeight: number | undefined;
  let articleMetaHtml = '';
  let bodyHtml = '';
  let imageAlt = 'CodeWithKakes - Technology Publication';
  let canonicalUrl = `${baseUrl}${cleanPath.replace(/\/$/, '') || '/'}`;
  let statusCode = 200;
  let jsonLdHtml = '';

  // 1. Article Page: /blog/:slug
  const blogMatch = cleanPath.match(/^\/blog\/([^/]+)/);
  if (blogMatch) {
    const slug = decodeURIComponent(blogMatch[1]);
    // Real posts live in Firestore (published from the admin dashboard); fall back to the local seed file.
    const remote = await getPublishedArticleBySlug(slug);
    const { articles } = relationalDb.getArticles({});
    const article: any = remote || articles.find((a) => a.slug === slug);

    if (article) {
      if (article.status === 'draft') {
        statusCode = 404;
        title = 'Page Not Found | CodeWithKakes';
        description = 'The requested article could not be found or has been moved.';
        robots = 'noindex, nofollow';
      } else {
        const baseTitle = article.seo_title && article.seo_title.trim() ? article.seo_title.trim() : article.title;
        title = `${baseTitle.replace(/\s*[|\-–—]\s*CodeWithKakes\s*$/i, '')} | CodeWithKakes`;

        if (article.seo_description && article.seo_description.trim()) {
          description = article.seo_description.trim();
        } else if (article.excerpt && article.excerpt.trim()) {
          description = article.excerpt.trim();
        } else if (article.content && article.content.trim()) {
          const stripped = stripMarkdown(article.content);
          description = stripped.length > 155 ? `${stripped.slice(0, 152)}...` : stripped;
        }

        type = 'article';
        const social = getSocialImage(article.featured_image);
        imageUrl = social.url;
        imageWidth = social.width;
        imageHeight = social.height;
        imageAlt = article.title;
        canonicalUrl = `${baseUrl}/blog/${article.slug}`;

        const published = article.published_at || article.created_at;
        const modified = article.updated_at || published;
        articleMetaHtml = [
          published ? `<meta property="article:published_time" content="${escapeXml(String(published))}" />` : '',
          modified ? `<meta property="article:modified_time" content="${escapeXml(String(modified))}" />` : '',
          article.category?.name ? `<meta property="article:section" content="${escapeXml(article.category.name)}" />` : '',
          `<meta property="article:author" content="${escapeXml(article.author?.name || 'Kakes David')}" />`,
        ].join('\n    ');

        // Crawler-readable article body (React replaces it when the app loads)
        const paragraphs = article.blocks?.length ? blocksToText(article.blocks) : markdownToPlainParagraphs(article.content || '');
        bodyHtml = `<article><h1>${escapeXml(article.title)}</h1>${
          article.excerpt ? `<p>${escapeXml(article.excerpt)}</p>` : ''
        }${paragraphs.map((p: string) => `<p>${escapeXml(p)}</p>`).join('')}</article>`;

        // Build Article JSON-LD
        const articleSchema: any = {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: article.title,
          description: description,
          image: [imageUrl],
          datePublished: article.published_at || article.created_at,
          dateModified: article.updated_at || article.published_at || article.created_at,
          author: {
            '@type': 'Person',
            name: article.author?.name || 'Kakes David',
            jobTitle: article.author?.role || 'Software Architect & Tech Writer',
            image: getAbsoluteImageUrl(article.author?.avatar),
          },
          publisher: {
            '@type': 'Organization',
            name: 'CodeWithKakes',
            url: `${baseUrl}/`,
            logo: {
              '@type': 'ImageObject',
              url: `${baseUrl}/kakes_david.jpeg`,
            },
          },
          mainEntityOfPage: {
            '@type': 'WebPage',
            '@id': canonicalUrl,
          },
          articleSection: article.category?.name || 'Technology',
          keywords: Array.isArray(article.tags) ? article.tags.map((t: any) => (typeof t === 'string' ? t : t?.name)).filter(Boolean).join(', ') : '',
        };

        const breadcrumbSchema = {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: 'Home',
              item: `${baseUrl}/`,
            },
            ...(article.category
              ? [
                  {
                    '@type': 'ListItem',
                    position: 2,
                    name: article.category.name,
                    item: `${baseUrl}/category/${article.category.slug}`,
                  },
                ]
              : []),
            {
              '@type': 'ListItem',
              position: article.category ? 3 : 2,
              name: article.title,
              item: canonicalUrl,
            },
          ],
        };

        jsonLdHtml = `
<script type="application/ld+json">${JSON.stringify(articleSchema)}</script>
<script type="application/ld+json">${JSON.stringify(breadcrumbSchema)}</script>`;
      }
    } else {
      statusCode = 404;
      title = 'Page Not Found | CodeWithKakes';
      description = 'The requested article could not be found or has been moved.';
      robots = 'noindex, nofollow';
    }
  }
  // 2. Category Page: /category/:slug
  else if (cleanPath.startsWith('/category/')) {
    const catMatch = cleanPath.match(/^\/category\/([^/]+)/);
    const catSlug = catMatch ? catMatch[1] : '';
    const categories = relationalDb.getCategories();
    const category = categories.find((c) => c.slug === catSlug);

    if (category) {
      title = `${category.name} | CodeWithKakes`;
      description = category.description || `Explore practical insights and tutorials in ${category.name} on CodeWithKakes.`;
      canonicalUrl = `${baseUrl}/category/${category.slug}`;

      const all = await getSitemapArticles();
      if (!all.some((a) => a.category_slug === category.slug)) {
        robots = 'noindex, follow';
      }
    } else {
      statusCode = 404;
      title = 'Category Not Found | CodeWithKakes';
      description = 'The requested category could not be found.';
      robots = 'noindex, nofollow';
    }
  }
  // 3. Search Page: /search
  else if (cleanPath.startsWith('/search')) {
    title = 'Search | CodeWithKakes';
    description = 'Search technology articles, tutorials, and developer resources on CodeWithKakes.';
    canonicalUrl = `${baseUrl}/search`;
    robots = 'noindex, follow';
  }
  // 4. Admin Pages: /admin or /admin/* or /admin-login
  else if (cleanPath.startsWith('/admin')) {
    title = 'Admin Dashboard | CodeWithKakes';
    description = 'CodeWithKakes publication administration console.';
    canonicalUrl = `${baseUrl}/admin`;
    robots = 'noindex, nofollow';
  }

  // Generic JSON-LD for non-article pages
  if (!jsonLdHtml) {
    const siteSchema = {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'CodeWithKakes',
      url: `${baseUrl}/`,
      description: description,
      publisher: {
        '@type': 'Organization',
        name: 'CodeWithKakes',
        logo: {
          '@type': 'ImageObject',
          url: `${baseUrl}/kakes_david.jpeg`,
        },
      },
      potentialAction: {
        '@type': 'SearchAction',
        target: `${baseUrl}/search?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    };
    jsonLdHtml = `<script type="application/ld+json">${JSON.stringify(siteSchema)}</script>`;
  }

  // Clean out any default title or meta tags in original HTML
  let sanitized = htmlTemplate
    .replace(/<title>[\s\S]*?<\/title>/gi, '')
    .replace(/<meta\s+name="description"[\s\S]*?>/gi, '')
    .replace(/<meta\s+name="robots"[\s\S]*?>/gi, '')
    .replace(/<meta\s+property="og:[\s\S]*?>/gi, '')
    .replace(/<meta\s+name="twitter:[\s\S]*?>/gi, '')
    .replace(/<link\s+rel="canonical"[\s\S]*?>/gi, '');

  const injectedHead = `
    <title>${escapeXml(title)}</title>
    <meta name="description" content="${escapeXml(description)}" />
    <meta name="robots" content="${robots}" />
    <link rel="canonical" href="${canonicalUrl}" />

    <!-- OpenGraph Meta Tags -->
    <meta property="og:site_name" content="CodeWithKakes" />
    <meta property="og:type" content="${type}" />
    <meta property="og:title" content="${escapeXml(title)}" />
    <meta property="og:description" content="${escapeXml(description)}" />
    <meta property="og:url" content="${canonicalUrl}" />
    <meta property="og:locale" content="en_US" />
    <meta property="og:image" content="${escapeXml(imageUrl)}" />
    <meta property="og:image:secure_url" content="${escapeXml(imageUrl)}" />
    <meta property="og:image:type" content="image/jpeg" />
    ${imageWidth ? `<meta property="og:image:width" content="${imageWidth}" />` : ''}
    ${imageHeight ? `<meta property="og:image:height" content="${imageHeight}" />` : ''}
    <meta property="og:image:alt" content="${escapeXml(imageAlt)}" />
    ${process.env.FACEBOOK_APP_ID ? `<meta property="fb:app_id" content="${escapeXml(process.env.FACEBOOK_APP_ID)}" />` : ''}
    ${articleMetaHtml}

    <!-- Twitter / X Cards -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeXml(title)}" />
    <meta name="twitter:description" content="${escapeXml(description)}" />
    <meta name="twitter:image" content="${escapeXml(imageUrl)}" />
    ${process.env.TWITTER_HANDLE ? `<meta name="twitter:site" content="${escapeXml(process.env.TWITTER_HANDLE)}" />` : ''}
    <meta name="twitter:image:alt" content="${escapeXml(imageAlt)}" />

    <!-- JSON-LD Structured Data -->
    ${jsonLdHtml}
  `;

  // Google AdSense (only when ADSENSE_CLIENT is configured, e.g. ca-pub-1234567890123456)
  const adsenseClient = (process.env.ADSENSE_CLIENT || '').trim();
  const adsenseHtml =
    /^ca-pub-\d{10,20}$/.test(adsenseClient) && !cleanPath.startsWith('/admin')
      ? `<meta name="google-adsense-account" content="${adsenseClient}" />
    <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClient}" crossorigin="anonymous"></script>`
      : '';

  let finalHtml = sanitized.replace('</head>', `${injectedHead}\n    ${adsenseHtml}\n  </head>`);
  if (bodyHtml) {
    finalHtml = finalHtml.replace('<div id="root"></div>', `<div id="root">${bodyHtml}</div>`);
  }
  return { html: finalHtml, statusCode };
}
