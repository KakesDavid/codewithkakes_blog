export interface UserEntity {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: 'admin' | 'author';
  avatar: string;
  created_at: string;
  updated_at: string;
}

export interface CategoryEntity {
  id: string;
  name: string;
  slug: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface TagEntity {
  id: string;
  name: string;
  slug: string;
  created_at: string;
}

export interface ArticleTagEntity {
  article_id: string;
  tag_id: string;
}

export interface ArticleEntity {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string; // Markdown / structured prose
  blocks?: any[]; // Structured content blocks (paragraphs, code, youtube, etc.)
  featured_image: string;
  category_id: string;
  author_id: string;
  status: 'draft' | 'published';
  is_featured: boolean;
  views: number;
  seo_title?: string;
  seo_description?: string;
  published_at?: string;
  created_at: string;
  updated_at: string;
  // AI Research & Editorial Metadata (Optional)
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

export interface ResearchSourceEntity {
  title: string;
  url: string;
  domain: string;
  source_type?: string;
  snippet?: string;
  why_used?: string;
}

export interface ArticleResearchEntity {
  id: string;
  topic: string;
  content_type: string;
  target_length: string;
  research_depth: string;
  category_id: string;
  additional_instructions?: string;
  research_summary: string;
  key_findings: string[];
  facts_to_verify: string[];
  recommended_angle: string;
  recommended_audience: string;
  recommended_outline: string[];
  sources: ResearchSourceEntity[];
  status: 'research_completed' | 'generating' | 'draft_created' | 'failed';
  article_id?: string;
  model_used: string;
  grounding_used: boolean;
  input_tokens?: number;
  output_tokens?: number;
  researched_at: string;
  created_at: string;
  updated_at: string;
}

export interface NewsletterSubscriberEntity {
  id: string;
  email: string;
  name?: string;
  status: 'active' | 'unsubscribed';
  subscribed_at: string;
}

export interface PageViewEntity {
  id: string;
  path: string;
  article_slug?: string;
  session_id: string;
  referrer?: string;
  created_at: string;
}

export interface RelationalDatabaseSchema {
  users: UserEntity[];
  categories: CategoryEntity[];
  tags: TagEntity[];
  article_tags: ArticleTagEntity[];
  articles: ArticleEntity[];
  newsletter_subscribers: NewsletterSubscriberEntity[];
  page_views?: PageViewEntity[];
  researches?: ArticleResearchEntity[];
}

// Enriched Article with joined category, author, and tags
export interface EnrichedArticle extends ArticleEntity {
  category: CategoryEntity;
  author: {
    id: string;
    name: string;
    avatar: string;
    role: string;
  };
  tags: TagEntity[];
  read_time: string;
}
