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
    <figure className="my-5 sm:my-6 rounded-r-xl border-l-4 border-blue-600 bg-slate-50/70 dark:bg-slate-900/60 p-4 sm:p-5 text-slate-800 dark:text-slate-200">
      <div className="flex gap-3">
        <Quote className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 opacity-60 mt-0.5" />
        <div className="space-y-2 flex-1 min-w-0">
          <blockquote className="text-sm sm:text-base font-medium italic leading-relaxed">
            <InlineText text={block.text} />
          </blockquote>
          {block.author && block.author.trim() && (
            <figcaption className="text-xs font-semibold text-slate-600 dark:text-slate-400 not-italic">
              — {block.author}
            </figcaption>
          )}
        </div>
      </div>
    </figure>
  );
};
