import { Router } from 'express';
import { relationalDb } from '../db/database.js';
import { requireAuth, requireRole, AuthenticatedRequest, isAuthenticatedRequest } from '../middleware/auth.js';
import { handleGenerate } from './aiContent.js';

export const articlesRouter = Router();

// POST /api/articles/generate & /api/articles/ai-generate (AI Content Generation)
articlesRouter.post('/generate', requireAuth, requireRole(['admin', 'author']), handleGenerate);
articlesRouter.post('/ai-generate', requireAuth, requireRole(['admin', 'author']), handleGenerate);

// GET /api/articles (Public & Admin list)
articlesRouter.get('/', async (req, res) => {
  const { category, tag, search, status, featured, sort_by, limit, offset } = req.query;

  // Public queries only ever receive published articles. Drafts require a verified login.
  let targetStatus: 'draft' | 'published' | 'all' = 'published';
  if ((status === 'draft' || status === 'all') && (await isAuthenticatedRequest(req))) {
    targetStatus = status;
  }

  const result = relationalDb.getArticles({
    category_slug: category as string | undefined,
    tag_slug: tag as string | undefined,
    search: search as string | undefined,
    status: targetStatus,
    is_featured: featured !== undefined ? featured === 'true' : undefined,
    sort_by: (sort_by as 'published_at' | 'views' | 'created_at') || 'published_at',
    limit: limit ? parseInt(limit as string, 10) : undefined,
    offset: offset ? parseInt(offset as string, 10) : undefined,
  });

  res.json({
    success: true,
    total: result.total,
    count: result.articles.length,
    data: result.articles,
  });
});

// GET /api/articles/:slug (Public Single Article)
articlesRouter.get('/:slug', async (req, res) => {
  const { slug } = req.params;
  // Draft previews only for verified logins (a bare "Bearer x" header is no longer enough)
  const isInternalCheck = req.headers.authorization ? await isAuthenticatedRequest(req) : false;

  const article = relationalDb.getArticleBySlug(slug, isInternalCheck);
  if (!article) {
    return res.status(404).json({
      success: false,
      error: 'Article not found or has not been published yet.',
    });
  }

  res.json({
    success: true,
    data: article,
  });
});

// POST /api/articles (Create Article - Protected)
articlesRouter.post('/', requireAuth, requireRole(['admin', 'author']), (req: AuthenticatedRequest, res) => {
  const {
    title,
    slug,
    excerpt,
    content,
    featured_image,
    category_id,
    status,
    is_featured,
    seo_title,
    seo_description,
    tags,
    blocks,
  } = req.body;

  if (!title || !content || !category_id) {
    return res.status(400).json({
      success: false,
      error: 'Title, content, and category are required.',
    });
  }

  try {
    const article = relationalDb.createArticle({
      title,
      slug,
      excerpt,
      content,
      featured_image,
      category_id,
      author_id: req.user!.id,
      status: status === 'draft' ? 'draft' : 'published',
      is_featured: Boolean(is_featured),
      seo_title,
      seo_description,
      tags: Array.isArray(tags) ? tags : [],
      blocks: Array.isArray(blocks) ? blocks : undefined,
    });

    res.status(201).json({
      success: true,
      message: article.status === 'published' ? 'Article published successfully!' : 'Draft saved successfully!',
      data: article,
    });
  } catch (err: any) {
    res.status(400).json({
      success: false,
      error: err.message || 'Failed to create article.',
    });
  }
});

// PUT /api/articles/:id (Update Article - Protected)
articlesRouter.put('/:id', requireAuth, requireRole(['admin', 'author']), (req: AuthenticatedRequest, res) => {
  const { id } = req.params;

  try {
    const updated = relationalDb.updateArticle(id, req.body);
    if (!updated) {
      return res.status(404).json({
        success: false,
        error: 'Article not found to update.',
      });
    }

    res.json({
      success: true,
      message: 'Article updated successfully.',
      data: updated,
    });
  } catch (err: any) {
    res.status(400).json({
      success: false,
      error: err.message || 'Failed to update article.',
    });
  }
});

// DELETE /api/articles/:id (Delete Article - Protected Admin Only)
articlesRouter.delete('/:id', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const deleted = relationalDb.deleteArticle(id);

  if (!deleted) {
    return res.status(404).json({
      success: false,
      error: 'Article not found.',
    });
  }

  res.json({
    success: true,
    message: 'Article permanently deleted.',
  });
});

// POST /api/articles/:slug/view (Phase 11: View tracking)
articlesRouter.post('/:slug/view', (req, res) => {
  const { slug } = req.params;
  const clientIp = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'client') as string;
  const userAgent = req.headers['user-agent'] || 'browser';
  const fingerprint = `${clientIp}-${userAgent.substring(0, 32)}`;

  const views = relationalDb.incrementArticleViews(slug, fingerprint);
  res.json({
    success: true,
    views,
  });
});
