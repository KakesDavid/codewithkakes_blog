import express from 'express';
import path from 'path';
import fs from 'fs';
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
import { aiContentRouter } from './server/routes/aiContent.js';
import { adsRouter } from './server/routes/ads.js';
import { relationalDb } from './server/db/database.js';
import { runScheduledAssetCleanup } from './server/services/cloudinaryCleanup.js';
import { getServerBaseUrl, renderPageSeo, getSitemapArticles } from './server/seo/serverSeo.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Basic security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// Media uploads send base64 images, so keep a moderate limit (was 50mb)
app.use(express.json({ limit: '12mb' }));
app.use(express.urlencoded({ limit: '1mb', extended: true }));

// --- ADS.TXT (required by Google AdSense) ---
app.get('/ads.txt', (_req, res) => {
  const client = (process.env.ADSENSE_CLIENT || '').trim();
  const pub = client.replace(/^ca-/, '');
  res.type('text/plain');
  if (!/^pub-\d{10,20}$/.test(pub)) {
    return res.status(404).send('# ads.txt: set ADSENSE_CLIENT=ca-pub-XXXXXXXXXXXXXXXX on the server\n');
  }
  res.send(`google.com, ${pub}, DIRECT, f08c47fec0942fa0\n`);
});

// --- STATIC ASSET SERVING (Ensures ads and uploaded media images resolve reliably in both dev & prod) ---
const publicDir = path.resolve(__dirname, 'public');
const srcAssetsImagesDir = path.resolve(__dirname, 'src/assets/images');
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir));
}
if (fs.existsSync(srcAssetsImagesDir)) {
  app.use('/src/assets/images', express.static(srcAssetsImagesDir));
  app.use('/assets/images', express.static(srcAssetsImagesDir));
  app.use('/images', express.static(srcAssetsImagesDir));
}

// --- API ROUTES ---
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});
app.use('/api/auth', authRouter);
app.use('/api/articles', articlesRouter);
app.use('/api/categories', categoriesRouter);
app.use('/api/tags', tagsRouter);
app.use('/api/newsletter', newsletterRouter);
app.use('/api/analytics', analyticsRouter);

// Admin Specific Routes
app.use('/api/admin/stats', statsRouter);

// Media & Upload Routes (Explicitly registered to ensure reliability)
app.use('/api/media', mediaRouter);
app.use('/api/admin/media', mediaRouter);
app.use('/api/upload', mediaRouter);
app.use('/api/admin/upload', mediaRouter);
app.use('/api/media-upload', mediaRouter);
app.use('/api/images', mediaRouter);

// AI Content Studio Routes (Explicitly registered to ensure reliability)
app.use('/api/ai-content', aiContentRouter);
app.use('/api/admin/ai-content', aiContentRouter);
app.use('/api/ai', aiContentRouter);
app.use('/api/admin/ai', aiContentRouter);
app.use('/api/generate', aiContentRouter);
app.use('/api/admin/generate', aiContentRouter);
app.use('/api/generate-content', aiContentRouter);
app.use('/api/admin/generate-content', aiContentRouter);

// Ads Management & Ad Serving Routes
app.use('/api/ads', adsRouter);
app.use('/api/admin/ads', adsRouter);

// --- DYNAMIC SITEMAP (Published articles and valid categories ONLY, NO drafts) ---
app.get('/sitemap.xml', async (_req, res) => {
  const articles = await getSitemapArticles();
  const categories = relationalDb.getCategories();
  const baseUrl = getServerBaseUrl();

  // Include categories that have published articles
  const activeCategories = categories.filter((cat) => articles.some((a) => a.category_slug === cat.slug));

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${baseUrl}/about</loc>
    <changefreq>monthly</changefreq>
    <priority>0.6</priority>
  </url>
${activeCategories
  .map(
    (cat) => `  <url>
    <loc>${baseUrl}/category/${cat.slug}</loc>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`
  )
  .join('\n')}
${articles
  .map((art) => `  <url>
    <loc>${baseUrl}/blog/${encodeURIComponent(art.slug)}</loc>${art.lastmod ? `
    <lastmod>${art.lastmod}</lastmod>` : ''}
    <changefreq>monthly</changefreq>
    <priority>0.9</priority>
  </url>`)
  .join('\n')}
</urlset>`;

  res.header('Content-Type', 'application/xml');
  res.send(xml);
});

// --- DYNAMIC ROBOTS.TXT ---
app.get('/robots.txt', (_req, res) => {
  const baseUrl = getServerBaseUrl();
  const txt = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /admin/',
    'Disallow: /api/',
    '',
    `Sitemap: ${baseUrl}/sitemap.xml`,
    '',
  ].join('\n');
  res.header('Content-Type', 'text/plain');
  res.send(txt);
});

// --- API 404 Catch-All ---
app.all('/api/*', (req, res) => {
  console.warn(`[404 NOT FOUND] Unmatched API Route: ${req.method} ${req.originalUrl}`);
  res.status(404).json({
    success: false,
    error: `API route not found: ${req.method} ${req.originalUrl}`,
  });
});

// --- Global Error Handler ---
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled server error:', err);
  res.status(err.status || 500).json({
    success: false,
    error:
      process.env.NODE_ENV === 'production'
        ? 'An unexpected internal server error occurred.'
        : err.message || 'An unexpected internal server error occurred.',
  });
});

// --- VITE & HTML SERVER-SIDE SEO INTERCEPTOR ---
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    // Mount Vite's middleware FIRST so static assets, HMR, and module transforms are handled cleanly by Vite
    app.use(vite.middlewares);

    // HTML fallback with Server-Side Meta Injection for Dev/Social Crawlers
    app.use('*', async (req, res, next) => {
      if (req.method !== 'GET') return next();
      // Never intercept image/media extensions with HTML template
      const ext = path.extname(req.path).toLowerCase();
      if (['.jpg', '.jpeg', '.png', '.gif', '.svg', '.webp', '.ico', '.css', '.js', '.map', '.woff', '.woff2'].includes(ext)) {
        return next();
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        if (fs.existsSync(indexPath)) {
          const rawTemplate = fs.readFileSync(indexPath, 'utf-8');
          const viteTransformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
          const { html, statusCode } = await renderPageSeo(viteTransformed, req.path);
          res.status(statusCode).set({ 'Content-Type': 'text/html' }).end(html);
          return;
        }
      } catch (e) {
        console.error('Error rendering dev server HTML SEO:', e);
        if (e instanceof Error) {
          vite.ssrFixStacktrace(e);
        }
        next(e);
      }
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const indexPath = path.resolve(distPath, 'index.html');

    app.use(express.static(distPath, { index: false }));

    app.get('*', async (req, res, next) => {
      const ext = path.extname(req.path).toLowerCase();
      if (['.jpg', '.jpeg', '.png', '.gif', '.svg', '.webp', '.ico', '.css', '.js', '.map', '.woff', '.woff2'].includes(ext)) {
        return next();
      }
      try {
        if (fs.existsSync(indexPath)) {
          const rawTemplate = fs.readFileSync(indexPath, 'utf-8');
          const { html, statusCode } = await renderPageSeo(rawTemplate, req.path);
          res.status(statusCode).set({ 'Content-Type': 'text/html' }).end(html);
          return;
        }
      } catch (e) {
        console.error('Error rendering production server HTML SEO:', e);
      }
      res.sendFile(indexPath);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CodeWithKakes publication server running on port ${PORT}`);

    // Schedule automatic campaign state synchronization (runs every 60 seconds)
    setInterval(() => {
      try {
        relationalDb.syncCampaignSchedules();
      } catch (err) {
        console.warn('Periodic campaign schedule sync warning:', err);
      }
    }, 60 * 1000);

    // Schedule automatic Cloudinary asset cleanup (runs every 1 hour in background)
    setInterval(async () => {
      try {
        const report = await runScheduledAssetCleanup();
        if (report.processed_count > 0) {
          console.log(`[Ads Cleanup Job] Processed: ${report.processed_count}, Deleted: ${report.deleted_count}, Failed: ${report.failed_count}`);
        }
      } catch (err) {
        console.warn('Periodic asset cleanup runner warning:', err);
      }
    }, 60 * 60 * 1000);

    // Run initial synchronization immediately on boot
    try {
      relationalDb.syncCampaignSchedules();
    } catch {
      // Non-blocking
    }
  });
}

startServer();
