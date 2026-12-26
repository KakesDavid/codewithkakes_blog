import { Router } from 'express';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/auth.js';
import { relationalDb } from '../db/database.js';
import { performTopicResearch, generateArticleFromResearch } from '../services/geminiService.js';
import { AiContentType, AiTargetLength, AiResearchDepth } from '../../src/types/aiContent.js';

export const aiContentRouter = Router();

// Rate limiting / concurrency lock in memory to prevent double-clicking
const activeJobs = new Set<string>();

/**
 * Core Handler: Research Topic
 */
export async function handleResearch(req: AuthenticatedRequest, res: any) {
  const {
    topic,
    contentType = 'Technology Explainer',
    targetLength = '1,500–2,500 words',
    researchDepth = 'Standard',
    categoryId,
    additionalInstructions,
  } = req.body || {};

  if (!topic || typeof topic !== 'string' || !topic.trim()) {
    return res.status(400).json({
      success: false,
      error: 'Please enter a valid topic or article idea to begin research.',
    });
  }

  const userId = req.user?.id || 'admin';
  const lockKey = `research:${userId}`;
  if (activeJobs.has(lockKey)) {
    return res.status(429).json({
      success: false,
      error: 'A research request is already in progress. Please wait for it to complete.',
    });
  }

  activeJobs.add(lockKey);

  try {
    const categories = relationalDb.getCategories();
    const targetCategory = categories.find((c) => c.id === categoryId || c.slug === categoryId) || categories[0];

    const result = await performTopicResearch({
      topic: topic.trim(),
      contentType: contentType as AiContentType,
      targetLength: targetLength as AiTargetLength,
      researchDepth: researchDepth as AiResearchDepth,
      categoryId: targetCategory?.id || 'cat-general',
      categoryName: targetCategory?.name,
      additionalInstructions: additionalInstructions?.trim() || undefined,
    });

    // Save research session to database (Requirement 28: Save research even if article generation fails later)
    const session = relationalDb.createResearchSession({
      ...result.report,
      status: 'research_completed',
    });

    return res.json({
      success: true,
      data: session,
    });
  } catch (err: any) {
    console.error('AI Research Error:', err);
    return res.status(500).json({
      success: false,
      error: err.message || 'Topic research could not be completed. Please try again.',
    });
  } finally {
    activeJobs.delete(lockKey);
  }
}

/**
 * Core Handler: Generate Article Draft
 * Supports both:
 * 1) Generating from an existing researchId or research object
 * 2) Direct 1-step generation from a topic (auto-executes research then draft)
 */
export async function handleGenerate(req: AuthenticatedRequest, res: any) {
  const {
    researchId,
    research,
    topic,
    prompt,
    contentType = 'Technology Explainer',
    targetLength = '1,500–2,500 words',
    researchDepth = 'Standard',
    categoryId,
    additionalInstructions,
  } = req.body || {};

  let researchReport = research;
  if (!researchReport && researchId) {
    researchReport = relationalDb.getResearchSession(researchId);
  }

  const effectiveTopic = topic || prompt || (typeof req.body === 'string' ? req.body : undefined);

  // If no research report provided but topic is given, auto-research and generate seamlessly
  if ((!researchReport || !researchReport.research_summary) && effectiveTopic && typeof effectiveTopic === 'string' && effectiveTopic.trim()) {
    try {
      const categories = relationalDb.getCategories();
      const targetCategory = categories.find((c) => c.id === categoryId || c.slug === categoryId) || categories[0];

      const researchResult = await performTopicResearch({
        topic: effectiveTopic.trim(),
        contentType: contentType as AiContentType,
        targetLength: targetLength as AiTargetLength,
        researchDepth: researchDepth as AiResearchDepth,
        categoryId: targetCategory?.id || 'cat-general',
        categoryName: targetCategory?.name,
        additionalInstructions: additionalInstructions?.trim() || undefined,
      });

      researchReport = relationalDb.createResearchSession({
        ...researchResult.report,
        status: 'research_completed',
      });
    } catch (rErr: any) {
      console.error('Auto-research stage failed:', rErr);
      return res.status(500).json({
        success: false,
        error: `Could not research topic: ${rErr.message || 'Unknown error'}`,
      });
    }
  }

  if (!researchReport || !researchReport.research_summary) {
    return res.status(400).json({
      success: false,
      error: 'A valid research report or article topic is required to generate the article draft.',
    });
  }

  const userId = req.user?.id || 'admin';
  const lockKey = `generate:${userId}`;
  if (activeJobs.has(lockKey)) {
    return res.status(429).json({
      success: false,
      error: 'An article generation task is currently in progress. Please wait.',
    });
  }

  activeJobs.add(lockKey);

  try {
    // 1. Mark research session as generating
    if (researchReport.id) {
      relationalDb.updateResearchSession(researchReport.id, { status: 'generating' });
    }

    // 2. Fetch existing published articles to give context for real internal link suggestions
    const { articles: publishedArticles } = relationalDb.getArticles({ status: 'published', limit: 25 });
    const existingCatalog = publishedArticles.map((a) => ({
      title: a.title,
      slug: a.slug,
      category_name: a.category?.name,
    }));

    const categories = relationalDb.getCategories();
    const tags = relationalDb.getTags();

    // 3. Call Gemini article generation
    const result = await generateArticleFromResearch({
      research: researchReport,
      existingArticles: existingCatalog,
      categories,
      availableTags: tags,
    });

    const generated = result.article;

    // 4. Save article into database strictly as a DRAFT (Requirement 13 & 36: Never automatically publish)
    const authorId = req.user?.id || 'usr-default';
    const draftArticle = relationalDb.createArticle({
      title: generated.title,
      slug: generated.slug,
      excerpt: generated.excerpt,
      content: generated.content,
      category_id: generated.category_id,
      author_id: authorId,
      status: 'draft', // MUST BE DRAFT
      is_featured: false,
      seo_title: generated.seo_title,
      seo_description: generated.seo_description,
      read_time: generated.read_time,
      tags: generated.tags,
      research_id: researchReport.id,
      research_summary: researchReport.research_summary,
      research_sources: researchReport.sources,
      verification_notes: generated.verification_notes,
      media_suggestions: generated.media_suggestions,
      internal_link_suggestions: generated.internal_link_suggestions,
      ai_metadata: {
        model_used: researchReport.model_used,
        grounding_used: researchReport.grounding_used,
        researched_at: researchReport.researched_at,
        generated_at: new Date().toISOString(),
      },
    });

    // 5. Update research session with draft article reference
    if (researchReport.id) {
      relationalDb.updateResearchSession(researchReport.id, {
        status: 'draft_created',
        article_id: draftArticle.id,
      });
    }

    return res.json({
      success: true,
      message: 'Article draft created successfully. Saved with status "draft".',
      data: {
        article: draftArticle,
        generated: {
          ...generated,
          article_id: draftArticle.id,
        },
      },
    });
  } catch (err: any) {
    console.error('AI Article Generation Error:', err);
    if (researchReport.id) {
      relationalDb.updateResearchSession(researchReport.id, { status: 'failed' });
    }
    return res.status(500).json({
      success: false,
      error: err.message || 'Article generation failed. You can retry generation with the existing research.',
    });
  } finally {
    activeJobs.delete(lockKey);
  }
}

/**
 * List past research sessions
 */
export function handleGetSessions(_req: AuthenticatedRequest, res: any) {
  const sessions = relationalDb.getResearchSessions();
  return res.json({
    success: true,
    data: sessions,
  });
}

/**
 * Get single research session
 */
export function handleGetSessionById(req: AuthenticatedRequest, res: any) {
  const session = relationalDb.getResearchSession(req.params.id);
  if (!session) {
    return res.status(404).json({
      success: false,
      error: 'Research session not found.',
    });
  }
  return res.json({
    success: true,
    data: session,
  });
}

/**
 * Delete single research session
 */
export function handleDeleteSession(req: AuthenticatedRequest, res: any) {
  const ok = relationalDb.deleteResearchSession(req.params.id);
  if (!ok) {
    return res.status(404).json({
      success: false,
      error: 'Research session not found.',
    });
  }
  return res.json({
    success: true,
    message: 'Research session removed.',
  });
}

/**
 * AI Service Health Check
 */
export function handleGetStatus(_req: any, res: any) {
  const hasKey = Boolean(process.env.GEMINI_KEY || process.env.GEMINI_API_KEY);
  return res.json({
    success: true,
    status: 'ready',
    model: 'gemini-flash-latest',
    grounding: true,
    configured: hasKey,
  });
}

// =========================================================================
// ROUTER BINDINGS (Supporting all common path aliases to prevent 404 errors)
// =========================================================================

/**
 * Core Handler: Generate Image (Placeholder / Future enhancement)
 */
export async function handleGenerateImage(req: AuthenticatedRequest, res: any) {
  const { prompt } = req.body || {};
  if (!prompt) {
    return res.status(400).json({
      success: false,
      error: 'Please provide an image description (prompt) to generate an image.',
    });
  }

  // Future enhancement: Integrate with Imagen or similar
  return res.status(501).json({
    success: false,
    error: 'AI Image generation is currently in development. Please upload custom images via the Media tab.',
  });
}

// POST /research & /ai-research
aiContentRouter.post('/research', requireAuth, requireRole(['admin']), handleResearch);
aiContentRouter.post('/ai-research', requireAuth, requireRole(['admin']), handleResearch);

// POST /generate, /generate-content, /article
aiContentRouter.post('/generate', requireAuth, requireRole(['admin']), handleGenerate);
aiContentRouter.post('/generate-content', requireAuth, requireRole(['admin']), handleGenerate);
aiContentRouter.post('/generate-image', requireAuth, requireRole(['admin']), handleGenerateImage);
aiContentRouter.post('/image', requireAuth, requireRole(['admin']), handleGenerateImage);
aiContentRouter.post('/article', requireAuth, requireRole(['admin']), handleGenerate);

// POST / (Root POST on the mounted router: inspect body to route appropriately)
aiContentRouter.post('/', requireAuth, requireRole(['admin']), (req, res) => {
  if (req.body?.action === 'research') {
    return handleResearch(req, res);
  }
  if (req.body?.action === 'generate-image' || req.body?.action === 'image') {
    return handleGenerateImage(req, res);
  }
  return handleGenerate(req, res);
});

// GET /status
aiContentRouter.get('/status', handleGetStatus);

// GET /sessions, /history, / (Root GET lists sessions)
aiContentRouter.get('/sessions', requireAuth, requireRole(['admin']), handleGetSessions);
aiContentRouter.get('/history', requireAuth, requireRole(['admin']), handleGetSessions);
aiContentRouter.get('/', requireAuth, requireRole(['admin']), handleGetSessions);

// GET /sessions/:id & /:id (Only if starts with rs-)
aiContentRouter.get('/sessions/:id', requireAuth, requireRole(['admin']), handleGetSessionById);
aiContentRouter.delete('/sessions/:id', requireAuth, requireRole(['admin']), handleDeleteSession);

aiContentRouter.get('/:id', requireAuth, requireRole(['admin']), (req, res, next) => {
  if (req.params.id && req.params.id.startsWith('rs-')) {
    return handleGetSessionById(req, res);
  }
  return next();
});

aiContentRouter.delete('/:id', requireAuth, requireRole(['admin']), (req, res, next) => {
  if (req.params.id && req.params.id.startsWith('rs-')) {
    return handleDeleteSession(req, res);
  }
  return next();
});
