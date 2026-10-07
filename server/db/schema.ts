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
