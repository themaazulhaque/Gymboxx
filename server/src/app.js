import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import env from './config/env.js';
import { attachUser } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/error.js';
import { uploadRootDir } from './middleware/upload.js';
import authRoutes from './routes/auth.js';
import publicRoutes from './routes/public.js';
import siteRoutes from './routes/site.js';
import adminRoutes from './routes/admin.js';
import adminCollectionRoutes from './routes/adminCollections.js';
import adminCrudRoutes from './routes/adminCrud.js';
import uploadRoutes from './routes/upload.js';

const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');

/* ------------------------------------------------------------------ core */

app.use(
  cors({
    origin: (origin, cb) => {
      // Same-origin traffic (through the Next.js rewrite) sends no Origin.
      if (!origin) return cb(null, true);
      const allowed = env.corsOrigin.split(',').map(s => s.trim());
      cb(null, allowed.includes(origin));
    },
    credentials: true
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());
app.use(attachUser);

/* --------------------------------------------------------------- uploads */

fs.mkdirSync(uploadRootDir, { recursive: true });
app.use(
  '/uploads',
  express.static(uploadRootDir, {
    maxAge: '7d',
    setHeaders: res => res.setHeader('X-Content-Type-Options', 'nosniff')
  })
);

/* ---------------------------------------------------------------- routes */

app.use('/api/auth', authRoutes);
app.use('/api/public', publicRoutes);
app.use('/api', siteRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/admin', adminCollectionRoutes);
app.use('/api/admin', adminCrudRoutes);
app.use('/api/upload', uploadRoutes);

/* ------------------------------------------------------- static fallback */

// In production the API can also serve the built Next.js app if it is copied
// into `web/out`. During development the Next dev server handles the site.
const staticDir = path.resolve(process.cwd(), '../web/out');
if (fs.existsSync(staticDir)) {
  app.use(express.static(staticDir, { index: false }));
  app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(staticDir, 'index.html')));
}

app.use(notFound);
app.use(errorHandler);

export default app;
