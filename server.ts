import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { authRouter } from './server/routes/auth.js';
import { articlesRouter } from './server/routes/articles.js';
import { categoriesRouter } from './server/routes/categories.js';
import { tagsRouter } from './server/routes/tags.js';
import { newsletterRouter } from './server/routes/newsletter.js';
import { statsRouter } from './server/routes/stats.js';
import { mediaRouter } from './server/routes/media.js';
import { analyticsRouter } from './server/routes/analytics.js';
import { relationalDb } from './server/db/database.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const APP_URL = process.env.APP_URL || `http://localhost:${PORT}`;

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// --- API ROUTES ---
app.use('/api/auth', authRouter);
app.use('/api/articles', articlesRouter);
app.use('/api/categories', categoriesRouter);
app.use('/api/tags', tagsRouter);
app.use('/api/newsletter', newsletterRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/admin/stats', statsRouter);
app.use('/api/admin/media', mediaRouter);

// --- DYNAMIC SITEMAP (Phase 12: ONLY published articles and categories, NO drafts) ---
app.get('/sitemap.xml', (_req, res) => {
  const { articles } = relationalDb.getArticles({ status: 'published' });
  const categories = relationalDb.getCategories();
  const baseUrl = APP_URL.replace(/\/$/, '');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
${categories
  .map(
    (cat) => `  <url>
    <loc>${baseUrl}/category/${cat.slug}</loc>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`
  )
  .join('\n')}
${articles
  .map((art) => {
    const lastMod = art.updated_at ? art.updated_at.split('T')[0] : '2026-10-06';
    return `  <url>
    <loc>${baseUrl}/blog/${art.slug}</loc>
    <lastmod>${lastMod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.9</priority>
  </url>`;
  })
  .join('\n')}
</urlset>`;

  res.header('Content-Type', 'application/xml');
  res.send(xml);
});

// --- DYNAMIC ROBOTS.TXT (Phase 12) ---
app.get('/robots.txt', (_req, res) => {
  const baseUrl = APP_URL.replace(/\/$/, '');
  const txt = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    '',
    `Sitemap: ${baseUrl}/sitemap.xml`,
    '',
  ].join('\n');
  res.header('Content-Type', 'text/plain');
  res.send(txt);
});

// --- Global Error Handler (Phase 17) ---
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled server error:', err);
  res.status(err.status || 500).json({
    success: false,
    error: err.message || 'An unexpected internal server error occurred.',
  });
});

// --- VITE MIDDLEWARE INTEGRATION ---
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CodeWithKakes publication server running on port ${PORT}`);
  });
}

startServer();
