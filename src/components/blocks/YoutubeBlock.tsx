import React from 'react';
import { Youtube } from 'lucide-react';
import { YoutubeBlockData } from '../../types/blog';
import { extractYoutubeId } from '../../utils/contentBlocks';

interface YoutubeBlockProps {
  block: YoutubeBlockData;
}

export const YoutubeBlock: React.FC<YoutubeBlockProps> = ({ block }) => {
  const videoId = block.videoId || extractYoutubeId(block.url);

  if (!videoId) {
    return (
      <div className="my-6 p-4 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20 text-center text-xs text-rose-600 dark:text-rose-400">
        Invalid or missing YouTube Video URL.
      </div>
    );
  }

  // Use YouTube standard privacy-enhanced embed URL
  const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`;

  return (
    <figure className="my-6 sm:my-8 w-full">
      <div className="relative w-full aspect-[16/9] overflow-hidden rounded-xl bg-slate-950 border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <iframe
          src={embedUrl}
          title={block.caption || 'YouTube Video Player'}
          className="absolute inset-0 w-full h-full border-0 rounded-xl"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
        />
      </div>

      {block.caption && block.caption.trim() ? (
        <figcaption className="mt-2.5 text-center text-xs text-slate-500 dark:text-slate-400 italic px-2">
          {block.caption}
        </figcaption>
      ) : (
        <figcaption className="mt-1.5 flex items-center justify-center gap-1 text-[11px] text-slate-400 dark:text-slate-500">
          <Youtube className="w-3.5 h-3.5 text-red-600" />
          <span>YouTube Video Walkthrough</span>
        </figcaption>
      )}
    </figure>
  );
};
