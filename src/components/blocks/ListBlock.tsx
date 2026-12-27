import React from 'react';
import { ListBlockData } from '../../types/blog';
import { InlineText } from './InlineText';

interface ListBlockProps {
  block: ListBlockData;
}

export const ListBlock: React.FC<ListBlockProps> = ({ block }) => {
  const validItems = block.items.filter((item) => item && item.trim().length > 0);

  if (validItems.length === 0) {
    return null;
  }

  if (block.ordered) {
    return (
      <ol className="list-decimal pl-6 space-y-2.5 my-5 marker:font-semibold marker:text-slate-500 text-slate-800 dark:text-neutral-300 text-[16px] sm:text-[17px] leading-[1.7]">
        {validItems.map((item, idx) => (
          <li key={idx} className="pl-1.5">
            <InlineText text={item} />
          </li>
        ))}
      </ol>
    );
  }

  return (
    <ul className="list-disc pl-6 space-y-2.5 my-5 marker:text-red-600 text-slate-800 dark:text-neutral-300 text-[16px] sm:text-[17px] leading-[1.7]">
      {validItems.map((item, idx) => (
        <li key={idx} className="pl-1.5">
          <InlineText text={item} />
        </li>
      ))}
    </ul>
  );
};
