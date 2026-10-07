import React from 'react';
import { ArrowRight, BookOpen } from 'lucide-react';
import { Article } from '../types/blog';
import { LatestArticleCardSkeleton } from './common/Skeletons';
import { EmptyState } from './common/EmptyState';

interface LatestArticlesProps {
  articles: Article[];
  loading?: boolean;
  onNavigate: (path: string) => void;
  onViewAll?: () => void;
}

export const LatestArticles: React.FC<LatestArticlesProps> = ({
  articles,
  loading = false,
  onNavigate,
  onViewAll,
}) => {
  return (
    <section className="w-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          {/* Accent indicator */}
          <span className="w-1.5 h-5 bg-blue-600 dark:bg-red-600 rounded-full inline-block" />
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Latest Articles
          </h2>
        </div>

        <button
          onClick={onViewAll || (() => onNavigate('/search'))}
          className="text-xs sm:text-sm font-semibold text-blue-600 dark:text-red-500 hover:text-blue-700 dark:hover:text-red-400 flex items-center gap-1 transition-colors cursor-pointer"
        >
          View all
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Loading Skeleton State */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6">
          {Array.from({ length: 4 }).map((_, idx) => (
            <LatestArticleCardSkeleton key={idx} />
          ))}
        </div>
      ) : articles.length === 0 ? (
        /* Empty State */
        <EmptyState
          title="No articles yet"
          description="New stories will appear here soon."
          icon={BookOpen}
        />
      ) : (
        /* Content Grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6">
          {articles.map((article) => (
            <article
              key={article.id}
              onClick={() => onNavigate(`/blog/${article.slug}`)}
              className="group cursor-pointer flex flex-col h-full"
            >
              {/* Thumbnail */}
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg bg-slate-100 dark:bg-neutral-900 mb-3 shadow-2xs border border-slate-100 dark:border-neutral-900">
                <img
                  src={article.featured_image}
                  alt={article.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
              </div>

              {/* Content Details */}
              <div className="flex flex-col flex-1">
                {/* Category */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onNavigate(`/category/${article.category.slug}`);
                  }}
                  className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-red-500 hover:text-blue-700 dark:hover:text-red-400 text-left mb-1.5 cursor-pointer"
                >
                  {article.category.name}
                </button>

                {/* Title */}
                <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-red-500 leading-snug line-clamp-2 transition-colors mb-2">
                  {article.title}
                </h3>

                {/* Excerpt */}
                <p className="text-xs text-slate-500 dark:text-neutral-400 line-clamp-2 leading-relaxed mb-3 flex-1">
                  {article.excerpt}
                </p>

                {/* Footer Meta */}
                <div className="text-[11px] text-slate-400 dark:text-neutral-500 flex items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-neutral-900">
                  <span className="font-medium text-slate-600 dark:text-neutral-400 truncate">
                    {article.author.name}
                  </span>
                  <span>·</span>
                  <span className="shrink-0">
                    {article.published_at
                      ? new Date(article.published_at).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        })
                      : 'Recent'}
                  </span>
                  <span>·</span>
                  <span className="shrink-0">{article.read_time}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
