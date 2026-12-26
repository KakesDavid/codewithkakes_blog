import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { api } from '../services/api';
import { ServedAdPayload } from '../types/ads';
import { SponsoredAdCard, AdDisclosure } from './ads/SponsoredAdCard';

const DISMISS_KEY = 'cwk_anchor_closed';

/** Slim ad bar pinned to the bottom of the screen after the reader scrolls a little. */
export const StickyAnchorAd: React.FC<{ categorySlug?: string }> = ({ categorySlug }) => {
  const [ad, setAd] = useState<ServedAdPayload | null>(null);
  const [visible, setVisible] = useState(false);
  const [closed, setClosed] = useState(() => {
    try {
      return Boolean(sessionStorage.getItem(DISMISS_KEY));
    } catch {
      return false;
    }
  });
  const counted = useRef(false);

  useEffect(() => {
    if (closed) return;
    let alive = true;
    api
      .getServedAds('sticky_anchor', categorySlug)
      .then((ads) => alive && setAd(ads.length ? ads[Math.floor(Math.random() * ads.length)] : null))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [categorySlug, closed]);

  useEffect(() => {
    if (!ad || closed) return;
    const onScroll = () => setVisible(window.scrollY > Math.min(600, window.innerHeight * 0.6));
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [ad, closed]);

  useEffect(() => {
    if (!visible || !ad || counted.current) return;
    counted.current = true;
    api.recordAdImpression({
      campaign_id: ad.campaign_id,
      placement_id: ad.placement_id,
      page_path: window.location.pathname,
      device_type: window.innerWidth < 640 ? 'mobile' : window.innerWidth < 1024 ? 'tablet' : 'desktop',
    });
  }, [visible, ad]);

  if (!ad || closed) return null;

  const close = () => {
    setClosed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
  };

  return (
    <aside
      aria-label="Advertisement"
      className={`fixed inset-x-0 bottom-0 z-40 transition-transform duration-300 ${visible ? 'translate-y-0' : 'translate-y-full pointer-events-none'}`}
    >
      <div className="mx-auto max-w-3xl px-2 sm:px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <div className="relative rounded-t-xl sm:rounded-xl border border-slate-200 dark:border-neutral-800 bg-white/95 dark:bg-neutral-950/95 backdrop-blur shadow-[0_-8px_30px_rgba(0,0,0,0.12)] px-3 pt-2 pb-3 sm:px-4">
          <div className="flex items-center gap-2 mb-2 pr-9">
            <AdDisclosure ad={ad} className="flex-1" />
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close ad"
            className="absolute top-1 right-1 inline-flex items-center justify-center w-9 h-9 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <X className="w-4 h-4" />
          </button>
          <SponsoredAdCard ad={{ ...ad, headline: ad.headline || ad.advertiser_name }} layout="compact" />
        </div>
      </div>
    </aside>
  );
};
