import React, { useState } from 'react';
import { Search, Sun, Moon, Menu, X, ArrowRight, ShieldCheck } from 'lucide-react';
import { Article, Category } from '../types/blog';

interface NavbarProps {
  categories: Category[];
  activeCategorySlug?: string;
  isHomeActive?: boolean;
  onNavigate: (path: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenSubscribe: () => void;
  searchResults: Article[];
}

export const Navbar: React.FC<NavbarProps> = ({
  categories,
  activeCategorySlug,
  isHomeActive,
  onNavigate,
  searchQuery,
  onSearchChange,
  isDark,
  onToggleTheme,
  onOpenSubscribe,
  searchResults,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      onNavigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
      setSearchFocused(false);
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full bg-white/95 dark:bg-slate-950/95 backdrop-blur-md transition-colors border-b border-slate-100 dark:border-slate-800 shadow-sm">
      {/* 1. Top Utility Header */}
      <div className="hidden sm:block border-b border-slate-100 dark:border-slate-800/80 text-xs w-full overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-8 flex items-center justify-between">
          <div className="text-slate-500 dark:text-slate-400 font-medium tracking-wide text-[11px] sm:text-xs truncate">
            Build · Learn · Grow
          </div>

          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            {/* Social Icons */}
            <div className="hidden md:flex items-center gap-3 text-slate-500 dark:text-slate-400">
              <a
                href="https://x.com"
                target="_blank"
                rel="noreferrer"
                className="hover:text-slate-900 dark:hover:text-white transition-colors"
                title="Follow on X"
                aria-label="Follow on X"
              >
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>

              <a
                href="https://github.com"
                target="_blank"
                rel="noreferrer"
                className="hover:text-slate-900 dark:hover:text-white transition-colors"
                title="GitHub"
                aria-label="GitHub"
              >
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                  <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                </svg>
              </a>

              <a
                href="https://youtube.com"
                target="_blank"
                rel="noreferrer"
                className="hover:text-slate-900 dark:hover:text-white transition-colors"
                title="YouTube"
                aria-label="YouTube"
              >
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                </svg>
              </a>

              <a
                href="https://linkedin.com"
                target="_blank"
                rel="noreferrer"
                className="hover:text-slate-900 dark:hover:text-white transition-colors"
                title="LinkedIn"
                aria-label="LinkedIn"
              >
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                </svg>
              </a>
            </div>

            <span className="hidden md:inline-block w-px h-3 bg-slate-200 dark:bg-slate-700" />

            <button
              onClick={onOpenSubscribe}
              className="hidden sm:inline-block text-slate-600 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 font-medium transition-colors cursor-pointer"
            >
              Subscribe to Newsletter
            </button>

            <button
              onClick={onToggleTheme}
              className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors ml-1 cursor-pointer shrink-0"
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {/* 2. Main Navigation Bar */}
      <div className="w-full bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-100 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5">
          <div className="flex items-center justify-between gap-4">
          <button
            onClick={() => onNavigate('/')}
            className="flex items-center text-left focus:outline-none cursor-pointer"
          >
            <span className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Code
            </span>
            <span className="text-2xl font-extrabold tracking-tight text-blue-600">
              WithKakes
            </span>
          </button>

          <nav className="hidden lg:flex items-center gap-7">
            <button
              onClick={() => onNavigate('/')}
              className={`relative py-1 text-sm font-semibold transition-colors cursor-pointer ${
                isHomeActive
                  ? 'text-blue-600 dark:text-blue-400 font-bold'
                  : 'text-slate-700 hover:text-blue-600 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Home
              {isHomeActive && (
                <span className="absolute bottom-[-10px] left-0 right-0 h-[2.5px] bg-blue-600 dark:bg-blue-400 rounded-full" />
              )}
            </button>

            {categories.map((cat) => {
              const isActive = activeCategorySlug === cat.slug;
              return (
                <button
                  key={cat.id}
                  onClick={() => onNavigate(`/category/${cat.slug}`)}
                  className={`relative py-1 text-sm font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'text-blue-600 dark:text-blue-400 font-bold'
                      : 'text-slate-700 hover:text-blue-600 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {cat.name}
                  {isActive && (
                    <span className="absolute bottom-[-10px] left-0 right-0 h-[2.5px] bg-blue-600 dark:bg-blue-400 rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3">
            <form onSubmit={handleSearchSubmit} className="relative">
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search articles..."
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setTimeout(() => setSearchFocused(false), 200)}
                  className="pl-9 pr-3 py-1.5 text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md w-28 xs:w-36 sm:w-52 md:w-60 max-w-full focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 text-slate-900 dark:text-white placeholder:text-slate-400 transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    className="absolute right-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {searchFocused && searchQuery.trim() && (
                <div className="absolute top-full mt-2 right-0 w-72 sm:w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl p-2 z-50">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-2 py-1 flex items-center justify-between">
                    <span>Matching Articles ({searchResults.length})</span>
                    <button
                      type="submit"
                      className="text-blue-600 hover:underline normal-case text-[11px]"
                    >
                      View all results →
                    </button>
                  </div>
                  {searchResults.length === 0 ? (
                    <div className="p-3 text-xs text-slate-500 dark:text-slate-400 text-center">
                      No articles found for "{searchQuery}"
                    </div>
                  ) : (
                    <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {searchResults.slice(0, 5).map((article) => (
                        <button
                          key={article.id}
                          type="button"
                          onClick={() => {
                            onNavigate(`/blog/${article.slug}`);
                            onSearchChange('');
                          }}
                          className="w-full text-left p-2 hover:bg-slate-50 dark:hover:bg-slate-800/80 rounded transition-colors group flex items-start gap-2 cursor-pointer"
                        >
                          <div className="flex-1">
                            <span className="text-[10px] font-semibold text-blue-600 uppercase block">
                              {article.category.name}
                            </span>
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 group-hover:text-blue-600 line-clamp-1">
                              {article.title}
                            </span>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 shrink-0 mt-1" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </form>

            <button
              onClick={onOpenSubscribe}
              className="hidden sm:inline-flex items-center justify-center bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold text-xs sm:text-sm px-4 sm:px-5 py-2 rounded-md transition-colors shadow-sm cursor-pointer"
            >
              Subscribe
            </button>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Open mobile menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 pb-3 space-y-1 max-h-[70vh] overflow-y-auto px-1">
            <button
              onClick={() => {
                onNavigate('/');
                setMobileMenuOpen(false);
              }}
              className={`w-full text-left px-3 py-2 rounded-md text-sm font-semibold transition-colors flex items-center justify-between cursor-pointer ${
                isHomeActive
                  ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900'
              }`}
            >
              <span>Home</span>
              {isHomeActive && <span className="w-1.5 h-1.5 bg-blue-600 rounded-full" />}
            </button>

            {categories.map((cat) => {
              const isActive = activeCategorySlug === cat.slug;
              return (
                <button
                  key={cat.id}
                  onClick={() => {
                    onNavigate(`/category/${cat.slug}`);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-md text-sm font-semibold transition-colors flex items-center justify-between cursor-pointer ${
                    isActive
                      ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900'
                  }`}
                >
                  <span>{cat.name}</span>
                  {isActive && <span className="w-1.5 h-1.5 bg-blue-600 rounded-full" />}
                </button>
              );
            })}

            <div className="pt-2 px-1">
              <button
                onClick={() => {
                  onOpenSubscribe();
                  setMobileMenuOpen(false);
                }}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm py-2 rounded-md transition-colors text-center cursor-pointer"
              >
                Subscribe to Newsletter
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  </header>
);
};
