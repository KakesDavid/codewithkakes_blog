import React, { useEffect, useState, useRef } from 'react';
import { api } from '../services/api';
import { ServedAdPayload, PlacementId } from '../types/ads';
import { SponsoredAdCard, AdDisclosure } from './ads/SponsoredAdCard';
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
  const containerRef = useRef<HTMLElement | null>(null);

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
          setAd(ads[Math.floor(Math.random() * ads.length)]);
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
    <aside
      ref={containerRef as any}
      aria-label="Advertisement"
      className={`w-full max-w-full my-6 sm:my-8 ${isSidebar ? 'max-w-[336px] mx-auto' : 'max-w-3xl mx-auto'} ${className}`}
    >
      <AdDisclosure ad={ad} className="mb-2 px-0.5" />
      <SponsoredAdCard ad={ad} layout={isSidebar ? 'rectangle' : 'leaderboard'} />
    </aside>
  );
};
