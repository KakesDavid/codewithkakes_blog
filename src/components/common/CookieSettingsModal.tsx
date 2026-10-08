import React, { useState } from 'react';
import { X, Cookie, ShieldCheck, Check, Sliders, Info } from 'lucide-react';
import { ConsentLevel, CookieConsentState } from '../../utils/cookieConsent';

interface CookieSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  consentState: CookieConsentState;
  onSaveConsent: (level: ConsentLevel) => void;
}

export const CookieSettingsModal: React.FC<CookieSettingsModalProps> = ({
  isOpen,
  onClose,
  consentState,
  onSaveConsent,
}) => {
  const [selectedLevel, setSelectedLevel] = useState<ConsentLevel>(
    consentState.consent || 'all'
  );

  if (!isOpen) return null;

  const handleSave = () => {
    onSaveConsent(selectedLevel);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cookie-settings-title"
    >
      <div className="w-full max-w-lg bg-white dark:bg-black rounded-2xl border border-slate-200 dark:border-neutral-800 shadow-2xl overflow-hidden animate-scale-up">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-neutral-850">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-red-950/60 text-blue-600 dark:text-red-500 flex items-center justify-center">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="cookie-settings-title"
                className="text-sm font-bold text-slate-900 dark:text-white"
              >
                Cookie Preferences & Privacy
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                Manage your cookie choices. You can change your preference anytime.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-neutral-200 rounded-lg hover:bg-slate-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4 text-xs">
          {/* Essential Cookies */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-950 space-y-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span className="font-bold text-slate-900 dark:text-white">
                  Essential & Functional Cookies
                </span>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                Always Active
              </span>
            </div>
            <p className="text-slate-600 dark:text-neutral-400 leading-relaxed text-[11px]">
              Required for the website to function properly, including secure navigation, theme settings, and session maintenance. These cannot be disabled.
            </p>
          </div>

          {/* Analytics & Performance Cookies */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cookie className="w-4 h-4 text-blue-600 dark:text-red-500" />
                <span className="font-bold text-slate-900 dark:text-white">
                  Analytics & Experience Cookies
                </span>
              </div>
              <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-neutral-900 p-0.5 rounded-lg">
                <button
                  type="button"
                  onClick={() => setSelectedLevel('recommended')}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                    selectedLevel === 'recommended'
                      ? 'bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Disabled
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedLevel('all')}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                    selectedLevel === 'all'
                      ? 'bg-blue-600 dark:bg-red-600 text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Enabled
                </button>
              </div>
            </div>
            <p className="text-slate-600 dark:text-neutral-400 leading-relaxed text-[11px]">
              Allows first-party non-sensitive measurement to understand article readership and performance with anonymous session identifiers. No personal information is gathered.
            </p>
          </div>

          {/* Privacy Note */}
          <div className="flex items-start gap-2 text-[11px] text-slate-500 dark:text-neutral-400 pt-1">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
            <span>
              Your consent choice is stored locally in your browser and will be remembered for future visits.
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between px-5 py-4 border-t border-slate-100 dark:border-neutral-850 bg-slate-50/50 dark:bg-neutral-950">
          <button
            type="button"
            onClick={() => {
              onSaveConsent('recommended');
              onClose();
            }}
            className="text-xs font-semibold text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            Reject Optional
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-neutral-800 text-slate-700 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 dark:bg-red-600 dark:hover:bg-red-700 text-white shadow-xs transition-colors cursor-pointer"
            >
              Save Preferences
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
