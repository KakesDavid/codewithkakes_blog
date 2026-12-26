import React from 'react';
import { ArrowLeft, Search as SearchIcon, Folder, BookOpen, AlertCircle } from 'lucide-react';
import { Article, Category } from '../types/blog';
import { LatestArticleCardSkeleton } from './common/Skeletons';
import { EmptyState } from './common/EmptyState';
import { AdSlot } from './AdSlot';

interface ArticleListViewProps {
  title: string;
  subtitle?: string;
  articles: Article[];
  loading?: boolean;
  isCategoryPage?: boolean;
  categoryExists?: boolean;
  currentCategory?: Category;
  searchQuery?: string;
  onNavigate: (path: string) => void;
}

export const ArticleListView: React.FC<ArticleListViewProps> = ({
  title,
  subtitle,
  articles,
  loading = false,
  isCategoryPage = false,
  categoryExists = true,
  currentCategory,
  searchQuery,
  onNavigate,
}) => {
  return (
    <div className="w-full space-y-6 animate-fade-in">
      {/* Header Banner */}
      <div className="pb-4 border-b border-slate-100 dark:border-neutral-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <button
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-red-600 dark:text-neutral-400 dark:hover:text-red-400 mb-2 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Articles</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="w-1.5 h-6 bg-red-600 rounded-full inline-block" />
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {title}
            </h1>
            {!loading && categoryExists && (
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-neutral-900 text-slate-600 dark:text-neutral-300">
                {articles.length}
              </span>
            )}
          </div>

          {subtitle && (
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-neutral-400">
              {subtitle}
            </p>
          )}
        </div>

        {searchQuery && (
          <button
            onClick={() => onNavigate('/')}
            className="text-xs text-red-600 dark:text-red-500 hover:underline self-start sm:self-auto cursor-pointer"
          >
            Clear search
          </button>
        )}
      </div>

      {/* Category Banner Advertisement (Requirement 6) */}
      {isCategoryPage && currentCategory && (
        <AdSlot
          type="top-banner"
          placementId="category_top_banner"
          categorySlug={currentCategory.slug}
          className="my-1"
        />
      )}

      {/* 1. Loading Skeleton State */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <LatestArticleCardSkeleton key={i} />
          ))}
        </div>
      ) : isCategoryPage && !categoryExists ? (
        /* 2. Category 404 / Not Found */
        <EmptyState
          title="Category not found"
          description="The requested category does not exist or has been retired."
          icon={AlertCircle}
          actionLabel="Return to Homepage"
          onAction={() => onNavigate('/')}
        />
      ) : isCategoryPage && articles.length === 0 ? (
        /* 3. Empty Category State */
        <EmptyState
          title="No articles in this category yet"
          description="Check back soon for new stories."
          icon={Folder}
          actionLabel="Browse All Articles"
          onAction={() => onNavigate('/search')}
          secondaryActionLabel="Return to Homepage"
          onSecondaryAction={() => onNavigate('/')}
        />
      ) : searchQuery && articles.length === 0 ? (
        /* 4. No Search Results State */
        <EmptyState
          title="No results found"
          description="We couldn't find any articles matching your search."
          icon={SearchIcon}
          actionLabel="Clear search"
          onAction={() => onNavigate('/')}
          secondaryActionLabel="Browse All Stories"
          onSecondaryAction={() => onNavigate('/search')}
        />
      ) : articles.length === 0 ? (
        /* 5. General Empty State */
        <EmptyState
          title="No articles yet"
          description="New stories will appear here soon."
          icon={BookOpen}
          actionLabel="Return to Homepage"
          onAction={() => onNavigate('/')}
        />
      ) : (
        /* 6. Results Grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {articles.map((article) => (
            <article
              key={article.id}
              onClick={() => onNavigate(`/blog/${article.slug}`)}
              className="group cursor-pointer flex flex-col h-full bg-white dark:bg-black rounded-xl border border-slate-200/90 dark:border-neutral-900 p-4 transition-all hover:border-red-300 dark:hover:border-red-600/60 hover:shadow-xs"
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

              {/* Details */}
              <div className="flex flex-col flex-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-red-600 dark:text-red-500 mb-1.5 block">
                  {article.category.name}
                </span>

                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-red-600 dark:group-hover:text-red-500 leading-snug line-clamp-2 transition-colors mb-2">
                  {article.title}
                </h3>

                <p className="text-xs text-slate-500 dark:text-neutral-400 line-clamp-2 leading-relaxed mb-4 flex-1">
                  {article.excerpt}
                </p>

                {/* Footer Meta */}
                <div className="text-[11px] text-slate-400 dark:text-neutral-500 flex items-center justify-between pt-2 border-t border-slate-100 dark:border-neutral-900">
                  <div className="flex items-center gap-1.5 truncate">
                    <span className="font-medium text-slate-600 dark:text-neutral-400">
                      {article.author.name}
                    </span>
                    <span>·</span>
                    <span className="shrink-0">{article.read_time}</span>
                  </div>
                  <span className="text-red-600 dark:text-red-500 font-semibold group-hover:translate-x-0.5 transition-transform shrink-0">
                    Read →
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
