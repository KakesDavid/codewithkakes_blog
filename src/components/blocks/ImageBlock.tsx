import React, { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { ImageBlockData } from '../../types/blog';

interface ImageBlockProps {
  block: ImageBlockData;
}

export const ImageBlock: React.FC<ImageBlockProps> = ({ block }) => {
  const [hasError, setHasError] = useState(false);

  if (!block.url) {
    return null;
  }

  return (
    <figure className="my-6 sm:my-8 w-full">
      <div className="relative w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-neutral-900 border border-slate-200/80 dark:border-neutral-800 shadow-2xs">
        {!hasError ? (
          <img
            src={block.url}
            alt={block.alt || 'Article visual asset'}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setHasError(true)}
            className="w-full h-auto max-h-[580px] object-cover sm:object-contain rounded-xl mx-auto transition-opacity duration-300"
          />
        ) : (
          <div className="aspect-[16/9] w-full flex flex-col items-center justify-center p-6 text-center text-slate-400 dark:text-neutral-500">
            <ImageIcon className="w-8 h-8 mb-2 opacity-50 stroke-[1.5]" />
            <p className="text-xs font-medium">{block.alt || 'Image could not be loaded'}</p>
          </div>
        )}
      </div>

      {block.caption && block.caption.trim() && (
        <figcaption className="mt-2.5 text-center text-xs text-slate-500 dark:text-neutral-400 italic px-2">
          {block.caption}
        </figcaption>
      )}
    </figure>
  );
};
