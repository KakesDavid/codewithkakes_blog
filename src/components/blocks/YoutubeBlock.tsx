import React from 'react';
import { Youtube, ExternalLink } from 'lucide-react';
import { YoutubeBlockData } from '../../types/blog';
import { extractYoutubeId } from '../../utils/contentBlocks';

interface YoutubeBlockProps {
  block: YoutubeBlockData;
}

/**
 * Responsive YouTube embed for article bodies.
 * - Regular videos fill the article width at 16:9.
 * - YouTube Shorts keep their vertical 9:16 shape and are centred, so they are not
 *   squeezed into a wide black box on phones.
 * - The title sits above the video and wraps to two lines instead of being cut off;
 *   the "Watch on YouTube" link sits under the video so the header stays on one row.
 */
export const YoutubeBlock: React.FC<YoutubeBlockProps> = ({ block }) => {
  const videoId = block.videoId || extractYoutubeId(block.url);

  if (!videoId) {
    return (
      <div className="my-6 p-4 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20 text-center text-xs text-rose-600 dark:text-rose-400">
        Invalid or missing YouTube Video URL.
      </div>
    );
  }

  const isShort = /youtube\.com\/shorts\//i.test(block.url || '');
  const caption = block.caption?.trim() || '';
  const title = caption || 'YouTube video';

  // Privacy-enhanced embed; playsinline keeps the video in the page on iPhones.
  const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&playsinline=1`;
  const watchUrl = isShort
    ? `https://www.youtube.com/shorts/${videoId}`
    : `https://www.youtube.com/watch?v=${videoId}`;

  const frameBox = isShort
    ? 'w-full max-w-[300px] mx-auto'
    : 'w-full';

  return (
    <figure className="not-prose my-7 sm:my-9 w-full max-w-full min-w-0">
      {caption && (
        <figcaption className="mb-2.5 flex items-start gap-2 min-w-0">
          <Youtube className="w-[18px] h-[18px] mt-[3px] shrink-0 text-red-600" aria-hidden="true" />
          <span className="min-w-0 text-[15px] sm:text-base font-semibold leading-snug text-slate-900 dark:text-neutral-100 line-clamp-2 break-words">
            {caption}
          </span>
        </figcaption>
      )}

      <div className={frameBox}>
        <div
          className="relative w-full overflow-hidden rounded-lg sm:rounded-xl bg-black shadow-sm"
          style={{ aspectRatio: isShort ? '9 / 16' : '16 / 9' }}
        >
          <iframe
            src={embedUrl}
            title={title}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0, display: 'block' }}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            loading="lazy"
          />
        </div>

        <div className="mt-2 flex justify-end">
          <a
            href={watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 py-1 text-xs font-medium text-slate-500 hover:text-red-600 dark:text-neutral-400 dark:hover:text-red-400 transition-colors"
          >
            Watch on YouTube
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>
      </div>
    </figure>
  );
};
