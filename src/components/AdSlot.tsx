import React from 'react';

export type AdSlotType = 'top-banner' | 'in-content' | 'sidebar' | 'rectangle';

interface AdSlotProps {
  type: AdSlotType;
  className?: string;
}

export const AdSlot: React.FC<AdSlotProps> = ({ type, className = '' }) => {
  const getConfig = () => {
    switch (type) {
      case 'top-banner':
        return {
          dimensionText: '728 x 90',
          containerClass: 'h-[70px] sm:h-[90px] max-w-[728px] w-full',
        };
      case 'in-content':
        return {
          dimensionText: '970 x 90',
          containerClass: 'h-[70px] sm:h-[90px] max-w-[970px] w-full',
        };
      case 'sidebar':
      case 'rectangle':
        return {
          dimensionText: '300 x 250',
          containerClass: 'h-[220px] sm:h-[250px] w-full max-w-[300px]',
        };
      default:
        return {
          dimensionText: '728 x 90',
          containerClass: 'h-[70px] sm:h-[90px] max-w-[728px] w-full',
        };
    }
  };

  const { dimensionText, containerClass } = getConfig();

  return (
    <div className={`flex justify-center items-center w-full max-w-full my-4 sm:my-6 select-none overflow-hidden ${className}`}>
      <div
        className={`${containerClass} max-w-full bg-[#F4F5F7] dark:bg-neutral-950 border border-slate-200/80 dark:border-neutral-900 rounded flex flex-col items-center justify-center p-2 text-center transition-colors`}
      >
        <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400 dark:text-neutral-500 tracking-[0.15em] uppercase">
          ADVERTISEMENT
        </span>
        <span className="text-[10px] sm:text-xs text-slate-400 dark:text-neutral-500 font-mono mt-0.5">
          {dimensionText}
        </span>
      </div>
    </div>
  );
};
