import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { api } from '../services/api';
import { ServedAdPayload } from '../types/ads';
import { SponsoredAdCard, AdDisclosure } from './ads/SponsoredAdCard';

const SESSION_KEY = 'cwk_popup_shown_this_visit';

function safeGet(store: Storage | undefined, key: string): string | null {
  try {
    return store?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
function safeSet(store: Storage | undefined, key: string, value: string) {
  try {
    store?.setItem(key, value);
  } catch {
    // private mode / storage full
  }
}

/**
 * Sponsor pop-up shown while reading.
 * Rules (reader-friendly and Google-friendly):
 *  - at most one pop-up per visit, and never again for the campaign's frequency cap
 *  - only after the reader has spent a few seconds AND scrolled ~35% of the page
 *  - closes with the X, "Not now", the Escape key or a click outside
 */
export const AdModalPopup: React.FC = () => {
  const [ad, setAd] = useState<ServedAdPayload | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (safeGet(window.sessionStorage, SESSION_KEY)) return;
    let isMounted = true;
    api
      .getServedAds('global_popup')
      .then((ads) => {
        if (!isMounted) return;
        const candidate = ads.find((a) => {
          const capUntil = Number(safeGet(window.localStorage, `cwk_popup_cap_${a.campaign_id}`) || 0);
          return Date.now() >= capUntil && (a.image_url || a.headline);
        });
        if (candidate) setAd(candidate);
      })
      .catch(() => undefined);
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!ad) return;
    const config = ad.popup_config || { delay_seconds: 8, frequency_cap_hours: 24, allow_mobile: true };
    if (config.allow_mobile === false && window.innerWidth < 640) return;

    const scrollTarget = Math.max(config.scroll_threshold || 0, 35);
    let delayPassed = false;
    let shown = false;

    const scrolledEnough = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      return max <= 0 ? true : (window.scrollY / max) * 100 >= scrollTarget;
    };

    const show = () => {
      if (shown || !delayPassed || !scrolledEnough()) return;
      if (safeGet(window.sessionStorage, SESSION_KEY)) return;
      shown = true;
      // Count it as shown immediately so route changes can't show it twice
      safeSet(window.sessionStorage, SESSION_KEY, ad.campaign_id);
      const capHours = config.frequency_cap_hours || 24;
      safeSet(window.localStorage, `cwk_popup_cap_${ad.campaign_id}`, String(Date.now() + capHours * 3600 * 1000));
      setIsOpen(true);
      api.recordAdImpression({
        campaign_id: ad.campaign_id,
        placement_id: ad.placement_id,
        page_path: window.location.pathname,
        device_type: window.innerWidth < 640 ? 'mobile' : window.innerWidth < 1024 ? 'tablet' : 'desktop',
      });
      window.removeEventListener('scroll', show);
    };

    const timer = setTimeout(() => {
      delayPassed = true;
      show();
    }, Math.max(config.delay_seconds || 8, 5) * 1000);
    window.addEventListener('scroll', show, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', show);
    };
  }, [ad]);

  useEffect(() => {
    if (!isOpen) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  if (!isOpen || !ad) return null;
  const close = () => setIsOpen(false);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4 bg-black/50 animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${ad.sponsored_label || 'Sponsored'}: ${ad.headline || ad.advertiser_name}`}
        className="relative w-full sm:max-w-md bg-white dark:bg-neutral-950 rounded-t-2xl sm:rounded-2xl shadow-2xl p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] animate-scale-up"
      >
        <div className="flex items-center gap-3 mb-3">
          <AdDisclosure ad={ad} className="flex-1" />
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            aria-label="Close ad"
            className="shrink-0 inline-flex items-center justify-center w-9 h-9 -mr-1 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-800 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <SponsoredAdCard ad={ad} layout="feature" onClick={close} />
        <button
          type="button"
          onClick={close}
          className="mt-3 w-full min-h-[44px] rounded-lg text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-900 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
        >
          Not now, keep reading
        </button>
      </div>
    </div>
  );
};
