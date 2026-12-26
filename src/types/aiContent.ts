export type AiContentType =
  | 'Normal Article'
  | 'Daily News / General'
  | 'Technology Explainer'
  | 'Tutorial'
  | 'How-To Guide'
  | 'News / Current Development'
  | 'Product/Tool Analysis'
  | 'Comparison'
  | 'Opinion/Analysis'
  | 'Industry Report'
  | 'Beginner Guide'
  | 'Developer Resource';

export type AiTargetLength =
  | '1,500–2,500 words'
  | '1,200–1,800 words'
  | '400–700 words'
  | '300–500 words'
  | '600–900 words'
  | '800–1,200 words'
  | 'Custom';

export type AiResearchDepth = 'Standard' | 'Deep';

export interface ResearchSource {
  title: string;
  url: string;
  domain: string;
  source_type?: string;
  snippet?: string;
  why_used?: string;
}

export interface MediaSuggestion {
  placement: string;
  description: string;
  alt_text: string;
  purpose: string;
}

export interface InternalLinkSuggestion {
  anchor: string;
  article_title: string;
  url: string;
}

export interface ResearchReport {
  id: string;
  topic: string;
  content_type: AiContentType;
  target_length: AiTargetLength;
  research_depth: AiResearchDepth;
  category_id: string;
  additional_instructions?: string;
  research_summary: string;
  key_findings: string[];
  facts_to_verify: string[];
  recommended_angle: string;
  recommended_audience: string;
  recommended_outline: string[];
  sources: ResearchSource[];
  status: 'research_completed' | 'generating' | 'draft_created' | 'failed';
  article_id?: string;
  model_used: string;
  grounding_used: boolean;
  researched_at: string;
  created_at: string;
  updated_at: string;
  input_tokens?: number;
  output_tokens?: number;
}

export interface GeneratedArticleResult {
  article_id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  seo_title: string;
  seo_description: string;
  category_id: string;
  category_name: string;
  tags: string[];
  word_count: number;
  read_time: string;
  media_suggestions: MediaSuggestion[];
  internal_link_suggestions: InternalLinkSuggestion[];
  verification_notes: string[];
  research_id: string;
  status: 'draft';
}
