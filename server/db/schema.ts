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
  read_time?: string;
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

export interface AdvertiserEntity {
  id: string;
  name: string;
  contact_name: string;
  email: string;
  phone?: string;
  website_url?: string;
  description?: string;
  internal_notes?: string;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface AdAssetEntity {
  id: string;
  campaign_id: string;
  cloudinary_public_id: string;
  secure_url: string;
  resource_type: string;
  format?: string;
  bytes?: number;
  width?: number;
  height?: number;
  is_exclusive: boolean;
  cleanup_status: 'not_eligible' | 'scheduled' | 'processing' | 'deleted' | 'failed' | 'manual_review';
  scheduled_deletion_at?: string;
  last_attempted_at?: string;
  attempt_count: number;
  last_error?: string;
  deleted_at?: string;
  created_at: string;
  updated_at: string;
}

export interface CarouselItemEntity {
  id: string;
  product_name: string;
  image_url: string;
  description: string;
  price_text?: string;
  destination_url: string;
  cta_label: string;
  badge?: string;
}

export interface AdCampaignEntity {
  id: string;
  name: string;
  advertiser_id: string;
  internal_description?: string;
  ad_format: 'banner' | 'carousel' | 'popup' | 'sponsored_article' | 'sidebar_card' | 'in_content';
  placement_id: string;
  start_at: string;
  end_at: string;
  timezone: string;
  status: 'draft' | 'pending_approval' | 'scheduled' | 'active' | 'paused' | 'completed' | 'expired' | 'archived';
  destination_url: string;
  image_url: string;
  mobile_image_url?: string;
  cloudinary_public_id?: string;
  mobile_cloudinary_public_id?: string;
  headline?: string;
  description?: string;
  cta_label?: string;
  alt_text?: string;
  sponsored_label?: string;
  /** sponsor = paid by an advertiser, affiliate = your affiliate link, own = your own product/content */
  ad_kind?: 'sponsor' | 'affiliate' | 'own';
  carousel_items?: CarouselItemEntity[];
  popup_delay_seconds?: number;
  popup_scroll_threshold?: number;
  popup_frequency_cap_hours?: number;
  popup_allow_mobile?: boolean;
  targeting_categories?: string[];
  is_sponsored_article?: boolean;
  sponsored_article_id?: string;
  agreed_price?: number;
  currency?: string;
  payment_status: 'unpaid' | 'partially_paid' | 'paid' | 'refunded' | 'waived';
  payment_date?: string;
  payment_reference?: string;
  payment_notes?: string;
  admin_notes?: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface AdEventEntity {
  id: string;
  campaign_id: string;
  placement_id: string;
  event_type: 'impression' | 'click';
  timestamp: string;
  session_id?: string;
  page_path?: string;
  device_type?: 'desktop' | 'tablet' | 'mobile';
  referrer?: string;
}

export interface AdsSettingsEntity {
  ads_enabled_globally: boolean;
  require_approval_to_serve: boolean;
  require_payment_to_serve: boolean;
  default_grace_period_days: number;
  default_popup_delay_seconds: number;
  default_popup_frequency_cap_hours: number;
  default_cleanup_retry_limit: number;
  placements_enabled: Record<string, boolean>;
  updated_at: string;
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
  advertisers?: AdvertiserEntity[];
  ad_campaigns?: AdCampaignEntity[];
  ad_assets?: AdAssetEntity[];
  ad_events?: AdEventEntity[];
  ads_settings?: AdsSettingsEntity;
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
