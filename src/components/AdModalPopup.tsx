import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { ServedAdPayload } from '../types/ads';
import { X, ExternalLink, ShieldCheck } from 'lucide-react';
import { handleAdImageError } from '../utils/adImages';

export const AdModalPopup: React.FC = () => {
  const [ad, setAd] = useState<ServedAdPayload | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [recordedImpression, setRecordedImpression] = useState(false);

  useEffect(() => {
    let isMounted = true;
    if (typeof api?.getServedAds === 'function') {
      api
        .getServedAds('global_popup')
        .then((ads) => {
          if (!isMounted) return;
          const popupAd = ads.find(
            (a) => (a.ad_format === 'popup' || a.placement_id === 'global_popup') && (a.popup_config || a.image_url)
          );
          if (popupAd) {
            // Provide default popup_config if not present
            if (!popupAd.popup_config) {
              popupAd.popup_config = {
                delay_seconds: 5,
                frequency_cap_hours: 24,
                allow_mobile: true,
              };
            }
            setAd(popupAd);
          }
        })
        .catch(() => {
          if (!isMounted) return;
          setAd(null);
        });
    }

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!ad || !ad.popup_config) return;

    const config = ad.popup_config;

    // Check frequency cap in localStorage
    const storageKey = `cwk_popup_dismissed_${ad.campaign_id}`;
    const dismissedUntil = localStorage.getItem(storageKey);
    if (dismissedUntil && Date.now() < parseInt(dismissedUntil, 10)) {
      return; // Under frequency cap suppression
    }

    // Check mobile restriction
    if (!config.allow_mobile && window.innerWidth < 640) {
      return;
    }

    let delayTimer: any;
    const triggerPopup = () => {
      setIsOpen(true);
      if (!recordedImpression) {
        if (typeof api?.recordAdImpression === 'function') {
          api.recordAdImpression({
            campaign_id: ad.campaign_id,
            placement_id: ad.placement_id,
            page_path: window.location.pathname,
          });
        }
        setRecordedImpression(true);
      }
    };

    if (config.scroll_threshold && config.scroll_threshold > 0) {
      const handleScroll = () => {
        const scrollPercent =
          (window.scrollY / (document.documentElement.scrollHeight - window.innerHeight)) * 100;
        if (scrollPercent >= config.scroll_threshold!) {
          triggerPopup();
          window.removeEventListener('scroll', handleScroll);
        }
      };
      window.addEventListener('scroll', handleScroll, { passive: true });
      return () => window.removeEventListener('scroll', handleScroll);
    } else {
      delayTimer = setTimeout(triggerPopup, (config.delay_seconds || 5) * 1000);
      return () => clearTimeout(delayTimer);
    }
  }, [ad, recordedImpression]);

  if (!isOpen || !ad) return null;

  const handleDismiss = () => {
    setIsOpen(false);
    if (ad.popup_config?.frequency_cap_hours) {
      const suppressionMs = ad.popup_config.frequency_cap_hours * 60 * 60 * 1000;
      localStorage.setItem(`cwk_popup_dismissed_${ad.campaign_id}`, (Date.now() + suppressionMs).toString());
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ad.headline || 'Sponsored Announcement'}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in"
    >
      <div className="relative w-full max-w-lg rounded-2xl overflow-hidden bg-white dark:bg-black border border-slate-200 dark:border-neutral-800 shadow-2xl animate-scale-up">
        {/* Close Button */}
        <button
          onClick={handleDismiss}
          aria-label="Close advertisement"
          className="absolute top-3 right-3 z-20 p-1.5 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-xs transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Ad Creative Image (Clickable with Direct Partner Redirection) */}
        <a
          href={ad.click_url}
          target="_blank"
          rel="sponsored noopener noreferrer"
          onClick={handleDismiss}
          className="relative block aspect-[16/9] w-full bg-slate-100 dark:bg-neutral-900 overflow-hidden group cursor-pointer"
          title={`Visit ${ad.advertiser_name} website`}
        >
          <img
            src={ad.image_url}
            alt={ad.alt_text || ad.headline || 'Sponsored announcement'}
            onError={(e) => handleAdImageError(e, ad.image_url)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors" />
          <div className="absolute top-3 left-3 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-black/75 text-white backdrop-blur-xs flex items-center gap-1 pointer-events-none">
            <ShieldCheck className="w-3 h-3 text-blue-400 dark:text-red-400" />
            <span>{ad.sponsored_label || 'SPONSORED'}</span>
          </div>
          <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-black/75 hover:bg-black/90 text-white backdrop-blur-xs flex items-center gap-1.5 shadow-sm">
            <span>Visit website</span>
            <ExternalLink className="w-3 h-3" />
          </div>
        </a>

        {/* Content Body */}
        <div className="p-5 sm:p-6 space-y-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-red-500">
              {ad.advertiser_name}
            </span>
            <a
              href={ad.click_url}
              target="_blank"
              rel="sponsored noopener noreferrer"
              onClick={handleDismiss}
              className="block group"
            >
              <h3 className="text-base sm:text-xl font-extrabold text-slate-900 dark:text-white mt-1 group-hover:text-blue-600 dark:group-hover:text-red-500 transition-colors">
                {ad.headline || 'Special Partner Announcement'}
              </h3>
            </a>
            {ad.description && (
              <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-300 mt-2 leading-relaxed">
                {ad.description}
              </p>
            )}
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              onClick={handleDismiss}
              className="px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-700 dark:hover:text-neutral-300 cursor-pointer"
            >
              Not now
            </button>
            <a
              href={ad.click_url}
              target="_blank"
              rel="sponsored noopener noreferrer"
              onClick={handleDismiss}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 dark:bg-red-600 dark:hover:bg-red-700 text-white text-xs sm:text-sm font-bold shadow-md transition-colors cursor-pointer"
            >
              <span>{ad.cta_label || 'Visit Website'}</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
