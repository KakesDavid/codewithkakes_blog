import React from 'react';
import { TrendingUp } from 'lucide-react';
import { Article } from '../types/blog';
import { TrendingItemSkeleton } from './common/Skeletons';

interface TrendingSidebarProps {
  trendingArticles: Article[];
  loading?: boolean;
  onNavigate: (path: string) => void;
}

export const TrendingSidebar: React.FC<TrendingSidebarProps> = ({
  trendingArticles,
  loading = false,
  onNavigate,
}) => {
  return (
    <div className="bg-white dark:bg-black rounded-xl border border-slate-200/90 dark:border-neutral-900 p-5 shadow-xs w-full">
      {/* Header */}
      <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100 dark:border-neutral-900">
        <TrendingUp className="w-4 h-4 text-blue-600 dark:text-red-500 stroke-[2.5]" />
        <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
          Trending Now
        </h3>
      </div>

      {/* Loading Skeleton State */}
      {loading ? (
        <div className="divide-y divide-slate-100 dark:divide-neutral-900">
          {['01', '02', '03', '04', '05'].map((rank) => (
            <TrendingItemSkeleton key={rank} rankNumber={rank} />
          ))}
        </div>
      ) : trendingArticles.length === 0 ? (
        /* Empty State */
        <div className="py-6 text-center text-slate-400 dark:text-neutral-500 text-xs">
          <p className="font-semibold text-slate-700 dark:text-neutral-300">No trending articles yet</p>
          <p className="text-[11px] text-slate-500 mt-1">Articles will trend as readers view stories.</p>
        </div>
      ) : (
        /* Numbered Items */
        <div className="divide-y divide-slate-100 dark:divide-neutral-900">
          {trendingArticles.map((article, index) => {
            const rank = String(index + 1).padStart(2, '0');
            return (
              <article
                key={article.id}
                onClick={() => onNavigate(`/blog/${article.slug}`)}
                className="py-3.5 first:pt-1 last:pb-1 flex items-start gap-3 group cursor-pointer"
              >
                {/* Rank */}
                <span className="text-sm font-bold text-slate-400 dark:text-neutral-500 tabular-nums shrink-0 pt-0.5">
                  {rank}
                </span>

                {/* Thumbnail */}
                <div className="w-14 h-14 rounded-lg overflow-hidden bg-slate-100 dark:bg-neutral-900 shrink-0 border border-slate-100 dark:border-neutral-900">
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

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigate(`/category/${article.category.slug}`);
                    }}
                    className="text-[10px] font-bold text-blue-600 dark:text-red-500 hover:text-blue-700 dark:hover:text-red-400 block text-left truncate cursor-pointer"
                  >
                    {article.category.name}
                  </button>

                  <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-red-500 leading-snug line-clamp-2 transition-colors mt-0.5 mb-1">
                    {article.title}
                  </h4>

                  <span className="text-[10px] text-slate-400 dark:text-neutral-500 font-medium block">
                    {article.read_time}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
