import React, { useState, useEffect } from 'react';
import { ArrowLeft, Clock, Calendar, Bookmark, Share2, Check, Eye } from 'lucide-react';
import { Article } from '../types/blog';
import { MarkdownRenderer } from './MarkdownRenderer';
import { recordArticleViewWithConsent } from '../services/analytics';
import { AdSlot } from './AdSlot';
import { AUTHOR_PROFILE } from '../config/author';
import { SocialIcons } from './common/SocialIcons';

interface ArticleDetailViewProps {
  article: Article;
  onNavigate: (path: string) => void;
  relatedArticles: Article[];
}

const norm = (s?: string) => (s || '').replace(/["“”'’*_]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

export const ArticleDetailView: React.FC<ArticleDetailViewProps> = ({
  article,
  onNavigate,
  relatedArticles,
}) => {
  const [copied, setCopied] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [views, setViews] = useState(article.views || 0);

  // Scroll to top and record view with session deduplication
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    let isMounted = true;
    recordArticleViewWithConsent(article.slug).then((newViews) => {
      if (isMounted && newViews > 0) {
        setViews(newViews);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [article.slug]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const publishDate = article.published_at
    ? new Date(article.published_at).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Recent';

  return (
    <article className="w-full max-w-full overflow-hidden break-words space-y-6 animate-fade-in">
      {/* Top Navigation & Actions Bar */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-neutral-900">
        <button
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-600 dark:text-neutral-400 hover:text-red-600 dark:hover:text-red-400 transition-colors group cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
          <span>Back to all articles</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setBookmarked(!bookmarked)}
            className={`p-2 rounded-lg border transition-colors cursor-pointer ${
              bookmarked
                ? 'bg-red-50 border-red-200 text-red-600 dark:bg-red-950/40 dark:border-red-800 dark:text-red-400'
                : 'border-slate-200 dark:border-neutral-800 text-slate-500 hover:text-slate-800 dark:hover:text-neutral-200'
            }`}
            title={bookmarked ? 'Saved' : 'Save article'}
            aria-label="Bookmark article"
          >
            <Bookmark className={`w-4 h-4 ${bookmarked ? 'fill-current' : ''}`} />
          </button>

          <button
            onClick={handleCopyLink}
            className="p-2 rounded-lg border border-slate-200 dark:border-neutral-800 text-slate-500 hover:text-slate-800 dark:hover:text-neutral-200 transition-colors cursor-pointer"
            title="Copy share link"
            aria-label="Copy link"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Share2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Article Header */}
      <div className="space-y-3">
        <button
          onClick={() => onNavigate(`/category/${article.category.slug}`)}
          className="text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-500 hover:underline cursor-pointer"
        >
          {article.category.name}
        </button>

        <h1 className="text-[26px] sm:text-[32px] lg:text-[38px] font-bold text-slate-900 dark:text-white tracking-tight leading-[1.15] text-balance">
          {article.title}
        </h1>

        {article.excerpt && norm(article.excerpt) !== norm(article.title) && (
          <p className="text-[17px] sm:text-[19px] text-slate-600 dark:text-neutral-400 leading-relaxed max-w-[65ch]">
            {article.excerpt}
          </p>
        )}

        {/* Author & Meta Row */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:gap-x-4 text-sm text-slate-500 dark:text-neutral-400 pt-4 border-t border-slate-100 dark:border-neutral-900">
          <div className="flex items-center gap-2.5">
            <img
              src={article.author?.avatar && !article.author.avatar.includes('unsplash') ? article.author.avatar : '/kakes_david.jpeg'}
              alt={article.author?.name || 'Kakes David'}
              className="w-9 h-9 rounded-full object-cover ring-1 ring-slate-200 dark:ring-neutral-800"
              onError={(e) => {
                (e.target as HTMLImageElement).src = '/kakes_david.jpeg';
              }}
            />
            <div>
              <a
                href="/about"
                rel="author"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/about');
                }}
                className="font-semibold text-slate-900 dark:text-neutral-100 block hover:text-red-600 dark:hover:text-red-400 transition-colors"
              >
                {article.author?.name || AUTHOR_PROFILE.name}
              </a>
              <span className="text-xs text-slate-500 dark:text-neutral-500 block">{AUTHOR_PROFILE.jobTitle}</span>
            </div>
          </div>

          <span className="text-slate-300 dark:text-neutral-800">·</span>

          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            <span>{publishDate}</span>
          </div>

          <span className="text-slate-300 dark:text-neutral-800">·</span>

          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>{article.read_time}</span>
          </div>

          <span className="text-slate-300 dark:text-neutral-800">·</span>

          <div className="flex items-center gap-1.5 text-slate-500 dark:text-neutral-400">
            <Eye className="w-3.5 h-3.5 text-red-600 dark:text-red-500" />
            <span>{views.toLocaleString()} views</span>
          </div>
        </div>
      </div>

      {/* Article Top Banner Advertisement */}
      <AdSlot
        type="article_top_banner"
        categorySlug={article.category?.slug}
        className="my-1"
      />

      {/* Hero Image */}
      <div className="relative aspect-[16/9] w-full rounded-xl overflow-hidden shadow-xs bg-slate-100 dark:bg-neutral-900">
        <img
          src={article.featured_image}
          alt={article.title}
          referrerPolicy="no-referrer"
          width={1200}
          height={675}
          fetchPriority="high"
          decoding="async"
          className="w-full h-full object-cover"
        />
      </div>


      {/* Rich Content Blocks & Structured Article Content */}
      <div className="py-2">
        <MarkdownRenderer content={article.content} blocks={article.blocks} title={article.title} excerpt={article.excerpt} />
      </div>

      {/* Article End of Content Advertisement */}
      <AdSlot
        type="article_end_content"
        categorySlug={article.category?.slug}
        className="my-3"
      />

      {/* Tags Section */}
      {article.tags && Array.isArray(article.tags) && article.tags.length > 0 && (
        <div className="pt-6 border-t border-slate-100 dark:border-neutral-900 flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-slate-500 dark:text-neutral-400">Tags:</span>
          {article.tags.map((tag: any, idx: number) => {
            const tagName = typeof tag === 'string' ? tag : (tag?.name || String(tag || ''));
            if (!tagName) return null;
            const tagKey = typeof tag === 'object' && tag?.id ? `${tag.id}-${idx}` : `tag-${tagName}-${idx}`;
            return (
              <button
                key={tagKey}
                onClick={() => onNavigate(`/search?q=${encodeURIComponent(tagName)}`)}
                className="text-xs px-2.5 py-1 rounded-md bg-slate-100 dark:bg-neutral-900 text-slate-700 dark:text-neutral-300 font-medium hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
              >
                #{tagName}
              </button>
            );
          })}
        </div>
      )}

      {/* About the author */}
      <aside aria-label="About the author" className="pt-6 border-t border-slate-100 dark:border-neutral-900 flex gap-4 items-start">
        <img
          src={AUTHOR_PROFILE.avatar}
          alt={AUTHOR_PROFILE.name}
          width={56}
          height={56}
          loading="lazy"
          className="w-14 h-14 rounded-full object-cover shrink-0 ring-1 ring-slate-200 dark:ring-neutral-800"
        />
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-500">Written by</p>
          <a
            href="/about"
            rel="author"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/about');
            }}
            className="mt-0.5 block text-[16px] font-bold text-slate-900 dark:text-white hover:text-red-600 dark:hover:text-red-400 transition-colors"
          >
            {AUTHOR_PROFILE.name}
          </a>
          <p className="mt-1 text-[14px] leading-relaxed text-slate-600 dark:text-neutral-400">{AUTHOR_PROFILE.shortBio}</p>
          <SocialIcons className="mt-3" />
        </div>
      </aside>

      {/* Up Next / Related Articles */}
      {relatedArticles && Array.isArray(relatedArticles) && relatedArticles.length > 0 && (
        <div className="pt-8 border-t border-slate-100 dark:border-neutral-900 space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-5 bg-red-600 rounded-full inline-block" />
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              Related Articles in {article.category.name}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
            {relatedArticles.map((rel, idx) => (
              <div
                key={rel.id ? `${rel.id}-${idx}` : `rel-${rel.slug || idx}`}
                onClick={() => onNavigate(`/blog/${rel.slug}`)}
                className="group cursor-pointer p-3.5 sm:p-4 rounded-xl border border-slate-200 dark:border-neutral-900 bg-white dark:bg-black hover:border-red-300 dark:hover:border-red-600 transition-colors flex gap-3"
              >
                <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0 bg-slate-100 dark:bg-neutral-900">
                  <img
                    src={rel.featured_image}
                    alt={rel.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold text-red-600 dark:text-red-500 uppercase block">
                    {rel.category.name}
                  </span>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-red-600 dark:group-hover:text-red-400 line-clamp-2 transition-colors">
                    {rel.title}
                  </h4>
                  <span className="text-[10px] text-slate-400 dark:text-neutral-500 mt-1 block">
                    {rel.read_time}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom Back Button */}
      <div className="pt-6">
        <button
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-red-600 dark:text-red-500 hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to all articles
        </button>
      </div>
    </article>
  );
};
