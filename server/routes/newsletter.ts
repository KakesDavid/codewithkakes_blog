import { Router } from 'express';
import { relationalDb } from '../db/database.js';
import { requireAuth, requireRole, rateLimit } from '../middleware/auth.js';

export const newsletterRouter = Router();

// POST /api/newsletter
newsletterRouter.post('/', rateLimit(5, 60 * 60 * 1000), (req, res) => {
  const { email, name } = req.body;

  if (!email || typeof email !== 'string') {
    return res.status(400).json({
      success: false,
      error: 'Please provide a valid email address.',
    });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email.trim())) {
    return res.status(400).json({
      success: false,
      error: 'Please provide a valid email address.',
    });
  }

  const result = relationalDb.subscribeNewsletter(email, name);
  res.json(result);
});

// GET /api/newsletter (Protected Admin Only)
newsletterRouter.get('/', requireAuth, requireRole(['admin']), (_req, res) => {
  const subscribers = relationalDb.getSubscribers();
  res.json({
    success: true,
    count: subscribers.length,
    data: subscribers,
  });
});
