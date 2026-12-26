import React from 'react';
import { ArticleBlocksRenderer } from './blocks/ArticleBlocksRenderer';
import { ContentBlock } from '../types/blog';

interface MarkdownRendererProps {
  content: string;
  blocks?: ContentBlock[];
  title?: string;
  excerpt?: string;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, blocks, title, excerpt }) => {
  return <ArticleBlocksRenderer content={content} blocks={blocks} title={title} excerpt={excerpt} />;
};
