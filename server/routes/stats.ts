import { Router } from 'express';
import { relationalDb } from '../db/database.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const statsRouter = Router();

// GET /api/admin/stats (Protected)
statsRouter.get('/', requireAuth, requireRole(['admin', 'author']), (_req, res) => {
  const stats = relationalDb.getDashboardStats();
  res.json({
    success: true,
    data: stats,
  });
});
