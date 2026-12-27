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
    <p className="text-slate-800 dark:text-neutral-300 text-[16px] sm:text-[17px] leading-[1.75] break-words whitespace-pre-line my-5">
      <InlineText text={block.text} />
    </p>
  );
};
