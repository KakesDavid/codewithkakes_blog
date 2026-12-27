import React, { useState, useRef, useEffect } from 'react';
import { Search, Sun, Moon, Menu, X, ArrowRight, ShieldCheck } from 'lucide-react';
import { Article, Category } from '../types/blog';
import { SocialIcons } from './common/SocialIcons';

interface NavbarProps {
  categories: Category[];
  activeCategorySlug?: string;
  isHomeActive?: boolean;
  isAboutActive?: boolean;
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
  isAboutActive,
  onNavigate,
  searchQuery,
  onSearchChange,
  isDark,
  onToggleTheme,
  onOpenSubscribe,
  searchResults,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const mobileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mobileSearchOpen) {
      setTimeout(() => mobileInputRef.current?.focus(), 50);
    }
  }, [mobileSearchOpen]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      onNavigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
      setSearchFocused(false);
      setMobileSearchOpen(false);
    }
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 w-full bg-white/95 dark:bg-black/95 backdrop-blur-md transition-colors border-b border-slate-100 dark:border-neutral-900 shadow-sm">
      {/* 1. Top Utility Header */}
      <div className="hidden sm:block border-b border-slate-100 dark:border-neutral-900 text-xs w-full overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-8 flex items-center justify-between">
          <div className="text-slate-500 dark:text-neutral-400 font-medium tracking-wide text-[11px] sm:text-xs truncate">
            Build · Learn · Grow
          </div>

          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            {/* Social Icons (only filled-in profiles are shown) */}
            <SocialIcons className="hidden md:flex" />

            <span className="hidden md:inline-block w-px h-3 bg-slate-200 dark:bg-neutral-800" />

            <button
              onClick={onOpenSubscribe}
              className="hidden sm:inline-block text-slate-600 hover:text-red-600 dark:text-neutral-400 dark:hover:text-red-400 font-medium transition-colors cursor-pointer"
            >
              Subscribe to Newsletter
            </button>

            <button
              onClick={onToggleTheme}
              className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-red-400 transition-colors ml-1 cursor-pointer shrink-0"
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="w-3.5 h-3.5 text-red-500" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {/* 2. Main Navigation Bar */}
      <div className="relative w-full bg-white/95 dark:bg-black/95 backdrop-blur-md border-b border-slate-100 dark:border-neutral-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-5">
          <div className="flex items-center justify-between gap-4">
            <button
              onClick={() => onNavigate('/')}
              className="flex items-center text-left focus:outline-none cursor-pointer"
            >
              {/* Mobile text logo: CK badge + CodeWithKakes */}
              <div className="sm:hidden flex items-center gap-1.5">
                <span className="w-6 h-6 rounded bg-red-600 text-white font-black text-xs flex items-center justify-center shrink-0 shadow-2xs">
                  CK
                </span>
                <span className="text-base font-extrabold tracking-tight">
                  <span className="text-slate-900 dark:text-white">Code</span>
                  <span className="text-red-600">WithKakes</span>
                </span>
              </div>
              {/* Desktop text logo: CodeWithKakes */}
              <span className="hidden sm:inline-flex items-center">
                <span className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  Code
                </span>
                <span className="text-2xl font-extrabold tracking-tight text-red-600">
                  WithKakes
                </span>
              </span>
            </button>

            <nav className="hidden lg:flex items-center gap-7">
              <button
                onClick={() => onNavigate('/')}
                className={`relative py-1 text-sm font-semibold transition-colors cursor-pointer ${
                  isHomeActive
                    ? 'text-red-600 dark:text-red-500 font-bold'
                    : 'text-slate-700 hover:text-red-600 dark:text-neutral-300 dark:hover:text-red-400'
                }`}
              >
                Home
                {isHomeActive && (
                  <span className="absolute bottom-[-10px] left-0 right-0 h-[2.5px] bg-red-600 dark:bg-red-600 rounded-full" />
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
                        ? 'text-red-600 dark:text-red-500 font-bold'
                        : 'text-slate-700 hover:text-red-600 dark:text-neutral-300 dark:hover:text-red-400'
                    }`}
                  >
                    {cat.name}
                    {isActive && (
                      <span className="absolute bottom-[-10px] left-0 right-0 h-[2.5px] bg-red-600 dark:bg-red-600 rounded-full" />
                    )}
                  </button>
                );
              })}
              <button
                onClick={() => onNavigate('/about')}
                aria-current={isAboutActive ? 'page' : undefined}
                className={`relative py-1 text-sm font-semibold transition-colors cursor-pointer ${
                  isAboutActive
                    ? 'text-red-600 dark:text-red-500 font-bold'
                    : 'text-slate-700 hover:text-red-600 dark:text-neutral-300 dark:hover:text-red-400'
                }`}
              >
                About
                {isAboutActive && (
                  <span className="absolute bottom-[-10px] left-0 right-0 h-[2.5px] bg-red-600 dark:bg-red-600 rounded-full" />
                )}
              </button>
            </nav>

            <div className="flex items-center gap-2 sm:gap-3">
              {/* Desktop Search Bar */}
              <form onSubmit={handleSearchSubmit} className="hidden sm:block relative">
                <div className="relative flex items-center">
                  <Search className="w-4 h-4 text-slate-400 dark:text-neutral-500 absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search articles..."
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => setTimeout(() => setSearchFocused(false), 200)}
                    className="pl-9 pr-8 py-1.5 text-xs sm:text-sm bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-md w-40 sm:w-52 md:w-60 focus:outline-none focus:ring-1 focus:ring-red-500 dark:focus:ring-red-600 focus:border-red-500 dark:focus:border-red-600 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 transition-all"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => onSearchChange('')}
                      className="absolute right-2 text-slate-400 hover:text-slate-600 dark:hover:text-neutral-200 p-0.5 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {searchFocused && searchQuery.trim() && (
                  <div className="absolute top-full mt-2 right-0 w-72 sm:w-80 bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-lg shadow-xl p-2 z-50">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-neutral-500 px-2 py-1 flex items-center justify-between">
                      <span>Matching Articles ({searchResults.length})</span>
                      <button
                        type="submit"
                        className="text-red-600 dark:text-red-400 hover:underline normal-case text-[11px]"
                      >
                        View all results →
                      </button>
                    </div>
                    {searchResults.length === 0 ? (
                      <div className="p-3 text-xs text-slate-500 dark:text-neutral-400 text-center">
                        No articles found for "{searchQuery}"
                      </div>
                    ) : (
                      <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-neutral-800">
                        {searchResults.slice(0, 5).map((article) => (
                          <button
                            key={article.id}
                            type="button"
                            onClick={() => {
                              onNavigate(`/blog/${article.slug}`);
                              onSearchChange('');
                            }}
                            className="w-full text-left p-2 hover:bg-slate-50 dark:hover:bg-neutral-800 rounded transition-colors group flex items-start gap-2 cursor-pointer"
                          >
                            <div className="flex-1">
                              <span className="text-[10px] font-semibold text-red-600 dark:text-red-500 uppercase block">
                                {article.category.name}
                              </span>
                              <span className="text-xs font-semibold text-slate-800 dark:text-neutral-200 group-hover:text-red-600 dark:group-hover:text-red-400 line-clamp-1">
                                {article.title}
                              </span>
                            </div>
                            <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-neutral-500 group-hover:text-red-600 dark:group-hover:text-red-400 shrink-0 mt-1" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </form>

              {/* Mobile Search Trigger Icon Button */}
              <button
                type="button"
                onClick={() => setMobileSearchOpen(true)}
                className="sm:hidden p-2 rounded-md text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer"
                aria-label="Open search"
                title="Search articles"
              >
                <Search className="w-5 h-5" />
              </button>

              {/* Mobile Theme Toggle Button */}
              <button
                type="button"
                onClick={onToggleTheme}
                className="sm:hidden p-2 rounded-md text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer"
                title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                aria-label="Toggle theme"
              >
                {isDark ? <Sun className="w-5 h-5 text-red-500" /> : <Moon className="w-5 h-5" />}
              </button>

              <button
                onClick={onOpenSubscribe}
                className="hidden sm:inline-flex items-center justify-center bg-red-600 hover:bg-red-700 active:bg-red-800 dark:bg-red-600 dark:hover:bg-red-700 text-white font-semibold text-xs sm:text-sm px-4 sm:px-5 py-2 rounded-md transition-colors shadow-sm cursor-pointer"
              >
                Subscribe
              </button>

              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="lg:hidden p-1.5 rounded-md text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-900 cursor-pointer"
                aria-label="Open mobile menu"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Full Mobile Search Overlay */}
          {mobileSearchOpen && (
            <div className="sm:hidden absolute inset-0 z-50 bg-white dark:bg-black px-4 h-full flex items-center gap-2 border-b border-slate-200 dark:border-neutral-800 shadow-md">
              <form onSubmit={handleSearchSubmit} className="flex-1 relative flex items-center">
                <Search className="w-4 h-4 text-slate-400 dark:text-neutral-500 absolute left-3 pointer-events-none" />
                <input
                  ref={mobileInputRef}
                  type="text"
                  placeholder="Search articles..."
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-red-500 dark:focus:ring-red-600"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    className="absolute right-2 text-slate-400 hover:text-slate-600 dark:hover:text-neutral-200 p-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </form>
              <button
                type="button"
                onClick={() => {
                  setMobileSearchOpen(false);
                  onSearchChange('');
                }}
                className="px-2 py-1 text-xs font-semibold text-slate-600 dark:text-neutral-300 hover:text-red-600 dark:hover:text-red-400 cursor-pointer shrink-0"
              >
                Cancel
              </button>

              {searchQuery.trim() && (
                <div className="absolute top-full left-0 right-0 bg-white dark:bg-neutral-900 border-b border-slate-200 dark:border-neutral-800 shadow-2xl p-2 max-h-[70vh] overflow-y-auto z-50">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-neutral-500 px-2 py-1 flex items-center justify-between">
                    <span>Matching Articles ({searchResults.length})</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        handleSearchSubmit(e);
                        setMobileSearchOpen(false);
                      }}
                      className="text-red-600 dark:text-red-400 hover:underline normal-case text-[11px]"
                    >
                      View all results →
                    </button>
                  </div>
                  {searchResults.length === 0 ? (
                    <div className="p-3 text-xs text-slate-500 dark:text-neutral-400 text-center">
                      No articles found for "{searchQuery}"
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-neutral-800">
                      {searchResults.slice(0, 5).map((article) => (
                        <button
                          key={article.id}
                          type="button"
                          onClick={() => {
                            onNavigate(`/blog/${article.slug}`);
                            onSearchChange('');
                            setMobileSearchOpen(false);
                          }}
                          className="w-full text-left p-2.5 hover:bg-slate-50 dark:hover:bg-neutral-800 rounded transition-colors flex items-start gap-2 cursor-pointer"
                        >
                          <div className="flex-1">
                            <span className="text-[10px] font-semibold text-red-600 dark:text-red-500 uppercase block">
                              {article.category.name}
                            </span>
                            <span className="text-xs font-semibold text-slate-800 dark:text-neutral-200 line-clamp-1">
                              {article.title}
                            </span>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-neutral-500 shrink-0 mt-1" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {mobileMenuOpen && (
            <div className="lg:hidden mt-3 pt-3 border-t border-slate-100 dark:border-neutral-800 pb-3 space-y-1 max-h-[70vh] overflow-y-auto px-1">
              <button
                onClick={() => {
                  onNavigate('/');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2 rounded-md text-sm font-semibold transition-colors flex items-center justify-between cursor-pointer ${
                  isHomeActive
                    ? 'bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400'
                    : 'text-slate-700 dark:text-neutral-300 hover:bg-slate-50 dark:hover:bg-neutral-900'
                }`}
              >
                <span>Home</span>
                {isHomeActive && <span className="w-1.5 h-1.5 bg-red-600 dark:bg-red-500 rounded-full" />}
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
                        ? 'bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400'
                        : 'text-slate-700 dark:text-neutral-300 hover:bg-slate-50 dark:hover:bg-neutral-900'
                    }`}
                  >
                    <span>{cat.name}</span>
                    {isActive && <span className="w-1.5 h-1.5 bg-red-600 dark:bg-red-500 rounded-full" />}
                  </button>
                );
              })}

              <button
                onClick={() => {
                  onNavigate('/about');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2 rounded-md text-sm font-semibold transition-colors flex items-center justify-between cursor-pointer ${
                  isAboutActive
                    ? 'bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400'
                    : 'text-slate-700 dark:text-neutral-300 hover:bg-slate-50 dark:hover:bg-neutral-900'
                }`}
              >
                <span>About</span>
                {isAboutActive && <span className="w-1.5 h-1.5 bg-red-600 dark:bg-red-500 rounded-full" />}
              </button>

              <button
                onClick={onToggleTheme}
                className="w-full text-left px-3 py-2 rounded-md text-sm font-semibold transition-colors flex items-center justify-between text-slate-700 dark:text-neutral-300 hover:bg-slate-50 dark:hover:bg-neutral-900 cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  {isDark ? <Sun className="w-4 h-4 text-red-500" /> : <Moon className="w-4 h-4 text-slate-500" />}
                  <span>Theme</span>
                </span>
                <span className="text-xs text-red-600 dark:text-red-400 font-medium">
                  {isDark ? 'Light Mode' : 'Dark Mode'}
                </span>
              </button>

              <div className="pt-2 px-1">
                <button
                  onClick={() => {
                    onOpenSubscribe();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full bg-red-600 hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-700 text-white font-semibold text-sm py-2 rounded-md transition-colors text-center cursor-pointer"
                >
                  Subscribe to Newsletter
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. Mobile Quick Category Bar (Horizontal swipe for instant mobile filtering) */}
      <div className="lg:hidden w-full border-t border-slate-100 dark:border-neutral-900/80 bg-white/95 dark:bg-black/95 px-3 py-2 overflow-x-auto no-scrollbar shadow-2xs">
        <div className="flex items-center gap-1.5 whitespace-nowrap min-w-max">
          <button
            onClick={() => onNavigate('/')}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors shrink-0 ${
              isHomeActive
                ? 'bg-red-600 text-white shadow-2xs'
                : 'bg-slate-100 dark:bg-neutral-900 text-slate-700 dark:text-neutral-300 hover:bg-slate-200 dark:hover:bg-neutral-800'
            }`}
          >
            All Stories
          </button>
          {categories.map((cat) => {
            const isActive = activeCategorySlug === cat.slug;
            return (
              <button
                key={cat.id}
                onClick={() => onNavigate(`/category/${cat.slug}`)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors shrink-0 ${
                  isActive
                    ? 'bg-red-600 text-white shadow-2xs'
                    : 'bg-slate-100 dark:bg-neutral-900 text-slate-700 dark:text-neutral-300 hover:bg-slate-200 dark:hover:bg-neutral-800'
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};
