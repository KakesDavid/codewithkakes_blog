import React from 'react';

// Base Shimmer Element
export const SkeletonPulse: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`animate-pulse bg-slate-200 dark:bg-slate-800/80 rounded ${className}`} />
);

// 1. Hero Article Skeleton (100% matches HeroArticle dimensions)
export const HeroArticleSkeleton: React.FC = () => {
  return (
    <div className="w-full">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8 items-center">
        {/* Left: Featured Image Skeleton */}
        <div className="md:col-span-6 lg:col-span-7">
          <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden rounded-xl bg-slate-200 dark:bg-slate-800/80 animate-pulse" />
        </div>

        {/* Right: Article Details Skeleton */}
        <div className="md:col-span-6 lg:col-span-5 flex flex-col justify-center space-y-3">
          {/* Category Tag */}
          <SkeletonPulse className="h-4 w-24 rounded-full" />

          {/* Title (2 lines) */}
          <div className="space-y-2 mt-1">
            <SkeletonPulse className="h-6 sm:h-7 w-full" />
            <SkeletonPulse className="h-6 sm:h-7 w-3/4" />
          </div>

          {/* Excerpt (3 lines) */}
          <div className="space-y-1.5 pt-1">
            <SkeletonPulse className="h-4 w-full" />
            <SkeletonPulse className="h-4 w-11/12" />
            <SkeletonPulse className="h-4 w-4/5" />
          </div>

          {/* Author Metadata Row */}
          <div className="pt-2 flex items-center gap-2.5">
            <SkeletonPulse className="w-6 h-6 rounded-full shrink-0" />
            <SkeletonPulse className="h-3.5 w-40" />
          </div>

          {/* Read More Link */}
          <div className="pt-2">
            <SkeletonPulse className="h-4 w-28" />
          </div>
        </div>
      </div>
    </div>
  );
};

// 2. Latest Article Card Skeleton (Matches LatestArticles cards)
export const LatestArticleCardSkeleton: React.FC = () => {
  return (
    <div className="flex flex-col h-full space-y-3">
      {/* Thumbnail */}
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg bg-slate-200 dark:bg-slate-800/80 animate-pulse shadow-2xs" />

      {/* Details */}
      <div className="flex flex-col flex-1 space-y-2">
        {/* Category */}
        <SkeletonPulse className="h-3 w-20" />

        {/* Title */}
        <SkeletonPulse className="h-4 w-full" />
        <SkeletonPulse className="h-4 w-4/5" />

        {/* Excerpt */}
        <SkeletonPulse className="h-3 w-full" />
        <SkeletonPulse className="h-3 w-2/3" />

        {/* Footer Meta */}
        <div className="pt-2 flex items-center justify-between border-t border-slate-100 dark:border-slate-800/80">
          <SkeletonPulse className="h-3 w-24" />
          <SkeletonPulse className="h-3 w-16" />
        </div>
      </div>
    </div>
  );
};

// 3. Trending Article Item Skeleton (Matches TrendingSidebar)
export const TrendingItemSkeleton: React.FC<{ rankNumber?: string }> = ({ rankNumber = '01' }) => {
  return (
    <div className="py-3.5 first:pt-1 last:pb-1 flex items-start gap-3">
      {/* Rank */}
      <span className="text-sm font-bold text-slate-300 dark:text-slate-700 tabular-nums shrink-0 pt-0.5">
        {rankNumber}
      </span>

      {/* Thumbnail */}
      <div className="w-14 h-14 rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-800/80 shrink-0 animate-pulse" />

      {/* Content */}
      <div className="flex-1 min-w-0 space-y-1.5">
        <SkeletonPulse className="h-2.5 w-16" />
        <SkeletonPulse className="h-3.5 w-full" />
        <SkeletonPulse className="h-3.5 w-3/4" />
        <SkeletonPulse className="h-2.5 w-12" />
      </div>
    </div>
  );
};

// 4. Category Card Skeleton (Matches CategorySection)
export const CategoryCardSkeleton: React.FC = () => {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col justify-between space-y-4">
      <div>
        {/* Category Icon */}
        <div className="w-10 h-10 rounded-lg bg-slate-200 dark:bg-slate-800/80 animate-pulse mb-4" />
        {/* Title */}
        <SkeletonPulse className="h-5 w-28 mb-2" />
        {/* Description */}
        <SkeletonPulse className="h-3.5 w-full mb-1" />
        <SkeletonPulse className="h-3.5 w-3/4" />
      </div>

      <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80">
        <SkeletonPulse className="h-3 w-16" />
      </div>
    </div>
  );
};

// 5. Article Detail Page Skeleton (Matches ArticleDetailView)
export const ArticlePageSkeleton: React.FC = () => {
  return (
    <div className="w-full space-y-6 animate-pulse">
      {/* Top Nav Bar Placeholder */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
        <SkeletonPulse className="h-4 w-36" />
        <div className="flex gap-2">
          <SkeletonPulse className="w-8 h-8 rounded-lg" />
          <SkeletonPulse className="w-8 h-8 rounded-lg" />
        </div>
      </div>

      {/* Article Header */}
      <div className="space-y-3">
        <SkeletonPulse className="h-4 w-24" />
        <SkeletonPulse className="h-8 sm:h-10 w-full" />
        <SkeletonPulse className="h-8 sm:h-10 w-4/5" />

        {/* Author row */}
        <div className="flex items-center gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <SkeletonPulse className="w-8 h-8 rounded-full shrink-0" />
          <div className="space-y-1">
            <SkeletonPulse className="h-4 w-32" />
            <SkeletonPulse className="h-3 w-20" />
          </div>
          <div className="ml-auto flex gap-3">
            <SkeletonPulse className="h-3 w-20" />
            <SkeletonPulse className="h-3 w-16" />
          </div>
        </div>
      </div>

      {/* Featured Image */}
      <div className="relative aspect-[16/9] w-full rounded-xl bg-slate-200 dark:bg-slate-800/80 overflow-hidden" />

      {/* Long-form content paragraphs */}
      <div className="space-y-4 pt-4">
        <SkeletonPulse className="h-4 w-full" />
        <SkeletonPulse className="h-4 w-full" />
        <SkeletonPulse className="h-4 w-11/12" />
        <SkeletonPulse className="h-4 w-5/6" />

        {/* Heading */}
        <SkeletonPulse className="h-6 w-1/2 pt-4" />

        <SkeletonPulse className="h-4 w-full" />
        <SkeletonPulse className="h-4 w-full" />
        <SkeletonPulse className="h-4 w-3/4" />

        {/* Code Snippet box */}
        <div className="rounded-xl bg-slate-900/60 p-5 border border-slate-800 space-y-2">
          <SkeletonPulse className="h-3 w-24 bg-slate-800" />
          <SkeletonPulse className="h-3.5 w-full bg-slate-800" />
          <SkeletonPulse className="h-3.5 w-4/5 bg-slate-800" />
          <SkeletonPulse className="h-3.5 w-2/3 bg-slate-800" />
        </div>

        <SkeletonPulse className="h-4 w-full" />
        <SkeletonPulse className="h-4 w-4/5" />
      </div>
    </div>
  );
};

// 6. Admin Dashboard Stats Skeleton
export const DashboardStatsSkeleton: React.FC = () => {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2"
        >
          <SkeletonPulse className="h-3 w-20" />
          <SkeletonPulse className="h-7 w-16" />
        </div>
      ))}
    </div>
  );
};

// 7. Table Skeleton
export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => {
  return (
    <div className="w-full divide-y divide-slate-100 dark:divide-slate-800 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="py-3 px-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="w-10 h-10 rounded-md bg-slate-200 dark:bg-slate-800 shrink-0" />
            <div className="space-y-1.5 flex-1 min-w-0">
              <SkeletonPulse className="h-4 w-3/4" />
              <SkeletonPulse className="h-2.5 w-1/2" />
            </div>
          </div>
          <SkeletonPulse className="h-4 w-20 shrink-0" />
          <SkeletonPulse className="h-4 w-16 shrink-0" />
          <SkeletonPulse className="h-4 w-12 shrink-0" />
        </div>
      ))}
    </div>
  );
};
