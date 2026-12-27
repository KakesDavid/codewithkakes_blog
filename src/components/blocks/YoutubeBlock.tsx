import React from 'react';
import { Youtube, ExternalLink } from 'lucide-react';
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

  // Caption/Title written ABOVE the video
  const videoTitle =
    block.caption && block.caption.trim() ? block.caption.trim() : 'Video Walkthrough & Tutorial';

  return (
    <figure className="my-6 sm:my-8 w-full max-w-full">
      {/* Text / Header written ABOVE the YouTube video */}
      <div className="mb-2.5 sm:mb-3 flex items-start sm:items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-600 text-white text-[11px] sm:text-xs font-bold tracking-wide uppercase shadow-2xs shrink-0">
            <Youtube className="w-3.5 h-3.5 fill-current text-white" />
            <span>Watch Video</span>
          </div>
          <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-neutral-100 truncate">
            {videoTitle}
          </h4>
        </div>

        <a
          href={`https://www.youtube.com/watch?v=${videoId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[11px] sm:text-xs font-medium text-slate-500 hover:text-red-600 dark:text-neutral-400 dark:hover:text-red-400 transition-colors inline-flex items-center gap-1 shrink-0"
          title="Open in YouTube"
        >
          <span>Watch on YouTube</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      {/* 16:9 Responsive Video Container */}
      <div
        className="relative w-full aspect-[16/9] overflow-hidden rounded-xl bg-black border border-slate-200/80 dark:border-neutral-800 shadow-sm"
        style={{ width: '100%', aspectRatio: '16 / 9' }}
      >
        <iframe
          src={embedUrl}
          title={videoTitle}
          className="absolute inset-0 w-full h-full border-0 rounded-xl"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0, display: 'block' }}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
        />
      </div>
    </figure>
  );
};
