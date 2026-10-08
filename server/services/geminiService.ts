import { GoogleGenAI } from '@google/genai';
import {
  AiContentType,
  AiTargetLength,
  AiResearchDepth,
  ResearchReport,
  ResearchSource,
  GeneratedArticleResult,
} from '../../src/types/aiContent.js';

interface ResearchParams {
  topic: string;
  contentType: AiContentType;
  targetLength: AiTargetLength;
  researchDepth: AiResearchDepth;
  categoryId: string;
  categoryName?: string;
  additionalInstructions?: string;
}

interface GenerateParams {
  research: ResearchReport;
  existingArticles: { title: string; slug: string; category_name?: string }[];
  categories: { id: string; name: string; slug: string }[];
  availableTags?: { id: string; name: string; slug: string }[];
}

/**
 * Cleanly extract JSON object from Gemini response text
 */
function extractJsonFromText(rawText: string): any {
  if (!rawText) throw new Error('Model returned an empty response.');
  let cleaned = rawText.trim();

  // Strip markdown code fences if wrapped
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }

  // Attempt direct JSON parse
  try {
    return JSON.parse(cleaned);
  } catch {
    // Attempt to locate first { and last }
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      const slice = cleaned.slice(firstBrace, lastBrace + 1);
      return JSON.parse(slice);
    }
    throw new Error('Unable to parse structured JSON from model response.');
  }
}

/**
 * Get configured GoogleGenAI instance using server-side GEMINI_KEY
 */
function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'MY_GEMINI_KEY') {
    throw new Error('Gemini is not configured. Add GEMINI_KEY to the server environment.');
  }
  return new GoogleGenAI({ apiKey });
}

/**
 * Preferred model selection: try standard 'gemini-flash-latest' or 'gemini-3.8-flash'
 */
const PRIMARY_MODEL = 'gemini-flash-latest';
const BACKUP_MODEL = 'gemini-3.8-flash';

/**
 * STAGE 1: Dedicated Research Engine with Google Search Grounding
 */
export async function performTopicResearch(params: ResearchParams): Promise<{
  report: Omit<ResearchReport, 'id' | 'created_at' | 'updated_at' | 'status'>;
}> {
  const {
    topic,
    contentType,
    targetLength,
    researchDepth,
    categoryId,
    categoryName,
    additionalInstructions,
  } = params;

  if (!topic || !topic.trim()) {
    throw new Error('Article topic or idea is required for research.');
  }

  const ai = getAiClient();

  const researchPrompt = `
You are the research engine for CodeWithKakes, an engineering and technology publication covering software development, AI, cybersecurity, devtools, tutorials, and cloud systems.

Topic to research: "${topic.trim()}"
Content Type: ${contentType}
Target Length: ${targetLength}
Research Depth: ${researchDepth}
Target Category: ${categoryName || categoryId}
${additionalInstructions ? `Additional Editorial Guidance: ${additionalInstructions}` : ''}

CRITICAL RESEARCH INSTRUCTIONS:
1. Research current, authoritative technical information on this topic.
2. Prioritize primary sources: official documentation, company engineering announcements, release notes, and credible tech publications.
3. Identify:
   - Key technical findings and architecture realities
   - Important facts, version numbers, benchmarks, and dates
   - Any conflicting or changing information
   - Facts requiring human editorial verification (e.g., pricing, regional availability, beta features)
   - Recommended angle and target audience
   - Recommended article structure / outline
4. Return a structured JSON response matching the exact schema below.

JSON Schema to return:
{
  "research_summary": "Comprehensive 3-5 paragraph technical synthesis of current state, core problems solved, and recent developments.",
  "key_findings": [
    "Finding 1: Specific architectural or technical fact",
    "Finding 2: Real-world benchmark or workflow impact",
    "Finding 3: Key engineering tradeoff or ecosystem update",
    "Finding 4: Practical developer implication"
  ],
  "facts_to_verify": [
    "Fact 1: Item human editor should double check (e.g. pricing, exact API syntax, release date)",
    "Fact 2: Potential regional or version constraint"
  ],
  "recommended_angle": "Unique, practical engineering angle for CodeWithKakes readers",
  "recommended_audience": "Target audience (e.g. Mid-to-senior fullstack developers)",
  "recommended_outline": [
    "1. Introduction: Problem statement and industry shift",
    "2. Technical Breakdown: Core mechanisms",
    "3. Hands-on Comparison / Code Example",
    "4. Production Considerations & Trade-offs",
    "5. Conclusion & Actionable Next Steps"
  ],
  "sources": [
    {
      "title": "Source name or document title",
      "url": "https://example.com/source",
      "domain": "example.com",
      "source_type": "Official Documentation / Engineering Blog",
      "snippet": "Specific relevant claim or data point from this source",
      "why_used": "Why this source is relevant for the article"
    }
  ]
}
`.trim();

  let response: any;
  let groundingUsed = false;
  let modelUsed = PRIMARY_MODEL;
  let extractedSources: ResearchSource[] = [];

    // Attempt 1: Gemini with Google Search Grounding
  try {
    response = await ai.models.generateContent({
      model: PRIMARY_MODEL,
      contents: researchPrompt,
      config: {
        tools: [{ googleSearch: {} }],
        temperature: 0.2,
      },
    });
    groundingUsed = true;
  } catch (groundingError: any) {
    const errorMsg = groundingError?.message || String(groundingError);
    console.warn('Google Search Grounding encountered limitation/rate-limit:', errorMsg.slice(0, 150));

    // Fallback: Model direct research synthesis without search tool
    try {
      response = await ai.models.generateContent({
        model: PRIMARY_MODEL,
        contents: researchPrompt + '\n\nNote: If live search is constrained, use your deep technical knowledge base to provide current, accurate findings and note any areas needing real-time verification.',
        config: {
          temperature: 0.2,
        },
      });
      groundingUsed = false;
    } catch (fallbackError: any) {
      // Try backup model
      try {
        modelUsed = BACKUP_MODEL;
        response = await ai.models.generateContent({
          model: BACKUP_MODEL,
          contents: researchPrompt,
          config: {
            temperature: 0.2,
          },
        });
      } catch (finalError: any) {
        throw new Error(`Research request failed: ${finalError.message || 'Gemini API is temporarily unavailable. Please retry.'}`);
      }
    }
  }

  // Extract grounding metadata chunks if available
  const groundingMeta = response?.candidates?.[0]?.groundingMetadata;
  if (groundingMeta?.groundingChunks && Array.isArray(groundingMeta.groundingChunks)) {
    for (const chunk of groundingMeta.groundingChunks) {
      if (chunk.web?.uri) {
        let domain = '';
        try {
          domain = new URL(chunk.web.uri).hostname.replace(/^www\./, '');
        } catch {
          domain = 'web source';
        }
        extractedSources.push({
          title: chunk.web.title || domain,
          url: chunk.web.uri,
          domain,
          source_type: 'Live Web Grounding',
          why_used: 'Grounding citation retrieved during real-time topic research.',
        });
      }
    }
  }

  const rawText = response?.text || '';
  const parsed = extractJsonFromText(rawText);

  // Combine model-suggested sources with real Google Search grounding chunks
  const combinedSources: ResearchSource[] = [];
  const seenUrls = new Set<string>();

  // Add search grounding sources first
  for (const src of extractedSources) {
    if (src.url && !seenUrls.has(src.url.toLowerCase())) {
      seenUrls.add(src.url.toLowerCase());
      combinedSources.push(src);
    }
  }

  // Add model parsed sources if valid
  if (Array.isArray(parsed.sources)) {
    for (const s of parsed.sources) {
      if (s.url && !seenUrls.has(s.url.toLowerCase())) {
        seenUrls.add(s.url.toLowerCase());
        let domain = s.domain;
        if (!domain && s.url) {
          try {
            domain = new URL(s.url).hostname.replace(/^www\./, '');
          } catch {
            domain = 'source';
          }
        }
        combinedSources.push({
          title: s.title || domain || 'Reference',
          url: s.url,
          domain: domain || 'reference',
          source_type: s.source_type || 'Authoritative Reference',
          snippet: s.snippet || '',
          why_used: s.why_used || 'Industry reference identified during topic research.',
        });
      }
    }
  }

  // If search grounding was rate-limited, ensure a helpful verification note
  const factsToVerify = Array.isArray(parsed.facts_to_verify) ? [...parsed.facts_to_verify] : [];
  if (!groundingUsed) {
    factsToVerify.unshift(
      'Live Google Search quota was rate-limited on the provider key; research was synthesized using authoritative knowledge base. Please verify the newest release versions and pricing.'
    );
  }

  const inputTokens = response?.usageMetadata?.promptTokenCount;
  const outputTokens = response?.usageMetadata?.candidatesTokenCount;

  return {
    report: {
      topic: topic.trim(),
      content_type: contentType,
      target_length: targetLength,
      research_depth: researchDepth,
      category_id: categoryId,
      additional_instructions: additionalInstructions,
      research_summary: parsed.research_summary || 'Research completed.',
      key_findings: Array.isArray(parsed.key_findings) ? parsed.key_findings : [],
      facts_to_verify: factsToVerify,
      recommended_angle: parsed.recommended_angle || 'Practical engineering analysis.',
      recommended_audience: parsed.recommended_audience || 'Software developers and technology leaders.',
      recommended_outline: Array.isArray(parsed.recommended_outline) ? parsed.recommended_outline : [],
      sources: combinedSources,
      model_used: modelUsed,
      grounding_used: groundingUsed,
      researched_at: new Date().toISOString(),
      input_tokens: inputTokens,
      output_tokens: outputTokens,
    },
  };
}

/**
 * STAGE 2: Article Generation Engine from Structured Research
 */
export async function generateArticleFromResearch(params: GenerateParams): Promise<{
  article: GeneratedArticleResult;
}> {
  const { research, existingArticles, categories, availableTags } = params;

  if (!research || !research.research_summary) {
    throw new Error('Valid research report is required before generating article draft.');
  }

  const ai = getAiClient();

  const existingCatalogContext = existingArticles && existingArticles.length > 0
    ? existingArticles.slice(0, 15).map((a) => `- Title: "${a.title}" | URL: "/blog/${a.slug}"`).join('\n')
    : 'No existing articles published yet.';

  const categoryNames = categories.map((c) => `"${c.name}" (ID: ${c.id})`).join(', ');
  const targetCategory = categories.find((c) => c.id === research.category_id) || categories[0];

  const generationPrompt = `
You are the senior technology writer and lead editor for CodeWithKakes (codewithkakes.com).
Your mission: Write an original, comprehensive, publication-ready technology article based strictly on the provided research report.

TOPIC: "${research.topic}"
CONTENT TYPE: ${research.content_type}
TARGET LENGTH: ${research.target_length}
PRIMARY CATEGORY: ${targetCategory?.name || 'Technology'} (${targetCategory?.id})
AVAILABLE CATEGORIES: ${categoryNames}
${research.additional_instructions ? `EDITORIAL INSTRUCTIONS: ${research.additional_instructions}` : ''}

RESEARCH REPORT INPUT:
- Research Summary: ${research.research_summary}
- Key Findings:
${research.key_findings.map((f, i) => `  ${i + 1}. ${f}`).join('\n')}
- Recommended Angle: ${research.recommended_angle}
- Recommended Audience: ${research.recommended_audience}
- Recommended Outline:
${research.recommended_outline.map((o) => `  - ${o}`).join('\n')}
- Verified Sources Used:
${research.sources.map((s) => `  - ${s.title} (${s.domain}): ${s.url}`).join('\n')}

CATALOG OF EXISTING CODEWITHKAKES ARTICLES (FOR INTERNAL LINKING ONLY):
${existingCatalogContext}

STRICT EDITORIAL RULES:
1. ORIGINALITY: Synthesize findings into a fresh narrative. Do NOT copy source text. Do NOT manufacture citations or fake quotes.
2. NO ROBOTIC AI FILLER:
   - NEVER start with: "In today's fast-paced digital world...", "In the ever-evolving landscape...", "As we all know...", "In an era of...".
   - Start immediately with an engaging, specific technical hook, practical context, or provocative industry observation.
   - Use direct, natural, authoritative prose written by an experienced software engineer.
3. STRUCTURE & FORMAT:
   - Provide full Markdown formatted prose in the "content" field.
   - Use H2 (##) for major sections and H3 (###) for subsections.
   - Include clear code snippets with language tags where applicable (\`\`\`typescript, \`\`\`python, etc.).
   - Use bullet points, comparison tables, and blockquotes for key takeaways.
4. SUGGESTED MEDIA (Do NOT insert fake image URLs):
   - Suggest 1 to 2 visual placements in "media_suggestions" (e.g. placement, description, alt text, purpose).
5. INTERNAL LINK SUGGESTIONS:
   - Only suggest links to existing CodeWithKakes articles from the catalog provided above. Do NOT invent URLs. If none fit, return an empty array.
6. EDITORIAL VERIFICATION NOTES:
   - List 2 to 4 items the human reviewer must verify before hitting publish.
7. NO TEXT-BASED DIAGRAMS:
   - Do NOT use ASCII art, box-drawing characters (┌, ─, ┐, │, └, etc.), or text-based 'tree' diagrams/tables to represent architecture or workflows.
   - Use clear Markdown headings, bullet points, or standard Markdown tables for structured information.
8. SEO METADATA:
   - Professional SEO title (under 60 characters)
   - SEO description (140-160 characters, informative, search-friendly)
   - Slug: lowercase, hyphenated, concise (e.g., "ai-coding-agents-software-development")
   - Tags: 3 to 7 relevant tags (short, capitalized or lowercase)

Return your response strictly as a JSON object matching this schema:
{
  "title": "Compelling, Professional Article Title",
  "slug": "clean-hyphenated-slug",
  "excerpt": "Concise 1-2 sentence lead summary for card previews (120-160 chars)",
  "content": "Full markdown article content with # headings, paragraphs, code blocks, lists...",
  "seo_title": "SEO Title | CodeWithKakes",
  "seo_description": "Search engine meta description",
  "category_id": "${targetCategory?.id || 'cat-general'}",
  "tags": ["AI", "Developer Tools", "Software Engineering"],
  "media_suggestions": [
    {
      "placement": "After section 2",
      "description": "Diagram of developer agent loop with feedback validation",
      "alt_text": "Developer agent architecture diagram",
      "purpose": "Visualizes the autonomous agent reasoning workflow"
    }
  ],
  "internal_link_suggestions": [
    {
      "anchor": "relevant anchor phrase",
      "article_title": "Existing Title from catalog",
      "url": "/blog/existing-slug"
    }
  ],
  "verification_notes": [
    "Check whether vX.X is out of beta",
    "Confirm the benchmark numbers cited"
  ]
}
`.trim();

  let response: any;
  try {
    response = await ai.models.generateContent({
      model: PRIMARY_MODEL,
      contents: generationPrompt,
      config: {
        temperature: 0.3,
      },
    });
  } catch (err: any) {
    try {
      response = await ai.models.generateContent({
        model: BACKUP_MODEL,
        contents: generationPrompt,
        config: {
          temperature: 0.3,
        },
      });
    } catch (finalErr: any) {
      throw new Error(`Article generation failed: ${finalErr.message || 'Gemini API is unavailable.'}`);
    }
  }

  const rawText = response?.text || '';
  const parsed = extractJsonFromText(rawText);

  if (!parsed.title || !parsed.content) {
    throw new Error('Model generated an incomplete article (missing title or content).');
  }

  // Calculate approximate word count and reading time
  const wordCount = parsed.content.split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(wordCount / 200));
  const read_time = `${minutes} min read`;

  // Clean slug
  let cleanSlug = (parsed.slug || parsed.title)
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (!cleanSlug) {
    cleanSlug = `article-${Date.now()}`;
  }

  return {
    article: {
      article_id: '', // Will be assigned on database save
      title: parsed.title.trim(),
      slug: cleanSlug,
      excerpt: parsed.excerpt?.trim() || parsed.title.trim(),
      content: parsed.content.trim(),
      seo_title: parsed.seo_title?.trim() || `${parsed.title.trim()} | CodeWithKakes`,
      seo_description: parsed.seo_description?.trim() || parsed.excerpt?.trim() || '',
      category_id: targetCategory?.id || research.category_id,
      category_name: targetCategory?.name || 'General',
      tags: Array.isArray(parsed.tags) ? parsed.tags : ['Technology'],
      word_count: wordCount,
      read_time,
      media_suggestions: Array.isArray(parsed.media_suggestions) ? parsed.media_suggestions : [],
      internal_link_suggestions: Array.isArray(parsed.internal_link_suggestions) ? parsed.internal_link_suggestions : [],
      verification_notes: Array.isArray(parsed.verification_notes) ? parsed.verification_notes : research.facts_to_verify,
      research_id: research.id,
      status: 'draft',
    },
  };
}
