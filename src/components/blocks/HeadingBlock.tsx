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
      <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white pt-6 pb-2 tracking-tight leading-tight">
        <InlineText text={block.text} />
      </h1>
    );
  }

  if (block.level === 3) {
    return (
      <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white pt-4 pb-1.5 tracking-tight leading-snug">
        <InlineText text={block.text} />
      </h3>
    );
  }

  // Level 2 (Default)
  return (
    <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white pt-5 pb-2 tracking-tight leading-snug">
      <InlineText text={block.text} />
    </h2>
  );
};
