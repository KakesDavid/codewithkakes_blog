import { Router } from 'express';
import { relationalDb } from '../db/database.js';
import { requireAuth, requireRole, AuthenticatedRequest, isAuthenticatedRequest } from '../middleware/auth.js';
import { handleGenerate } from './aiContent.js';
import {
  getTrendingFromFirestore,
  rankTrending,
  recordViewInFirestore,
  isDuplicateView,
  isProbablyBot,
  resetAllViewsInFirestore,
} from '../services/viewTracking.js';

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

// GET /api/articles/trending — ranked by real reader views over the last 7 days
articlesRouter.get('/trending', async (req, res) => {
  const limit = Math.min(10, Math.max(1, parseInt(String(req.query.limit || '5'), 10) || 5));
  try {
    const fromFirestore = await getTrendingFromFirestore(limit);
    if (fromFirestore) {
      res.set('Cache-Control', 'public, max-age=120');
      return res.json({ success: true, source: 'firestore', data: fromFirestore });
    }
  } catch (err) {
    console.warn('[trending] Firestore unavailable, using local data:', (err as Error).message);
  }
  const local = relationalDb.getArticles({ status: 'published' }).articles as any[];
  res.json({ success: true, source: 'local', data: rankTrending(local, limit) });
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

// POST /api/articles/views/reset — admin only: clears old demo view numbers
articlesRouter.post('/views/reset', requireAuth, requireRole(['admin']), async (_req, res) => {
  const count = await resetAllViewsInFirestore().catch(() => null);
  relationalDb.getArticles({ status: 'all' }).articles.forEach((a: any) => (a.views = 0));
  res.json({ success: true, reset: count ?? 0 });
});

// POST /api/articles/:slug/view — counted on the server (one view per reader per 30 min, bots ignored)
articlesRouter.post('/:slug/view', async (req, res) => {
  const { slug } = req.params;
  const userAgent = String(req.headers['user-agent'] || '');
  const clientIp = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'client').split(',')[0].trim();
  const fingerprint = `${clientIp}-${userAgent.substring(0, 64)}`;

  if (!/^[a-z0-9-]{1,160}$/i.test(slug) || isProbablyBot(userAgent)) {
    return res.json({ success: true, counted: false, views: 0 });
  }
  if (isDuplicateView(fingerprint, slug)) {
    return res.json({ success: true, counted: false, views: 0 });
  }
  try {
    const views = await recordViewInFirestore(slug);
    if (views !== null) return res.json({ success: true, counted: views > 0, views });
  } catch (err) {
    console.warn('[views] Firestore write failed, using local data:', (err as Error).message);
  }
  const views = relationalDb.incrementArticleViews(slug, fingerprint);
  res.json({ success: true, counted: true, views });
});
