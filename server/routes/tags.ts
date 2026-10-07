import { Router } from 'express';
import { relationalDb } from '../db/database.js';

export const tagsRouter = Router();

// GET /api/tags
tagsRouter.get('/', (_req, res) => {
  const tags = relationalDb.getTags();
  res.json({
    success: true,
    data: tags,
  });
});
