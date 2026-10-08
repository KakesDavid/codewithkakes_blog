import React, { useMemo } from 'react';
import { ContentBlock } from '../../types/blog';
import { parseContentToBlocks } from '../../utils/contentBlocks';
import { ParagraphBlock } from './ParagraphBlock';
import { HeadingBlock } from './HeadingBlock';
import { ImageBlock } from './ImageBlock';
import { YoutubeBlock } from './YoutubeBlock';
import { CodeBlock } from './CodeBlock';
import { QuoteBlock } from './QuoteBlock';
import { ListBlock } from './ListBlock';

interface ArticleBlocksRendererProps {
  content?: string;
  blocks?: ContentBlock[];
}

export const ArticleBlocksRenderer: React.FC<ArticleBlocksRendererProps> = ({ content = '', blocks }) => {
  const resolvedBlocks = useMemo(() => {
    if (blocks && Array.isArray(blocks) && blocks.length > 0) {
      return blocks;
    }
    return parseContentToBlocks(content);
  }, [content, blocks]);

  if (!resolvedBlocks || resolvedBlocks.length === 0) {
    return null;
  }

  return (
    <div className="article-content-flow space-y-1 text-slate-700 dark:text-neutral-300 text-sm sm:text-base leading-relaxed break-words max-w-full overflow-hidden">
      {resolvedBlocks.map((block) => {
        switch (block.type) {
          case 'paragraph':
            return <ParagraphBlock key={block.id} block={block} />;
          case 'heading':
            return <HeadingBlock key={block.id} block={block} />;
          case 'image':
            return <ImageBlock key={block.id} block={block} />;
          case 'youtube':
            return <YoutubeBlock key={block.id} block={block} />;
          case 'code':
            return <CodeBlock key={block.id} block={block} />;
          case 'quote':
            return <QuoteBlock key={block.id} block={block} />;
          case 'list':
            return <ListBlock key={block.id} block={block} />;
          default:
            return null;
        }
      })}
    </div>
  );
};
