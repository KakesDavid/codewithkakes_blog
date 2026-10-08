import React from 'react';
import { Quote } from 'lucide-react';
import { QuoteBlockData } from '../../types/blog';
import { InlineText } from './InlineText';

interface QuoteBlockProps {
  block: QuoteBlockData;
}

export const QuoteBlock: React.FC<QuoteBlockProps> = ({ block }) => {
  if (!block.text || !block.text.trim()) {
    return null;
  }

  return (
    <figure className="my-5 sm:my-6 rounded-r-xl border-l-4 border-blue-600 dark:border-red-600 bg-slate-50/70 dark:bg-neutral-950 p-4 sm:p-5 text-slate-800 dark:text-neutral-200 border-y border-r border-slate-200/50 dark:border-neutral-900">
      <div className="flex gap-3">
        <Quote className="w-5 h-5 text-blue-600 dark:text-red-500 shrink-0 opacity-80 mt-0.5" />
        <div className="space-y-2 flex-1 min-w-0">
          <blockquote className="text-sm sm:text-base font-medium italic leading-relaxed">
            <InlineText text={block.text} />
          </blockquote>
          {block.author && block.author.trim() && (
            <figcaption className="text-xs font-semibold text-slate-600 dark:text-neutral-400 not-italic">
              — {block.author}
            </figcaption>
          )}
        </div>
      </div>
    </figure>
  );
};
