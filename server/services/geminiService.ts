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
 * Model selection: gemini-3.8-flash, falling back to gemini-3.5-flash
 */
const PRIMARY_MODEL = 'gemini-3.8-flash';
const BACKUP_MODEL = 'gemini-3.5-flash';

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
    // Grounded web search needs time; 7s was killing almost every search.
    const timeoutId = setTimeout(() => searchController.abort(), 60000);

    const searchPrompt = `Research current, authoritative technical information and real-world developments on: "${topic.trim()}".
Category: ${categoryName || categoryId}. ${additionalInstructions ? `Notes: ${additionalInstructions}` : ''}
Provide a detailed, factual briefing: what it is, what changed recently (with dates), concrete numbers, prices, version names, step-by-step specifics, common problems people search for, and what real users say. Cite sources.`;

    try {
      response = await ai.models.generateContent({
        // gemini-2.5-flash was retired on Oct 20, 2026, so web research silently failed
        // and articles were written from the model's memory alone.
        model: PRIMARY_MODEL,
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
    console.warn('Google Search Grounding failed, continuing WITHOUT live sources (facts must be verified):', errorMsg.slice(0, 300));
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

  const searchBriefing = response?.text ? `\n\nLIVE SEARCH FINDINGS FROM WEB GROUNDING:\n${response.text.slice(0, 15000)}` : '';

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

  const targetLength = research.target_length && research.target_length !== 'Custom' ? research.target_length : '1,500–2,500 words';
  const codeFriendlyTypes = ['Tutorial', 'How-To Guide', 'Developer Resource', 'Beginner Guide', 'Technology Explainer', 'Comparison', 'Product/Tool Analysis'];
  const allowCode = !isNormalArticle && codeFriendlyTypes.includes(research.content_type);
  const allowTables = ['Comparison', 'Product/Tool Analysis', 'Developer Resource', 'Industry Report'].includes(research.content_type);

  const generationPrompt = `
${authorPersona}
Write a genuinely useful, search-friendly blog post that a reader would bookmark and share, based on the research report below.

TOPIC: "${research.topic}"
CONTENT TYPE: ${research.content_type}
TARGET LENGTH: ${targetLength}. Reach the target with substance (steps, examples, numbers, mistakes to avoid), never with filler.
PRIMARY CATEGORY: ${targetCategory?.name || 'Technology'} (${targetCategory?.id})
AVAILABLE CATEGORIES: ${categoryNames}
${research.additional_instructions ? `EDITORIAL INSTRUCTIONS FROM THE EDITOR (follow these first): ${research.additional_instructions}` : ''}

RESEARCH REPORT INPUT:
- Research Summary: ${research.research_summary}
- Key Findings:
${research.key_findings.map((f, i) => `  ${i + 1}. ${f}`).join('\n')}
- Facts the editor must verify:
${(research.facts_to_verify || []).map((f) => `  - ${f}`).join('\n')}
- Recommended Angle: ${research.recommended_angle}
- Recommended Audience: ${research.recommended_audience}
- Recommended Outline:
${research.recommended_outline.map((o) => `  - ${o}`).join('\n')}
- Sources:
${research.sources.map((s) => `  - ${s.title} (${s.domain}): ${s.url}${s.snippet ? ` — ${s.snippet}` : ''}`).join('\n')}

CATALOG OF EXISTING CODEWITHKAKES ARTICLES (FOR INTERNAL LINKING ONLY):
${existingCatalogContext}

WRITING RULES:
1. ACCURACY FIRST
   - Use only facts supported by the research above. Never invent statistics, prices, quotes, release dates, version numbers or people.
   - If a detail is uncertain, write around it and add it to "verification_notes".
   - Mention the source name inline when you state a specific fact ("according to the AWS docs...").
2. SEARCH INTENT
   - Answer the main question the title promises within the first 2-3 sentences.
   - Use the main keyword naturally in the title, the first paragraph and at least one H2.
   - Structure with 4-7 descriptive H2 (##) sections and H3 (###) where useful. Headings should read like questions or clear promises.
   - End with a short "## FAQ" section of 3-5 real questions people search for, each answered in 2-4 sentences.
3. VOICE
   ${voiceRule}
   - Vary sentence length. Short paragraphs (1-4 sentences). Use bullet lists and numbered steps where they help.
   - No throat-clearing openings ("In today's fast-paced world...", "In this blog post we will...").
   - Avoid AI clichés: "delve", "testament to", "tapestry", "game changer", "revolutionary", "seamlessly", "unlock the potential", "dive deep", "navigating the complexities", "plethora", "paradigm shift", "in conclusion", "it is worth noting".
4. FORMAT
   - Clean Markdown only.
   ${allowCode ? '- Include real, working code examples in fenced code blocks with a language tag (```bash, ```python, ```ts...) wherever the reader needs to type something. Explain each block in one or two sentences.' : '- Do not include source code; this is a non-technical article.'}
   ${allowTables ? '- Use one Markdown comparison table where it genuinely helps the reader compare options.' : '- Do not use Markdown tables.'}
   - No ASCII art or box-drawing diagrams.
   - Finish with a practical next step for the reader, not a recap titled "Conclusion".
5. MEDIA: suggest 1-3 visuals in "media_suggestions" (no fake image URLs).
6. INTERNAL LINKS: only to articles from the catalog above; empty array if none fit. Never invent URLs.
7. VERIFICATION NOTES: 3-5 concrete things the editor must double check before publishing.
8. SEO METADATA:
   - Title under 60 characters, specific and human, containing the main keyword
   - Excerpt: 1-2 sentences, max 160 characters
   - SEO description: 140-160 characters, includes the main keyword and a reason to click
   - Lowercase hyphenated slug of 3-6 words
   - 3 to 6 relevant tags

Return ONLY a JSON object matching this schema:
{
  "title": "Specific, Human Article Title",
  "slug": "clean-hyphenated-slug",
  "excerpt": "1-2 sentence summary for cards (120-160 chars)",
  "content": "Full markdown article body",
  "seo_title": "SEO Title | CodeWithKakes",
  "seo_description": "Search engine meta description",
  "category_id": "${targetCategory?.id || 'cat-general'}",
  "tags": ["Tag One", "Tag Two"],
  "media_suggestions": [{ "placement": "", "description": "", "alt_text": "", "purpose": "" }],
  "internal_link_suggestions": [{ "anchor": "", "article_title": "", "url": "/blog/existing-slug" }],
  "verification_notes": ["..."]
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
        temperature: 0.7,
        maxOutputTokens: 16384,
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
          temperature: 0.7,
          maxOutputTokens: 16384,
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
    const isTableSeparator = !allowTables && /^\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?$/.test(trimmed);
    const isTableRow = !allowTables && /^\|(.+)\|$/.test(trimmed);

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
