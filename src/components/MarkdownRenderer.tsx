import React from 'react';
import { ArticleBlocksRenderer } from './blocks/ArticleBlocksRenderer';
import { ContentBlock } from '../types/blog';

interface MarkdownRendererProps {
  content: string;
  blocks?: ContentBlock[];
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, blocks }) => {
  return <ArticleBlocksRenderer content={content} blocks={blocks} />;
};
