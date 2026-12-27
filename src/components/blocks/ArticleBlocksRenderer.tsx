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
  /** Used to drop a repeated title / excerpt at the start of the body */
  title?: string;
  excerpt?: string;
}

const norm = (s?: string) =>
  (s || '')
    .replace(/[*_`#>"“”'’]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

export const ArticleBlocksRenderer: React.FC<ArticleBlocksRendererProps> = ({ content = '', blocks, title, excerpt }) => {
  const resolvedBlocks = useMemo(() => {
    if (blocks && Array.isArray(blocks) && blocks.length > 0) {
      return stripRepeats(blocks);
    }
    return stripRepeats(parseContentToBlocks(content));

    function stripRepeats(list: ContentBlock[]): ContentBlock[] {
      const t = norm(title);
      const e = norm(excerpt);
      const out = [...list];
      // Only look at the first few blocks: that's where the title/excerpt get pasted again
      for (let i = 0; i < Math.min(3, out.length); ) {
        const b: any = out[i];
        const text = norm(b?.text);
        if ((b?.type === 'heading' || b?.type === 'paragraph') && text && (text === t || text === e)) {
          out.splice(i, 1);
        } else {
          i += 1;
        }
      }
      return out;
    }
  }, [content, blocks, title, excerpt]);

  if (!resolvedBlocks || resolvedBlocks.length === 0) {
    return null;
  }

  return (
    <div className="article-content-flow text-slate-800 dark:text-neutral-300 text-[16px] sm:text-[17px] leading-[1.75] break-words max-w-[72ch] overflow-hidden [&>*:first-child]:mt-0">
      {resolvedBlocks.map((block, idx) => {
        const key = block.id ? `${block.id}-${idx}` : `blk-${block.type}-${idx}`;
        switch (block.type) {
          case 'paragraph':
            return <ParagraphBlock key={key} block={block} />;
          case 'heading':
            return <HeadingBlock key={key} block={block} />;
          case 'image':
            return <ImageBlock key={key} block={block} />;
          case 'youtube':
            return <YoutubeBlock key={key} block={block} />;
          case 'code':
            return <CodeBlock key={key} block={block} />;
          case 'quote':
            return <QuoteBlock key={key} block={block} />;
          case 'list':
            return <ListBlock key={key} block={block} />;
          default:
            return null;
        }
      })}
    </div>
  );
};
