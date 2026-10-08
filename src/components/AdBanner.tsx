import React from 'react';

interface AdBannerProps {
  format: '728x90' | '970x90' | '300x250';
  className?: string;
}

export const AdBanner: React.FC<AdBannerProps> = ({ format, className = '' }) => {
  const getDimensions = () => {
    switch (format) {
      case '728x90':
        return {
          sizeText: '728 x 90',
          containerClass: 'h-[90px] max-w-[728px] w-full',
        };
      case '970x90':
        return {
          sizeText: '970 x 90',
          containerClass: 'h-[90px] max-w-[970px] w-full',
        };
      case '300x250':
        return {
          sizeText: '300 x 250',
          containerClass: 'h-[250px] w-full max-w-[300px]',
        };
    }
  };

  const { sizeText, containerClass } = getDimensions();

  return (
    <div className={`flex justify-center items-center w-full my-6 select-none ${className}`}>
      <div
        className={`${containerClass} bg-[#F4F5F7] dark:bg-neutral-950 border border-slate-200/80 dark:border-neutral-900 rounded flex flex-col items-center justify-center p-2 text-center transition-colors`}
      >
        <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400 dark:text-neutral-500 tracking-[0.15em] uppercase">
          ADVERTISEMENT
        </span>
        <span className="text-[11px] sm:text-xs text-slate-400 dark:text-neutral-500 font-mono mt-0.5">
          {sizeText}
        </span>
      </div>
    </div>
  );
};
