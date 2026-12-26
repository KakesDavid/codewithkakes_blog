import React from 'react';
import { Info } from 'lucide-react';
import { ServedAdPayload } from '../../types/ads';
import { handleAdImageError } from '../../utils/adImages';

export type AdCardLayout = 'leaderboard' | 'rectangle' | 'compact' | 'feature';

/** Small "Sponsored · domain" line shown above every ad, like Google display ads. */
export const AdDisclosure: React.FC<{ ad: ServedAdPayload; className?: string }> = ({ ad, className = '' }) => (
  <div className={`flex items-center gap-1.5 min-w-0 text-[11px] leading-none text-slate-500 dark:text-neutral-400 ${className}`}>
    <span className="shrink-0 rounded-[3px] border border-slate-300 dark:border-neutral-700 px-1 py-[2px] text-[10px] font-semibold text-slate-600 dark:text-neutral-300">
      {ad.sponsored_label || 'Sponsored'}
    </span>
    <span className="truncate">{ad.display_domain || ad.advertiser_name}</span>
    <span
      className="ml-auto shrink-0 inline-flex text-slate-400 dark:text-neutral-500"
      title={
        ad.ad_kind === 'affiliate'
          ? 'Affiliate link: CodeWithKakes may earn a commission if you buy, at no extra cost to you.'
          : ad.ad_kind === 'own'
          ? 'A product or post from CodeWithKakes.'
          : 'Paid placement. CodeWithKakes was paid to show this ad.'
      }
    >
      <Info className="w-3.5 h-3.5" aria-hidden="true" />
      <span className="sr-only">About this ad</span>
    </span>
  </div>
);

interface Props {
  ad: ServedAdPayload;
  layout: AdCardLayout;
  onClick?: () => void;
}

/**
 * One consistent look for direct-sold, affiliate and own-product ads.
 * - Image-only creatives (no headline) are shown at their natural shape, never cropped.
 * - Creatives with text get a clean card: image, headline, description, button.
 */
export const SponsoredAdCard: React.FC<Props> = ({ ad, layout, onClick }) => {
  const hasText = Boolean(ad.headline || ad.description);
  const alt = ad.alt_text || ad.headline || `${ad.advertiser_name} advertisement`;
  const cta = ad.cta_label || 'Learn more';
  const linkProps = {
    href: ad.click_url,
    target: '_blank',
    rel: 'sponsored noopener noreferrer',
    onClick,
  } as const;

  const image = (cls: string) =>
    ad.image_url ? (
      <picture>
        {ad.mobile_image_url && <source media="(max-width: 639px)" srcSet={ad.mobile_image_url} />}
        <img
          src={ad.image_url}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={(e) => handleAdImageError(e, ad.image_url)}
          className={cls}
        />
      </picture>
    ) : null;

  const button = (
    <span className="inline-flex items-center justify-center shrink-0 min-h-[36px] px-4 rounded-full bg-red-600 text-white text-[13px] font-semibold group-hover:bg-red-700 transition-colors">
      {cta}
    </span>
  );

  // Image-only banner (advertiser supplied a finished design)
  if (!hasText) {
    return (
      <a
        {...linkProps}
        aria-label={`${alt} (${ad.sponsored_label || 'Sponsored'})`}
        className="group block overflow-hidden rounded-lg bg-slate-100 dark:bg-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-black"
      >
        {image('block w-full h-auto max-h-[320px] object-contain mx-auto transition-opacity group-hover:opacity-95')}
      </a>
    );
  }

  if (layout === 'compact') {
    return (
      <a {...linkProps} className="group flex items-center gap-3 min-w-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500">
        {ad.image_url && (
          <span className="block shrink-0 w-14 h-14 sm:w-16 sm:h-16 overflow-hidden rounded-md bg-slate-100 dark:bg-neutral-900">
            {image('w-full h-full object-cover')}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold leading-snug text-slate-900 dark:text-white line-clamp-1 group-hover:underline">
            {ad.headline || ad.advertiser_name}
          </span>
          {ad.description && (
            <span className="block mt-0.5 text-xs leading-snug text-slate-600 dark:text-neutral-400 line-clamp-1 sm:line-clamp-2">{ad.description}</span>
          )}
        </span>
        <span className="hidden sm:inline-flex">{button}</span>
      </a>
    );
  }

  const stacked = layout === 'rectangle' || layout === 'feature';

  return (
    <a
      {...linkProps}
      className={`group flex overflow-hidden rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 hover:border-slate-300 dark:hover:border-neutral-700 hover:shadow-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-black ${
        stacked ? 'flex-col' : 'flex-col sm:flex-row'
      }`}
    >
      {ad.image_url && (
        <span
          className={`block shrink-0 overflow-hidden bg-slate-100 dark:bg-neutral-900 ${
            stacked ? 'aspect-[1.91/1] w-full' : 'aspect-[1.91/1] w-full sm:aspect-auto sm:w-[38%] sm:min-h-[150px]'
          }`}
        >
          {image('w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]')}
        </span>
      )}
      <span className={`flex flex-col min-w-0 flex-1 gap-2 ${layout === 'feature' ? 'p-5 sm:p-6' : 'p-4 sm:p-5'}`}>
        <span className={`block font-bold leading-snug text-slate-900 dark:text-white ${layout === 'feature' ? 'text-xl sm:text-2xl' : 'text-base sm:text-lg'} line-clamp-2`}>
          {ad.headline || ad.advertiser_name}
        </span>
        {ad.description && (
          <span className="block text-sm leading-relaxed text-slate-600 dark:text-neutral-400 line-clamp-3">{ad.description}</span>
        )}
        <span className="mt-auto pt-1 flex items-center justify-between gap-3">
          <span className="text-xs font-medium text-slate-500 dark:text-neutral-500 truncate">{ad.advertiser_name}</span>
          {button}
        </span>
      </span>
    </a>
  );
};
