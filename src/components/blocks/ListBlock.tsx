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
      <ol className="list-decimal list-inside space-y-2 pl-2 my-4 text-slate-700 dark:text-neutral-300 text-sm sm:text-base leading-relaxed">
        {validItems.map((item, idx) => (
          <li key={idx} className="pl-1 leading-relaxed">
            <InlineText text={item} />
          </li>
        ))}
      </ol>
    );
  }

  return (
    <ul className="list-disc list-inside space-y-2 pl-2 my-4 text-slate-700 dark:text-neutral-300 text-sm sm:text-base leading-relaxed">
      {validItems.map((item, idx) => (
        <li key={idx} className="pl-1 leading-relaxed">
          <InlineText text={item} />
        </li>
      ))}
    </ul>
  );
};
