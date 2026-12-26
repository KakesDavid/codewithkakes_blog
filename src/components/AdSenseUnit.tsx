import React, { useEffect, useRef } from 'react';

/**
 * Google AdSense display unit (policy-compliant).
 * - Renders only when VITE_ADSENSE_CLIENT (ca-pub-...) and VITE_ADSENSE_SLOT are set.
 * - Clearly labelled "Advertisement"; never styled as a button, menu or download link.
 * - Never place it right next to buttons or navigation, and never ask people to click ads.
 */
const CLIENT = (import.meta.env.VITE_ADSENSE_CLIENT || '').trim();
const DEFAULT_SLOT = (import.meta.env.VITE_ADSENSE_SLOT || '').trim();

export const isAdSenseConfigured = (): boolean => /^ca-pub-\d{10,20}$/.test(CLIENT) && DEFAULT_SLOT.length > 0;

interface Props {
  slot?: string;
  className?: string;
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export const AdSenseUnit: React.FC<Props> = ({ slot, className = '' }) => {
  const insRef = useRef<HTMLModElement | null>(null);
  const adSlot = (slot || DEFAULT_SLOT).trim();

  useEffect(() => {
    if (!isAdSenseConfigured() || !insRef.current) return;
    if (insRef.current.getAttribute('data-adsbygoogle-status')) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // ad blocker or script not loaded yet
    }
  }, [adSlot]);

  if (!isAdSenseConfigured()) return null;

  return (
    <div className={`w-full max-w-4xl mx-auto my-6 sm:my-8 ${className}`}>
      <div className="text-[10px] uppercase tracking-[0.15em] text-slate-400 dark:text-neutral-500 text-center mb-1">
        Advertisement
      </div>
      <ins
        ref={insRef}
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={CLIENT}
        data-ad-slot={adSlot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
};
