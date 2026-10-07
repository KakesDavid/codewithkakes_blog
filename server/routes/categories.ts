import { Router } from 'express';
import { relationalDb } from '../db/database.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const categoriesRouter = Router();

// GET /api/categories
categoriesRouter.get('/', (_req, res) => {
  const categories = relationalDb.getCategories();
  const { articles } = relationalDb.getArticles({ status: 'published' });

  // Enrich with article counts
  const enriched = categories.map((cat) => ({
    ...cat,
    count: articles.filter((a) => a.category_id === cat.id).length,
  }));

  res.json({
    success: true,
    data: enriched,
  });
});

// POST /api/categories (Admin Only)
categoriesRouter.post('/', requireAuth, requireRole(['admin']), (req, res) => {
  const { name, description } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({
      success: false,
      error: 'Category name is required.',
    });
  }

  try {
    const category = relationalDb.createCategory(name, description || '');
    res.status(201).json({
      success: true,
      data: category,
    });
  } catch (err: any) {
    res.status(400).json({
      success: false,
      error: err.message || 'Failed to create category.',
    });
  }
});
