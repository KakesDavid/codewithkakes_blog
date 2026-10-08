import React from 'react';
import { Cookie, ShieldCheck, Check } from 'lucide-react';
import { ConsentLevel } from '../../utils/cookieConsent';

interface CookieConsentBannerProps {
  onAcceptAll: () => void;
  onAcceptRecommended: () => void;
}

export const CookieConsentBanner: React.FC<CookieConsentBannerProps> = ({
  onAcceptAll,
  onAcceptRecommended,
}) => {
  return (
    <aside
      aria-label="Cookie Consent"
      role="region"
      className="fixed bottom-0 inset-x-0 sm:bottom-5 sm:right-5 sm:left-auto sm:max-w-md z-50 p-4 sm:p-5 bg-white/95 dark:bg-black/95 backdrop-blur-md border border-slate-200 dark:border-neutral-800 rounded-t-2xl sm:rounded-2xl shadow-xl animate-fade-in text-slate-900 dark:text-white"
    >
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-red-950/60 text-blue-600 dark:text-red-500 flex items-center justify-center shrink-0 mt-0.5">
          <Cookie className="w-4 h-4" />
        </div>

        <div className="space-y-1.5 flex-1 min-w-0">
          <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
            We use cookies
          </h3>
          <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
            We use essential cookies to keep the website working and optional cookies to understand how visitors use the site and improve your experience.
          </p>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="mt-4 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2">
        <button
          type="button"
          onClick={onAcceptRecommended}
          className="w-full sm:w-auto px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-neutral-800 text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-900 transition-colors focus:outline-none focus:ring-2 focus:ring-neutral-700 cursor-pointer text-center"
        >
          Accept Recommended Cookies
        </button>

        <button
          type="button"
          onClick={onAcceptAll}
          className="w-full sm:w-auto px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 dark:bg-red-600 dark:hover:bg-red-700 text-white shadow-xs transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 cursor-pointer text-center flex items-center justify-center gap-1.5"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Accept Cookies</span>
        </button>
      </div>
    </aside>
  );
};
