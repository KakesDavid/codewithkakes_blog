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
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/**
 * Preferred model selection: try standard 'gemini-3.8-flash' or 'gemini-3.1-flash-lite'
 */
const PRIMARY_MODEL = 'gemini-3.8-flash';
const BACKUP_MODEL = 'gemini-3.1-flash-lite';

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

  // Step 1: Perform Live Web Grounding using Google Search with timeout
  try {
    const searchController = new AbortController();
    const timeoutId = setTimeout(() => searchController.abort(), 7000);

    const searchPrompt = `Research current, authoritative technical information and real-world developments on: "${topic.trim()}".
Category: ${categoryName || categoryId}. ${additionalInstructions ? `Notes: ${additionalInstructions}` : ''}
Provide a comprehensive technical briefing on current architecture, tools, benchmarks, and ecosystem changes.`;

    try {
      response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: searchPrompt,
        config: {
          tools: [{ googleSearch: {} }],
          temperature: 0.2,
          abortSignal: searchController.signal,
        },
      });
      groundingUsed = true;
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (groundingError: any) {
    const errorMsg = groundingError?.message || String(groundingError);
    console.warn('Google Search Grounding skipped/timed-out, continuing with deep model synthesis:', errorMsg.slice(0, 150));
    groundingUsed = false;
  }

  // Extract grounding metadata chunks if available
  if (response?.candidates?.[0]?.groundingMetadata?.groundingChunks) {
    const chunks = response.candidates[0].groundingMetadata.groundingChunks;
    if (Array.isArray(chunks)) {
      for (const chunk of chunks) {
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
            why_used: 'Authoritative grounding citation retrieved during real-time topic research.',
          });
        }
      }
    }
  }

  const searchBriefing = response?.text ? `\n\nLIVE SEARCH FINDINGS FROM WEB GROUNDING:\n${response.text.slice(0, 4000)}` : '';

  // Step 2: Synthesize structured JSON research report using PRIMARY_MODEL (with responseMimeType & schema)
  const fullResearchPrompt = `${researchPrompt}${searchBriefing}`;

  const researchSchema = {
    type: 'OBJECT' as any,
    properties: {
      research_summary: { type: 'STRING' as any },
      key_findings: { type: 'ARRAY' as any, items: { type: 'STRING' as any } },
      facts_to_verify: { type: 'ARRAY' as any, items: { type: 'STRING' as any } },
      recommended_angle: { type: 'STRING' as any },
      recommended_audience: { type: 'STRING' as any },
      recommended_outline: { type: 'ARRAY' as any, items: { type: 'STRING' as any } },
      sources: {
        type: 'ARRAY' as any,
        items: {
          type: 'OBJECT' as any,
          properties: {
            title: { type: 'STRING' as any },
            url: { type: 'STRING' as any },
            domain: { type: 'STRING' as any },
            source_type: { type: 'STRING' as any },
            snippet: { type: 'STRING' as any },
            why_used: { type: 'STRING' as any },
          },
          required: ['title', 'url', 'domain', 'source_type', 'snippet', 'why_used'],
        },
      },
    },
    required: ['research_summary', 'key_findings', 'facts_to_verify', 'recommended_angle', 'recommended_audience', 'recommended_outline', 'sources'],
  };

  try {
    modelUsed = PRIMARY_MODEL;
    response = await ai.models.generateContent({
      model: PRIMARY_MODEL,
      contents: fullResearchPrompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: researchSchema,
        temperature: 0.2,
      },
    });
  } catch (primaryErr: any) {
    console.warn('Primary model JSON generation retry with backup model:', primaryErr?.message);
    try {
      modelUsed = BACKUP_MODEL;
      response = await ai.models.generateContent({
        model: BACKUP_MODEL,
        contents: fullResearchPrompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: researchSchema,
          temperature: 0.2,
        },
      });
    } catch (finalErr: any) {
      throw new Error(`Research request failed: ${finalErr.message || 'Gemini API is temporarily unavailable.'}`);
    }
  }

  const rawText = response?.text || '';
  
  if (!rawText) {
    console.error('Gemini Research Empty Response Details:', JSON.stringify({
      finishReason: response?.candidates?.[0]?.finishReason,
      safetyRatings: response?.candidates?.[0]?.safetyRatings,
      modelUsed,
      groundingUsed
    }, null, 2));
    
    if (response?.candidates?.[0]?.finishReason === 'SAFETY') {
      throw new Error('Research was blocked by safety filters. This topic may be sensitive or restricted.');
    }
    throw new Error('Model returned an empty response during topic research.');
  }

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

  const isNormalArticle = research.content_type === 'Normal Article' || research.content_type === 'Daily News / General' || targetCategory?.slug === 'daily-life';

  const authorPersona = isNormalArticle
    ? `You are an expert investigative journalist and senior feature writer for CodeWithKakes covering daily news, business, finance, lifestyle, food, jobs, and consumer reality.`
    : `You are a senior software engineer and lead author for the CodeWithKakes publication (codewithkakes.com).`;

  const voiceRule = isNormalArticle
    ? `- Write as an objective, empathetic, and engaging journalist writing for everyday readers and consumers.
    - Focus strictly on the real-world human, financial, business, or consumer impact (e.g. why fintech apps like Chipper Cash fail users with stuck funds and withdrawal issues). Do NOT force developer or software engineering angles unless the topic is explicitly about writing code.`
    : `- Write as an experienced, authentic developer talking to fellow engineers.
    - Use natural phrasing, contractions (it's, don't, we've), and an active first-person/second-person perspective ("In our stack...", "Here is what caught us off guard...", "You've probably noticed...").`;

  const generationPrompt = `
${authorPersona}
Your mission: Write an authentic, professional, human-written blog post based on the research report below.

TOPIC: "${research.topic}"
CONTENT TYPE: ${research.content_type}
TARGET LENGTH: ${research.target_length || '400–700 words'} (STRICT REQUIREMENT: Keep the entire post between 400 and 700 words. Be concise, punchy, and straight forward. Do NOT write long-winded essays).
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

CRITICAL RULES FOR HUMAN-GRADE, PROFESSIONAL BLOG WRITING:
1. VOICE & PERSPECTIVE:
   ${voiceRule}
   - Vary sentence lengths dynamically. Use short, punchy sentences for emphasis.
2. CONCISE & STRAIGHT FORWARD:
   - Total article word count MUST be between 400 and 700 words. Cut every ounce of fluff or repetitive filler.
   - Keep paragraphs short (2 to 4 sentences maximum).
   - Get straight to the point: Open immediately with the problem, friction point, or practical reality in the very first sentence.
   - NO throat-clearing openings: NEVER start with "In today's fast-paced digital world...", "In the ever-evolving landscape...", "As software engineers, we often...", "In this blog post we will discuss...".
3. ABSOLUTE BAN ON ROBOTIC AI CLICHÉS:
   - FORBIDDEN words and phrases: "delve into", "testament to", "tapestry", "game changer", "revolutionary", "seamlessly", "unlocking the potential", "dive deep", "navigating the complexities", "plethora", "beacon of", "paradigm shift", "leverage", "furthermore", "moreover", "in conclusion", "it is worth noting", "at the end of the day".
   - NO boilerplate summary endings: Do NOT add a section titled "## Conclusion" or "## Summary" that re-summarizes prior sections. End naturally with a sharp 2-sentence practical takeaway or parting insight.
4. FORMATTING & STRUCTURE:
   - Use clean Markdown. Limit to 2 or 3 clear H2 headers (##).
   - STRICTLY NO CODE: Do NOT include code snippets, source code blocks, or programming code in the article. Keep the article purely prose, technical explanation, bullet lists, and paragraphs.
   - Highlight trade-offs and gotchas honestly.
   - Do NOT use Markdown tables (pipes and dashes | --- |). Use bullet lists or short paragraphs instead.
   - Do NOT use ASCII art or box-drawing characters.
5. SUGGESTED MEDIA (Do NOT insert fake image URLs):
   - Suggest 1 visual placement in "media_suggestions" (placement, description, alt_text, purpose).
6. INTERNAL LINK SUGGESTIONS:
   - Only suggest links to existing CodeWithKakes articles from the catalog provided above. Do NOT invent URLs. If none fit, return an empty array.
7. EDITORIAL VERIFICATION NOTES:
   - List 2 to 3 concrete items the human editor should double check before publishing.
8. SEO METADATA:
   - Professional, realistic title that sounds human (under 60 characters)
   - Punchy excerpt (1-2 sentences, max 160 characters)
   - SEO description (140-160 characters)
   - Clean lowercase slug (e.g., "ai-agents-developer-reality")
   - 3 to 5 relevant tags

Return your response strictly as a JSON object matching this schema:
{
  "title": "Compelling, Human Article Title",
  "slug": "clean-hyphenated-slug",
  "excerpt": "Concise 1-2 sentence lead summary for card previews (120-160 chars)",
  "content": "Full markdown article content with # headings, paragraphs, code blocks, lists...",
  "seo_title": "SEO Title | CodeWithKakes",
  "seo_description": "Search engine meta description",
  "category_id": "${targetCategory?.id || 'cat-general'}",
  "tags": ["AI", "Developer Tools", "Software Engineering"],
  "media_suggestions": [
    {
      "placement": "After section 1",
      "description": "Visual diagram of the workflow pipeline",
      "alt_text": "Workflow pipeline architecture diagram",
      "purpose": "Visualizes the pipeline architecture"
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
    "Confirm the cited API parameter names",
    "Verify compatibility with Node 20+"
  ]
}
`.trim();

  const articleSchema = {
    type: 'OBJECT' as any,
    properties: {
      title: { type: 'STRING' as any },
      slug: { type: 'STRING' as any },
      excerpt: { type: 'STRING' as any },
      content: { type: 'STRING' as any },
      seo_title: { type: 'STRING' as any },
      seo_description: { type: 'STRING' as any },
      category_id: { type: 'STRING' as any },
      tags: { type: 'ARRAY' as any, items: { type: 'STRING' as any } },
      media_suggestions: {
        type: 'ARRAY' as any,
        items: {
          type: 'OBJECT' as any,
          properties: {
            placement: { type: 'STRING' as any },
            description: { type: 'STRING' as any },
            alt_text: { type: 'STRING' as any },
            purpose: { type: 'STRING' as any },
          },
          required: ['placement', 'description', 'alt_text', 'purpose'],
        },
      },
      internal_link_suggestions: {
        type: 'ARRAY' as any,
        items: {
          type: 'OBJECT' as any,
          properties: {
            anchor: { type: 'STRING' as any },
            article_title: { type: 'STRING' as any },
            url: { type: 'STRING' as any },
          },
          required: ['anchor', 'article_title', 'url'],
        },
      },
      verification_notes: { type: 'ARRAY' as any, items: { type: 'STRING' as any } },
    },
    required: ['title', 'slug', 'excerpt', 'content', 'seo_title', 'seo_description', 'category_id', 'tags', 'media_suggestions', 'internal_link_suggestions', 'verification_notes'],
  };

  let response: any;
  try {
    response = await ai.models.generateContent({
      model: PRIMARY_MODEL,
      contents: generationPrompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: articleSchema,
        temperature: 0.3,
      },
    });
  } catch (err: any) {
    try {
      response = await ai.models.generateContent({
        model: BACKUP_MODEL,
        contents: generationPrompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: articleSchema,
          temperature: 0.3,
        },
      });
    } catch (finalErr: any) {
      throw new Error(`Article generation failed: ${finalErr.message || 'Gemini API is unavailable.'}`);
    }
  }

  const rawText = response?.text || '';
  
  if (!rawText) {
    console.error('Gemini Article Generation Empty Response Details:', JSON.stringify({
      finishReason: response?.candidates?.[0]?.finishReason,
      safetyRatings: response?.candidates?.[0]?.safetyRatings,
    }, null, 2));
    
    if (response?.candidates?.[0]?.finishReason === 'SAFETY') {
      throw new Error('Article generation was blocked by safety filters. The research content may be sensitive.');
    }
    throw new Error('Model returned an empty response during article generation.');
  }

  const parsed = extractJsonFromText(rawText);

  if (!parsed.title || !parsed.content) {
    throw new Error('Model generated an incomplete article (missing title or content).');
  }

  // Calculate approximate word count and reading time
  const wordCount = parsed.content.split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(wordCount / 200));
  const read_time = `${minutes} min read`;

  // Post-process content to strip forbidden Markdown tables and ASCII diagrams if model slipped
  let cleanedContent = parsed.content.trim();

  // Strip Markdown tables (| col | col |) and convert them to clean bullet points
  const lines = cleanedContent.split('\n');
  const sanitizedLines: string[] = [];
  let inTable = false;

  for (const line of lines) {
    const trimmed = line.trim();
    // Check if line is a markdown table separator (e.g. | :--- | :--- |) or table row (| a | b |)
    const isTableSeparator = /^\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?$/.test(trimmed);
    const isTableRow = /^\|(.+)\|$/.test(trimmed);

    if (isTableSeparator) {
      inTable = true;
      continue;
    }

    if (isTableRow) {
      // Convert table row columns into clean readable text
      const cells = trimmed
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c: string) => c.trim())
        .filter(Boolean);

      if (cells.length > 0) {
        if (!inTable) {
          // Table header or initial row
          inTable = true;
          sanitizedLines.push(`**${cells.join(' — ')}**`);
        } else {
          sanitizedLines.push(`- ${cells.join(': ')}`);
        }
      }
      continue;
    }

    inTable = false;
    // Strip ASCII box drawing diagrams (├──, └──, ┌──, │)
    if (/[─┌┐└┘├┤┬┴┼│▼►◄▲]{2,}/.test(line)) {
      continue;
    }
    sanitizedLines.push(line);
  }

  cleanedContent = sanitizedLines.join('\n');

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
      content: cleanedContent,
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
