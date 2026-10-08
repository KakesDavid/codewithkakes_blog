import React from 'react';
import { ParagraphBlockData } from '../../types/blog';
import { InlineText } from './InlineText';

interface ParagraphBlockProps {
  block: ParagraphBlockData;
}

export const ParagraphBlock: React.FC<ParagraphBlockProps> = ({ block }) => {
  if (!block.text || !block.text.trim()) {
    return null;
  }

  return (
    <p className="text-slate-700 dark:text-neutral-300 text-sm sm:text-base leading-relaxed break-words my-3.5">
      <InlineText text={block.text} />
    </p>
  );
};
