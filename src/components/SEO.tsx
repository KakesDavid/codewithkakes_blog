import React, { useEffect } from 'react';
import { Article } from '../types/blog';

interface SEOProps {
  title?: string;
  description?: string;
  canonicalUrl?: string;
  image?: string;
  article?: Article;
  type?: 'website' | 'article';
}

export const SEO: React.FC<SEOProps> = ({
  title,
  description,
  canonicalUrl,
  image,
  article,
  type = 'website',
}) => {
  const siteName = 'CodeWithKakes';
  const defaultTitle = 'CodeWithKakes - Tech Publication';
  const defaultDesc =
    'CodeWithKakes - Modern technology publication covering AI, Developer Tools, Cloud & DevOps, Cybersecurity, and hands-on tutorials.';
  const defaultImage = `${window.location.origin}/src/assets/images/hero_openai_laptop_1791327071378.jpg`;

  // Fallback priority per Phase 12: seo_title || article.title
  const finalTitle = title ? `${title} | ${siteName}` : defaultTitle;
  // Fallback priority: seo_description || article.excerpt
  const finalDesc = description || defaultDesc;
  const finalUrl = canonicalUrl || window.location.href;
  const finalImage = image
    ? image.startsWith('http')
      ? image
      : `${window.location.origin}${image}`
    : defaultImage;

  useEffect(() => {
    // Document Title
    document.title = finalTitle;

    // Helpers
    const setMeta = (name: string, content: string, isProperty = false) => {
      const attr = isProperty ? 'property' : 'name';
      let el = document.querySelector(`meta[${attr}="${name}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, name);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    // Standard meta
    setMeta('description', finalDesc);

    // OpenGraph
    setMeta('og:title', finalTitle, true);
    setMeta('og:description', finalDesc, true);
    setMeta('og:type', type, true);
    setMeta('og:url', finalUrl, true);
    setMeta('og:image', finalImage, true);
    setMeta('og:site_name', siteName, true);

    // Twitter / X Cards
    setMeta('twitter:card', 'summary_large_image');
    setMeta('twitter:title', finalTitle);
    setMeta('twitter:description', finalDesc);
    setMeta('twitter:image', finalImage);

    // Canonical link
    let canonicalLink = document.querySelector('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', finalUrl);

    // Phase 13: Schema.org Structured Data (JSON-LD)
    const jsonLdId = 'structured-data-json-ld';
    let scriptTag = document.getElementById(jsonLdId) as HTMLScriptElement | null;
    if (!scriptTag) {
      scriptTag = document.createElement('script');
      scriptTag.id = jsonLdId;
      scriptTag.type = 'application/ld+json';
      document.head.appendChild(scriptTag);
    }

    if (article) {
      scriptTag.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: article.title,
        description: article.excerpt,
        image: finalImage,
        datePublished: article.published_at || article.created_at,
        dateModified: article.updated_at || article.created_at,
        author: {
          '@type': 'Person',
          name: article.author.name,
          jobTitle: article.author.role,
        },
        publisher: {
          '@type': 'Organization',
          name: siteName,
          logo: {
            '@type': 'ImageObject',
            url: `${window.location.origin}/logo.png`,
          },
        },
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': finalUrl,
        },
      });
    } else {
      scriptTag.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: siteName,
        url: window.location.origin,
        description: defaultDesc,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${window.location.origin}/search?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      });
    }
  }, [finalTitle, finalDesc, finalUrl, finalImage, type, article]);

  return null;
};
