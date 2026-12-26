export interface User {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'author';
  avatar: string;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  created_at: string;
  updated_at: string;
  count?: number;
}

export interface Tag {
  id: string;
  name: string;
  slug: string;
  created_at: string;
}

export type ContentBlockType =
  | 'paragraph'
  | 'heading'
  | 'image'
  | 'youtube'
  | 'code'
  | 'quote'
  | 'list';

export interface ParagraphBlockData {
  id: string;
  type: 'paragraph';
  text: string;
}

export interface HeadingBlockData {
  id: string;
  type: 'heading';
  level: 1 | 2 | 3;
  text: string;
}

export interface ImageBlockData {
  id: string;
  type: 'image';
  url: string;
  alt: string;
  caption?: string;
}

export interface YoutubeBlockData {
  id: string;
  type: 'youtube';
  url: string;
  videoId: string;
  caption?: string;
}

export interface CodeBlockData {
  id: string;
  type: 'code';
  language: string;
  code: string;
}

export interface QuoteBlockData {
  id: string;
  type: 'quote';
  text: string;
  author?: string;
}

export interface ListBlockData {
  id: string;
  type: 'list';
  ordered: boolean;
  items: string[];
}

export type ContentBlock =
  | ParagraphBlockData
  | HeadingBlockData
  | ImageBlockData
  | YoutubeBlockData
  | CodeBlockData
  | QuoteBlockData
  | ListBlockData;

export interface Article {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  blocks?: ContentBlock[];
  featured_image: string;
  category_id: string;
  category: Category;
  author_id: string;
  author: {
    id: string;
    name: string;
    avatar: string;
    role: string;
  };
  tags: Tag[];
  status: 'draft' | 'published';
  is_featured: boolean;
  views: number;
  read_time: string;
  seo_title?: string;
  seo_description?: string;
  published_at?: string;
  created_at: string;
  updated_at: string;
  research_id?: string;
  research_summary?: string;
  research_sources?: any[];
  verification_notes?: string[];
  media_suggestions?: any[];
  internal_link_suggestions?: any[];
  ai_metadata?: {
    model_used?: string;
    grounding_used?: boolean;
    researched_at?: string;
    generated_at?: string;
  };
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  name?: string;
  role?: string;
  status: 'active' | 'unsubscribed';
  subscribed_at: string;
}

export interface DashboardStats {
  total_articles: number;
  published_articles: number;
  draft_articles: number;
  total_views: number;
  total_subscribers: number;
  recent_articles: Article[];
}
