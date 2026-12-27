import { AUTHOR_PROFILE, getSameAsLinks } from '../config/author';
import React, { useEffect } from 'react';
import { Article, Category } from '../types/blog';
import {
  DEFAULT_SEO_CONFIG,
  getCanonicalUrl,
  getAbsoluteImageUrl,
  buildArticleTitle,
  buildCategoryTitle,
  buildArticleDescription,
} from '../config/seo';

export interface SEOProps {
  title?: string;
  description?: string;
  canonicalUrl?: string;
  image?: string;
  imageAlt?: string;
  article?: Article;
  category?: Category;
  type?: 'website' | 'article';
  robots?: string;
}

export const SEO: React.FC<SEOProps> = ({
  title,
  description,
  canonicalUrl,
  image,
  imageAlt,
  article,
  category,
  type = 'website',
  robots = 'index, follow',
}) => {
  // Resolve final metadata fields based on entity priority
  let finalTitle = DEFAULT_SEO_CONFIG.siteTitle;
  let finalDesc = DEFAULT_SEO_CONFIG.siteDescription;
  let finalImage = getAbsoluteImageUrl(image || DEFAULT_SEO_CONFIG.defaultImage);
  let finalAlt = imageAlt || DEFAULT_SEO_CONFIG.siteName;
  let finalType = type;
  let finalRobots = robots;

  if (article) {
    finalTitle = buildArticleTitle(article);
    finalDesc = buildArticleDescription(article);
    finalImage = getAbsoluteImageUrl(article.featured_image);
    finalAlt = article.title;
    finalType = 'article';
    if (article.status === 'draft') {
      finalRobots = 'noindex, nofollow';
    }
  } else if (category) {
    finalTitle = buildCategoryTitle(category);
    finalDesc = category.description || `Explore articles, tutorials, and practical insights in ${category.name} on CodeWithKakes.`;
    finalAlt = `${category.name} Category - CodeWithKakes`;
  } else if (title) {
    finalTitle = title;
    if (description) {
      finalDesc = description;
    }
  }

  const finalUrl = getCanonicalUrl(canonicalUrl || (typeof window !== 'undefined' ? window.location.href : ''));

  useEffect(() => {
    // 1. Update Document Title
    document.title = finalTitle;

    // Helper for meta tags
    const setMeta = (nameOrProperty: string, content: string, isProperty = false) => {
      const attr = isProperty ? 'property' : 'name';
      let el = document.querySelector(`meta[${attr}="${nameOrProperty}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, nameOrProperty);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    // 2. Standard Meta Tags
    setMeta('description', finalDesc);
    setMeta('robots', finalRobots);

    // 3. OpenGraph Social Tags
    setMeta('og:site_name', DEFAULT_SEO_CONFIG.siteName, true);
    setMeta('og:type', finalType, true);
    setMeta('og:title', finalTitle, true);
    setMeta('og:description', finalDesc, true);
    setMeta('og:url', finalUrl, true);
    setMeta('og:image', finalImage, true);
    setMeta('og:image:width', '1200', true);
    setMeta('og:image:height', '630', true);
    setMeta('og:image:alt', finalAlt, true);

    // 4. Twitter / X Cards
    setMeta('twitter:card', DEFAULT_SEO_CONFIG.twitterCard);
    setMeta('twitter:title', finalTitle);
    setMeta('twitter:description', finalDesc);
    setMeta('twitter:image', finalImage);
    setMeta('twitter:image:alt', finalAlt);

    // 5. Canonical Link
    let canonicalLink = document.querySelector('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', finalUrl);

    // 6. JSON-LD Structured Data Scripts
    const articleScriptId = 'json-ld-article';
    const breadcrumbScriptId = 'json-ld-breadcrumb';
    const siteScriptId = 'json-ld-site';

    // Remove existing scripts to ensure clean state
    [articleScriptId, breadcrumbScriptId, siteScriptId].forEach((id) => {
      const existing = document.getElementById(id);
      if (existing) existing.remove();
    });

    if (article && finalRobots.includes('index')) {
      // A. Article Schema (BlogPosting / Article)
      const articleScript = document.createElement('script');
      articleScript.id = articleScriptId;
      articleScript.type = 'application/ld+json';
      articleScript.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: article.title,
        description: finalDesc,
        image: [finalImage],
        datePublished: article.published_at || article.created_at,
        dateModified: article.updated_at || article.published_at || article.created_at,
        author: {
          '@type': 'Person',
          name: AUTHOR_PROFILE.name,
          jobTitle: AUTHOR_PROFILE.jobTitle,
          url: getCanonicalUrl('/about'),
          sameAs: getSameAsLinks(),
          image: getAbsoluteImageUrl(article.author?.avatar),
        },
        publisher: {
          '@type': 'Organization',
          name: DEFAULT_SEO_CONFIG.siteName,
          url: getCanonicalUrl('/'),
          logo: {
            '@type': 'ImageObject',
            url: getAbsoluteImageUrl(DEFAULT_SEO_CONFIG.publisherLogo),
          },
        },
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': finalUrl,
        },
        articleSection: article.category?.name || 'Technology',
        keywords: article.tags ? article.tags.map((t) => t.name).join(', ') : '',
      });
      document.head.appendChild(articleScript);

      // B. Breadcrumb Schema
      const breadcrumbScript = document.createElement('script');
      breadcrumbScript.id = breadcrumbScriptId;
      breadcrumbScript.type = 'application/ld+json';
      breadcrumbScript.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: getCanonicalUrl('/'),
          },
          ...(article.category
            ? [
                {
                  '@type': 'ListItem',
                  position: 2,
                  name: article.category.name,
                  item: getCanonicalUrl(`/category/${article.category.slug}`),
                },
              ]
            : []),
          {
            '@type': 'ListItem',
            position: article.category ? 3 : 2,
            name: article.title,
            item: finalUrl,
          },
        ],
      });
      document.head.appendChild(breadcrumbScript);
    } else if (!article) {
      // C. Global WebSite / Organization Schema for Non-Article Pages
      const siteScript = document.createElement('script');
      siteScript.id = siteScriptId;
      siteScript.type = 'application/ld+json';
      siteScript.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: DEFAULT_SEO_CONFIG.siteName,
        url: getCanonicalUrl('/'),
        description: DEFAULT_SEO_CONFIG.siteDescription,
        publisher: {
          '@type': 'Organization',
          name: DEFAULT_SEO_CONFIG.siteName,
          logo: {
            '@type': 'ImageObject',
            url: getAbsoluteImageUrl(DEFAULT_SEO_CONFIG.publisherLogo),
          },
        },
        potentialAction: {
          '@type': 'SearchAction',
          target: `${getCanonicalUrl('/')}/search?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      });
      document.head.appendChild(siteScript);
    }
  }, [finalTitle, finalDesc, finalUrl, finalImage, finalAlt, finalType, finalRobots, article, category]);

  return null;
};
