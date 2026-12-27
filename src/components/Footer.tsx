import { SocialIcons } from './common/SocialIcons';
import { AUTHOR_PROFILE } from '../config/author';
import React from 'react';
import { Category } from '../types/blog';

interface FooterProps {
  categories: Category[];
  onNavigate: (path: string) => void;
  onOpenSubscribe: () => void;
  onOpenCookieSettings: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  categories,
  onNavigate,
  onOpenSubscribe,
  onOpenCookieSettings,
}) => {
  return (
    <footer className="w-full max-w-full overflow-hidden bg-[#FBFBFC] dark:bg-black border-t border-slate-200/80 dark:border-neutral-900 mt-0 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          {/* Brand Info */}
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center cursor-pointer" onClick={() => onNavigate('/')}>
              <span className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                Code
              </span>
              <span className="text-xl font-extrabold tracking-tight text-red-600 dark:text-red-600">
                WithKakes
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-neutral-400 max-w-sm leading-relaxed">
              Practical guides on AI, web development, cloud, cybersecurity and developer tools — written to be useful the day you read them.
            </p>
            <p className="text-xs text-slate-500 dark:text-neutral-400 max-w-sm leading-relaxed">
              Written by{' '}
              <button onClick={() => onNavigate('/about')} className="font-semibold text-slate-800 dark:text-neutral-200 hover:text-red-600 dark:hover:text-red-400 cursor-pointer">
                {AUTHOR_PROFILE.name}
              </button>
              , {AUTHOR_PROFILE.jobTitle.toLowerCase()}.
            </p>
            <SocialIcons size="md" className="pt-1" />
          </div>

          {/* Data-Driven Categories */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-3">
              Categories
            </h4>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-neutral-400">
              {categories.slice(0, 5).map((cat) => (
                <li key={cat.id}>
                  <button
                    onClick={() => onNavigate(`/category/${cat.slug}`)}
                    className="hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer text-left"
                  >
                    {cat.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Connect & Newsletter */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-3">
              Newsletter
            </h4>
            <p className="text-xs text-slate-500 dark:text-neutral-400 mb-3 leading-relaxed">
              New guides and tools, straight to your inbox. No spam.
            </p>
            <button
              onClick={onOpenSubscribe}
              className="text-xs font-semibold px-3.5 py-2 bg-red-600 hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-700 text-white rounded-md transition-colors cursor-pointer"
            >
              Subscribe Now
            </button>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-slate-200/60 dark:border-neutral-900 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-neutral-400">
          <div>
            © {new Date().getFullYear()} CodeWithKakes. All rights reserved.
          </div>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-5 gap-y-2">
            <button onClick={() => onNavigate('/')} className="hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer">Home</button>
            <button onClick={() => onNavigate('/about')} className="hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer">About</button>
            <a href={`mailto:${AUTHOR_PROFILE.email}`} className="hover:text-red-600 dark:hover:text-red-400 transition-colors">Contact</a>
            <button onClick={onOpenCookieSettings} className="hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer">Cookie Settings</button>
            <a href="/sitemap.xml" target="_blank" className="hover:text-red-600 dark:hover:text-red-400 transition-colors">Sitemap</a>
          </div>
        </div>
      </div>
    </footer>
  );
};
