import React from 'react';
import { ArrowRight, Brain, Code2, Shield, Terminal, Folder } from 'lucide-react';
import { Category } from '../types/blog';
import { CategoryCardSkeleton } from './common/Skeletons';
import { EmptyState } from './common/EmptyState';

interface CategorySectionProps {
  categories: Category[];
  loading?: boolean;
  onNavigate: (path: string) => void;
}

export const CategorySection: React.FC<CategorySectionProps> = ({
  categories,
  loading = false,
  onNavigate,
}) => {
  const getIcon = (slug: string) => {
    switch (slug?.toLowerCase()) {
      case 'ai':
        return <Brain className="w-6 h-6 text-blue-600 dark:text-red-500 stroke-[2.2]" />;
      case 'developer-tools':
      case 'devtools':
        return <Code2 className="w-6 h-6 text-blue-600 dark:text-red-500 stroke-[2.2]" />;
      case 'cybersecurity':
      case 'security':
        return <Shield className="w-6 h-6 text-blue-600 dark:text-red-500 stroke-[2.2]" />;
      case 'tutorials':
      case 'tutorial':
        return <Terminal className="w-6 h-6 text-blue-600 dark:text-red-500 stroke-[2.2]" />;
      case 'resources':
      default:
        return <Folder className="w-6 h-6 text-blue-600 dark:text-red-500 stroke-[2.2]" />;
    }
  };

  // Display top 3 categories on homepage section
  const displayCategories = categories.slice(0, 3);

  return (
    <section className="w-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 sm:mb-5">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <span className="w-1 sm:w-1.5 h-4 sm:h-5 bg-red-600 rounded-full inline-block shrink-0" />
          <h2 className="text-sm sm:text-base md:text-xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
            Explore by Category
          </h2>
        </div>

        <button
          onClick={() => onNavigate('/')}
          className="text-[11px] sm:text-xs md:text-sm font-semibold text-red-600 dark:text-red-500 hover:text-red-700 dark:hover:text-red-400 flex items-center gap-1 transition-colors cursor-pointer shrink-0 ml-2"
        >
          View all categories
          <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
        </button>
      </div>

      {/* Loading Skeletons */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {Array.from({ length: 3 }).map((_, i) => (
            <CategoryCardSkeleton key={i} />
          ))}
        </div>
      ) : displayCategories.length === 0 ? (
        /* Empty State */
        <EmptyState
          title="No categories available"
          description="Categories will appear here once published."
          icon={Folder}
        />
      ) : (
        /* Categories Grid */
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {displayCategories.map((cat) => (
            <div
              key={cat.id}
              onClick={() => onNavigate(`/category/${cat.slug}`)}
              className="group cursor-pointer bg-white dark:bg-black border border-slate-200/90 dark:border-neutral-900 rounded-xl p-5 sm:p-6 transition-all duration-200 hover:border-red-300 dark:hover:border-red-600/60 hover:shadow-xs flex flex-col justify-between"
            >
              <div>
                {/* Category Icon */}
                <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-red-50/70 dark:bg-red-950/40 mb-4 group-hover:scale-105 transition-transform">
                  {getIcon(cat.slug)}
                </div>

                {/* Title */}
                <h3 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-red-600 dark:group-hover:text-red-500 transition-colors">
                  {cat.name}
                </h3>

                {/* Subtitle */}
                <p className="mt-2 text-xs text-slate-500 dark:text-neutral-400 leading-relaxed">
                  {cat.description}
                </p>
              </div>

              {/* Explore Link */}
              <div className="mt-5 pt-3">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-500 group-hover:text-red-700 dark:group-hover:text-red-400">
                  Explore
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
