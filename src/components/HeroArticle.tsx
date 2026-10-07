import React, { useState } from 'react';
import { ArrowRight, Sparkles, Image as ImageIcon } from 'lucide-react';
import { Article } from '../types/blog';
import { EmptyState } from './common/EmptyState';

interface HeroArticleProps {
  article?: Article | null;
  onNavigate: (path: string) => void;
}

export const HeroArticle: React.FC<HeroArticleProps> = ({ article, onNavigate }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (!article) {
    return (
      <EmptyState
        title="No featured story yet"
        description="Published stories marked as featured will appear here on the homepage."
        icon={Sparkles}
        className="my-4"
      />
    );
  }

  const publishDate = article.published_at
    ? new Date(article.published_at).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Recent';

  return (
    <article
      className="group cursor-pointer w-full"
      onClick={() => onNavigate(`/blog/${article.slug}`)}
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8 items-center w-full">
        {/* Left: Featured Image */}
        <div className="md:col-span-6 lg:col-span-7 w-full">
          <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-neutral-900 shadow-xs border border-slate-100 dark:border-neutral-900">
            {!imgFailed ? (
              <img
                src={article.featured_image}
                alt={article.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                onError={() => setImgFailed(true)}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 dark:bg-neutral-900 text-slate-400">
                <ImageIcon className="w-8 h-8 mb-1 opacity-60" />
                <span className="text-[11px] font-medium">{article.category?.name || 'Story'}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Article Details */}
        <div className="md:col-span-6 lg:col-span-5 flex flex-col justify-center min-w-0">
          {/* Category Tag */}
          <div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onNavigate(`/category/${article.category.slug}`);
              }}
              className="text-xs sm:text-sm font-bold uppercase tracking-wider text-blue-600 dark:text-red-500 hover:text-blue-700 dark:hover:text-red-400 transition-colors cursor-pointer"
            >
              {article.category.name}
            </button>
          </div>

          {/* Title - clean normal header size */}
          <h1 className="mt-2 text-lg sm:text-xl lg:text-2xl font-bold text-slate-900 dark:text-white leading-snug tracking-tight group-hover:text-blue-600 dark:group-hover:text-red-500 transition-colors">
            {article.title}
          </h1>

          {/* Excerpt */}
          <p className="mt-3 text-slate-600 dark:text-neutral-300 text-sm sm:text-base leading-relaxed line-clamp-3">
            {article.excerpt}
          </p>

          {/* Author Metadata Row */}
          <div className="mt-5 flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-full overflow-hidden bg-slate-200 dark:bg-neutral-800 shrink-0 ring-1 ring-slate-200 dark:ring-neutral-800">
              <img
                src={article.author?.avatar && !article.author.avatar.includes('unsplash') ? article.author.avatar : '/kakes_david.jpeg'}
                alt={article.author?.name || 'Kakes David'}
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/kakes_david.jpeg';
                }}
              />
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-700 dark:text-neutral-300 font-medium">
              <span className="font-semibold text-slate-900 dark:text-neutral-100">
                {article.author.name}
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-500 dark:text-neutral-400">{publishDate}</span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-500 dark:text-neutral-400">{article.read_time}</span>
            </div>
          </div>

          {/* Read More Link */}
          <div className="mt-4">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-red-500 group-hover:text-blue-700 dark:group-hover:text-red-400 transition-colors">
              Read more
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </span>
          </div>
        </div>
      </div>
    </article>
  );
};
