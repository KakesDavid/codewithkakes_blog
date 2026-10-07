import { Router } from 'express';
import { relationalDb } from '../db/database.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const analyticsRouter = Router();

// POST /api/analytics/pageview (Public - records anonymous pageview when user consented)
analyticsRouter.post('/pageview', (req, res) => {
  const { path, article_slug, session_id, referrer } = req.body;

  if (!path || !session_id) {
    return res.status(400).json({
      success: false,
      error: 'path and session_id are required.',
    });
  }

  relationalDb.recordPageView({
    path: String(path).substring(0, 500),
    article_slug: article_slug ? String(article_slug).substring(0, 200) : undefined,
    session_id: String(session_id).substring(0, 128),
    referrer: referrer ? String(referrer).substring(0, 1000) : undefined,
  });

  res.json({
    success: true,
    message: 'Page view recorded.',
  });
});

// GET /api/analytics/summary (Protected Admin & Authors)
analyticsRouter.get('/summary', requireAuth, requireRole(['admin', 'author']), (_req, res) => {
  const summary = relationalDb.getAnalyticsSummary();
  res.json({
    success: true,
    data: summary,
  });
});
