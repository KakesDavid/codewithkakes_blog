import React, { useEffect, useState, useRef } from 'react';
import { api } from '../services/api';
import { ServedAdPayload, PlacementId } from '../types/ads';
import { ExternalLink } from 'lucide-react';
import { handleAdImageError } from '../utils/adImages';
import { AdSenseUnit, isAdSenseConfigured } from './AdSenseUnit';

export type AdSlotType =
  | 'top-banner'
  | 'in-content'
  | 'sidebar'
  | 'rectangle'
  | 'homepage_top_banner'
  | 'homepage_content_banner'
  | 'article_top_banner'
  | 'article_sidebar'
  | 'article_in_content'
  | 'article_end_content'
  | 'category_top_banner';

interface AdSlotProps {
  type: AdSlotType;
  placementId?: PlacementId;
  categorySlug?: string;
  className?: string;
  fallbackToPlaceholder?: boolean;
}

export const AdSlot: React.FC<AdSlotProps> = ({
  type,
  placementId: explicitPlacement,
  categorySlug,
  className = '',
  fallbackToPlaceholder = false,
}) => {
  const [ad, setAd] = useState<ServedAdPayload | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [recordedImpression, setRecordedImpression] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Map legacy type to registered PlacementId
  const resolvedPlacement: PlacementId = explicitPlacement || (() => {
    switch (type) {
      case 'top-banner':
        return 'homepage_top_banner';
      case 'in-content':
        return 'article_in_content';
      case 'sidebar':
      case 'rectangle':
        return 'article_sidebar';
      default:
        return (type as PlacementId) || 'homepage_top_banner';
    }
  })();

  useEffect(() => {
    let isMounted = true;
    const fetchAds = async () => {
      try {
        const ads = typeof api?.getServedAds === 'function'
          ? await api.getServedAds(resolvedPlacement, categorySlug)
          : [];
        if (!isMounted) return;
        if (ads && ads.length > 0) {
          // Select first eligible active campaign (or rotate if multiple)
          setAd(ads[0]);
        } else {
          setAd(null);
        }
      } catch {
        if (!isMounted) return;
        setAd(null);
      } finally {
        if (isMounted) setLoaded(true);
      }
    };

    fetchAds();

    return () => {
      isMounted = false;
    };
  }, [resolvedPlacement, categorySlug]);

  // Requirement 12: IntersectionObserver visibility-based real impression tracking
  useEffect(() => {
    if (!ad || recordedImpression || !containerRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          // Record real impression once 50% is visible
          if (typeof api?.recordAdImpression === 'function') {
            api.recordAdImpression({
              campaign_id: ad.campaign_id,
              placement_id: ad.placement_id,
              page_path: typeof window !== 'undefined' ? window.location.pathname : '/',
              device_type:
                typeof window !== 'undefined' && window.innerWidth < 640
                  ? 'mobile'
                  : typeof window !== 'undefined' && window.innerWidth < 1024
                  ? 'tablet'
                  : 'desktop',
            });
          }
          setRecordedImpression(true);
          observer.disconnect();
        }
      },
      { threshold: 0.5 }
    );

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [ad, recordedImpression]);

  // Rule 6: Do not render empty advertising space on public pages when no campaign is eligible
  // When no direct sponsor is booked for this spot, show a Google AdSense unit (if configured).
  if (loaded && !ad && isAdSenseConfigured()) {
    return <AdSenseUnit className={className} />;
  }

  if (loaded && !ad && !fallbackToPlaceholder) {
    return null;
  }

  // Fallback Placeholder if requested
  if (!ad) {
    const isSidebar = resolvedPlacement === 'article_sidebar';
    const containerClass = isSidebar
      ? 'h-[220px] sm:h-[250px] w-full max-w-[300px]'
      : 'h-[70px] sm:h-[90px] max-w-[970px] w-full';

    return (
      <div className={`flex justify-center items-center w-full max-w-full my-4 sm:my-6 select-none overflow-hidden ${className}`}>
        <div
          className={`${containerClass} max-w-full bg-[#F4F5F7] dark:bg-neutral-950 border border-slate-200/80 dark:border-neutral-900 rounded-lg flex flex-col items-center justify-center p-2 text-center transition-colors`}
        >
          <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400 dark:text-neutral-500 tracking-[0.15em] uppercase">
            ADVERTISEMENT
          </span>
          <span className="text-[10px] sm:text-xs text-slate-400 dark:text-neutral-500 font-mono mt-0.5">
            {isSidebar ? '300 x 250' : '728 x 90'}
          </span>
        </div>
      </div>
    );
  }

  const isSidebar = ad.placement_id === 'article_sidebar';

  return (
    <div
      ref={containerRef}
      className={`flex flex-col items-center justify-center w-full max-w-full my-4 sm:my-6 select-none animate-fade-in ${className}`}
    >
      {/* Sponsored attribution badge */}
      <div className="flex items-center justify-between w-full max-w-4xl px-1 pb-1 text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-neutral-500">
        <span>{ad.sponsored_label || 'SPONSORED'} · {ad.advertiser_name}</span>
        <span className="text-[9px] lowercase font-normal opacity-75">direct partner</span>
      </div>

      <a
        href={ad.click_url}
        target="_blank"
        rel="sponsored noopener noreferrer"
        className={`group block relative overflow-hidden rounded-xl border border-slate-200/90 dark:border-neutral-800 bg-white dark:bg-black shadow-xs hover:border-blue-500 dark:hover:border-red-500 transition-all ${
          isSidebar ? 'w-full max-w-[300px]' : 'w-full max-w-4xl'
        }`}
      >
        <div className="relative overflow-hidden bg-slate-100 dark:bg-neutral-950">
          <picture>
            {ad.mobile_image_url && (
              <source media="(max-width: 639px)" srcSet={ad.mobile_image_url} />
            )}
            <img
              src={ad.image_url}
              alt={ad.alt_text || ad.headline || 'Advertisement'}
              loading="lazy"
              onError={(e) => handleAdImageError(e, ad.image_url)}
              className={`w-full object-cover transition-transform duration-300 group-hover:scale-[1.01] ${
                isSidebar ? 'aspect-[300/250] max-h-[250px]' : 'aspect-[728/90] sm:aspect-[970/90] max-h-[140px]'
              }`}
            />
          </picture>

          {/* Optional Overlay Banner Details if Headline present */}
          {(ad.headline || ad.description) && (
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-3 sm:p-4 flex flex-col justify-end text-white">
              {ad.headline && (
                <h4 className="text-xs sm:text-sm font-bold line-clamp-1 drop-shadow-sm">
                  {ad.headline}
                </h4>
              )}
              {ad.description && (
                <p className="text-[10px] sm:text-xs text-white/90 line-clamp-1 mt-0.5 hidden sm:block">
                  {ad.description}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Action strip */}
        <div className="px-3 py-1.5 bg-slate-50 dark:bg-neutral-950 border-t border-slate-100 dark:border-neutral-900 flex items-center justify-between text-[11px]">
          <span className="font-semibold text-slate-800 dark:text-neutral-200 truncate">
            {ad.headline || ad.advertiser_name}
          </span>
          <span className="inline-flex items-center gap-1 font-bold text-blue-600 dark:text-red-500 group-hover:underline shrink-0 ml-2">
            <span>{ad.cta_label || 'Learn More'}</span>
            <ExternalLink className="w-3 h-3" />
          </span>
        </div>
      </a>
    </div>
  );
};
