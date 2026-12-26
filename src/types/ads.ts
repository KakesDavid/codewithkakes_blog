/**
 * Core Domain Models for CodeWithKakes Ads Management System
 */

export type AdFormat =
  | 'banner'
  | 'carousel'
  | 'popup'
  | 'sponsored_article'
  | 'sidebar_card'
  | 'in_content';

export type PlacementId =
  | 'homepage_top_banner'
  | 'homepage_content_banner'
  | 'homepage_sponsored_carousel'
  | 'article_top_banner'
  | 'article_sidebar'
  | 'article_in_content'
  | 'article_end_content'
  | 'category_top_banner'
  | 'global_popup'
  | 'sticky_anchor';

export type AdKind = 'sponsor' | 'affiliate' | 'own';

export type CampaignStatus =
  | 'draft'
  | 'pending_approval'
  | 'scheduled'
  | 'active'
  | 'paused'
  | 'completed'
  | 'expired'
  | 'archived';

export type PaymentStatus =
  | 'unpaid'
  | 'partially_paid'
  | 'paid'
  | 'refunded'
  | 'waived';

export type AssetCleanupStatus =
  | 'not_eligible'
  | 'scheduled'
  | 'processing'
  | 'deleted'
  | 'failed'
  | 'manual_review';

export interface Advertiser {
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
  campaign_count?: number;
}

export interface AdAsset {
  id: string;
  campaign_id: string;
  cloudinary_public_id: string;
  secure_url: string;
  resource_type: string;
  format?: string;
  bytes?: number;
  width?: number;
  height?: number;
  is_exclusive: boolean; // Only true if exclusively owned by ads system
  cleanup_status: AssetCleanupStatus;
  scheduled_deletion_at?: string;
  last_attempted_at?: string;
  attempt_count: number;
  last_error?: string;
  deleted_at?: string;
  created_at: string;
  updated_at: string;
}

export interface CarouselItem {
  id: string;
  product_name: string;
  image_url: string;
  description: string;
  price_text?: string;
  destination_url: string;
  cta_label: string;
  badge?: string;
}

export interface AdCampaign {
  id: string;
  name: string;
  advertiser_id: string;
  advertiser?: Advertiser;
  internal_description?: string;
  ad_format: AdFormat;
  placement_id: PlacementId;
  start_at: string; // ISO 8601
  end_at: string;   // ISO 8601
  timezone: string;
  status: CampaignStatus;
  destination_url: string;
  image_url: string;
  mobile_image_url?: string;
  cloudinary_public_id?: string;
  mobile_cloudinary_public_id?: string;
  headline?: string;
  description?: string;
  cta_label?: string;
  alt_text?: string;
  sponsored_label?: string; // defaults to "Sponsored"
  ad_kind?: AdKind;
  
  // Carousel items (if format === 'carousel')
  carousel_items?: CarouselItem[];

  // Popup configuration (if format === 'popup')
  popup_delay_seconds?: number;
  popup_scroll_threshold?: number; // 0-100%
  popup_frequency_cap_hours?: number; // e.g. 24 hours
  popup_allow_mobile?: boolean;

  // Targeting & Disclosures
  targeting_categories?: string[]; // category slugs or IDs, empty = all
  is_sponsored_article?: boolean;
  sponsored_article_id?: string;

  // Pricing & Billing
  agreed_price?: number;
  currency?: string;
  payment_status: PaymentStatus;
  payment_date?: string;
  payment_reference?: string;
  payment_notes?: string;

  // Administrative
  admin_notes?: string;
  created_by?: string;
  created_at: string;
  updated_at: string;

  // Real database metrics joined
  impressions_count?: number;
  clicks_count?: number;
  ctr?: number;
}

export interface PlacementDefinition {
  id: PlacementId;
  name: string;
  description: string;
  supported_formats: AdFormat[];
  desktop_dimensions: string;
  mobile_dimensions: string;
  max_simultaneous_ads: number;
  supports_rotation: boolean;
  is_enabled: boolean;
}

export interface AdEventRecord {
  id: string;
  campaign_id: string;
  placement_id: PlacementId;
  event_type: 'impression' | 'click';
  timestamp: string;
  session_id?: string;
  page_path?: string;
  device_type?: 'desktop' | 'tablet' | 'mobile';
  referrer?: string;
}

export interface AdsSystemSettings {
  ads_enabled_globally: boolean;
  require_approval_to_serve: boolean;
  require_payment_to_serve: boolean;
  default_grace_period_days: number;
  default_popup_delay_seconds: number;
  default_popup_frequency_cap_hours: number;
  default_cleanup_retry_limit: number;
  placements_enabled: Record<PlacementId, boolean>;
  updated_at: string;
}

export interface AdsDashboardMetrics {
  total_campaigns: number;
  active_campaigns: number;
  scheduled_campaigns: number;
  paused_campaigns: number;
  completed_campaigns: number;
  pending_approval_campaigns: number;
  total_impressions: number;
  total_clicks: number;
  overall_ctr: number;
  approaching_expiration_count: number;
  expired_awaiting_cleanup_count: number;
  assets_pending_deletion_count: number;
  assets_failed_deletion_count: number;
  assets_deleted_count: number;
}

export interface ServedAdPayload {
  campaign_id: string;
  placement_id: PlacementId;
  ad_format: AdFormat;
  headline?: string;
  description?: string;
  image_url: string;
  mobile_image_url?: string;
  alt_text?: string;
  cta_label?: string;
  advertiser_name: string;
  sponsored_label: string;
  ad_kind?: AdKind;
  /** Domain of the destination, shown like Google ads do (e.g. example.com) */
  display_domain?: string;
  click_url: string; // Resolves through server redirect to track clicks
  carousel_items?: Array<{
    id: string;
    product_name: string;
    image_url: string;
    description: string;
    price_text?: string;
    click_url: string;
    cta_label: string;
    badge?: string;
  }>;
  popup_config?: {
    delay_seconds: number;
    scroll_threshold?: number;
    frequency_cap_hours: number;
    allow_mobile: boolean;
  };
}
