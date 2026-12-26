import React, { useEffect, useState, useRef } from 'react';
import { api } from '../services/api';
import { ServedAdPayload } from '../types/ads';
import { ChevronLeft, ChevronRight, ExternalLink, ShoppingBag } from 'lucide-react';
import { handleAdImageError } from '../utils/adImages';

interface SponsoredCarouselProps {
  placementId?: string;
  className?: string;
}

export const SponsoredCarousel: React.FC<SponsoredCarouselProps> = ({
  placementId = 'homepage_sponsored_carousel',
  className = '',
}) => {
  const [ad, setAd] = useState<ServedAdPayload | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [recordedImpression, setRecordedImpression] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let isMounted = true;
    if (typeof api?.getServedAds === 'function') {
      api
        .getServedAds(placementId)
        .then((ads) => {
          if (!isMounted) return;
          const carouselAd = ads.find((a) => a.ad_format === 'carousel' && a.carousel_items && a.carousel_items.length > 0);
          setAd(carouselAd || null);
        })
        .catch(() => {
          if (!isMounted) return;
          setAd(null);
        });
    }

    return () => {
      isMounted = false;
    };
  }, [placementId]);

  // Real Impression tracking when in view
  useEffect(() => {
    if (!ad || recordedImpression || !containerRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          if (typeof api?.recordAdImpression === 'function') {
            api.recordAdImpression({
              campaign_id: ad.campaign_id,
              placement_id: ad.placement_id,
              page_path: typeof window !== 'undefined' ? window.location.pathname : '/',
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

  if (!ad || !ad.carousel_items || ad.carousel_items.length === 0) {
    return null;
  }

  const items = ad.carousel_items;
  const prevSlide = () => setCurrentIndex((prev) => (prev === 0 ? items.length - 1 : prev - 1));
  const nextSlide = () => setCurrentIndex((prev) => (prev === items.length - 1 ? 0 : prev + 1));

  return (
    <div
      ref={containerRef}
      className={`my-8 p-5 sm:p-6 rounded-2xl border border-slate-200/90 dark:border-neutral-800 bg-gradient-to-br from-slate-50 via-white to-slate-50 dark:from-neutral-950 dark:via-black dark:to-neutral-950 shadow-xs ${className}`}
    >
      {/* Header bar */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-neutral-900 mb-4">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-red-950/60 text-blue-600 dark:text-red-500 flex items-center justify-center">
            <ShoppingBag className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Featured Tools & Products
              </h3>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-100 dark:bg-red-950/60 text-blue-700 dark:text-red-400">
                {ad.sponsored_label || 'SPONSORED'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-neutral-400">
              Hand-picked developer services from {ad.advertiser_name}
            </p>
          </div>
        </div>

        {items.length > 1 && (
          <div className="flex items-center gap-1.5">
            <button
              onClick={prevSlide}
              aria-label="Previous sponsored item"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-neutral-800 hover:bg-slate-100 dark:hover:bg-neutral-900 text-slate-600 dark:text-neutral-400 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-[11px] font-mono text-slate-400 px-1">
              {currentIndex + 1}/{items.length}
            </span>
            <button
              onClick={nextSlide}
              aria-label="Next sponsored item"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-neutral-800 hover:bg-slate-100 dark:hover:bg-neutral-900 text-slate-600 dark:text-neutral-400 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Visible Carousel Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {items.map((item, idx) => {
          const isFeatured = idx === currentIndex;
          return (
            <div
              key={item.id}
              className={`p-4 rounded-xl border transition-all flex flex-col justify-between ${
                isFeatured
                  ? 'border-blue-300 dark:border-red-600/80 bg-white dark:bg-neutral-900/60 shadow-xs'
                  : 'hidden md:flex border-slate-200 dark:border-neutral-900 bg-slate-50/50 dark:bg-black/50 opacity-90'
              }`}
            >
              <div className="space-y-3">
                <div className="relative aspect-[16/10] w-full rounded-lg overflow-hidden bg-slate-100 dark:bg-neutral-900">
                  <img
                    src={item.image_url}
                    alt={item.product_name}
                    onError={(e) => handleAdImageError(e, item.image_url)}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  {item.badge && (
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-black/80 text-white backdrop-blur-xs">
                      {item.badge}
                    </span>
                  )}
                </div>

                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                    {item.product_name}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-neutral-400 line-clamp-2 mt-1">
                    {item.description}
                  </p>
                </div>
              </div>

              <div className="pt-3 mt-3 border-t border-slate-100 dark:border-neutral-900 flex items-center justify-between">
                {item.price_text ? (
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {item.price_text}
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400">Official Partner</span>
                )}

                <a
                  href={item.click_url}
                  target="_blank"
                  rel="sponsored noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-red-600 dark:hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>{item.cta_label || 'View Offer'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
