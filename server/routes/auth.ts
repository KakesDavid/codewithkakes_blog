import { Router } from 'express';
import { relationalDb } from '../db/database.js';
import { comparePassword, generateToken, requireAuth, AuthenticatedRequest, rateLimit } from '../middleware/auth.js';

export const authRouter = Router();

// POST /api/auth/login
authRouter.post('/login', rateLimit(10, 15 * 60 * 1000), (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      success: false,
      error: 'Please provide both email and password.',
    });
  }

  const user = relationalDb.findUserByEmail(String(email).toLowerCase().trim());
  if (!user) {
    return res.status(401).json({
      success: false,
      error: 'Invalid email or password credentials.',
    });
  }

  const isMatch = comparePassword(password, user.password_hash);
  if (!isMatch) {
    return res.status(401).json({
      success: false,
      error: 'Invalid email or password credentials.',
    });
  }

  const token = generateToken(user);
  const { password_hash, ...safeUser } = user;

  res.json({
    success: true,
    data: {
      token,
      user: safeUser,
    },
  });
});

// GET /api/auth/me
authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({
    success: true,
    data: req.user,
  });
});

// POST /api/auth/logout
authRouter.post('/logout', (_req, res) => {
  res.json({
    success: true,
    message: 'Logged out successfully.',
  });
});
