import React from 'react';
import { HeadingBlockData } from '../../types/blog';
import { InlineText } from './InlineText';

interface HeadingBlockProps {
  block: HeadingBlockData;
}

export const HeadingBlock: React.FC<HeadingBlockProps> = ({ block }) => {
  if (!block.text || !block.text.trim()) {
    return null;
  }

  if (block.level === 1) {
    return (
      // The page already has one <h1> (the article title); body "H1"s render as section headings.
      <h2 className="text-[24px] sm:text-[30px] font-extrabold text-slate-900 dark:text-white mt-12 mb-4 tracking-tight leading-tight scroll-mt-24">
        <InlineText text={block.text} />
      </h2>
    );
  }

  if (block.level === 3) {
    return (
      <h3 className="text-[19px] sm:text-[22px] font-bold text-slate-900 dark:text-white mt-8 mb-2 tracking-tight leading-snug scroll-mt-24">
        <InlineText text={block.text} />
      </h3>
    );
  }

  // Level 2 (Default)
  return (
    <h2 className="text-[22px] sm:text-[27px] font-bold text-slate-900 dark:text-white mt-10 mb-3 tracking-tight leading-tight scroll-mt-24">
      <InlineText text={block.text} />
    </h2>
  );
};
