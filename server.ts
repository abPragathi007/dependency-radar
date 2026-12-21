import path from 'path';
import fs from 'fs';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createApp } from './server/src/app.js';
import { connectDatabase } from './server/src/config/db.js';
import { env } from './server/src/config/env.js';

async function bootstrap() {
  try {
    const dbStatus = await connectDatabase();
    if (dbStatus.connected) {
      console.log('[Dependency Radar] Connected to MongoDB via Mongoose.');
    } else {
      console.log(
        '[Dependency Radar] MONGODB_URI not set — running with ephemeral server-side memory store. Configure MONGODB_URI in .env or Secrets for persistent MongoDB storage.'
      );
    }
  } catch (err) {
    if (env.nodeEnv === 'production') {
      throw err;
    }
    console.warn(
      '[Dependency Radar] Could not connect to MONGODB_URI — falling back to ephemeral server-side store:',
      err instanceof Error ? err.message : err
    );
  }

  const app = createApp();
  // Remove error handler temporarily? No — Vite middleware is mounted on a wrapper app or before catch-all!
  // Let's mount the frontend SPA cleanly on a parent Express server so /api error handler stays scoped to /api.
  const hostApp = express();
  hostApp.set('trust proxy', 1);
  hostApp.use(app);

  if (env.nodeEnv !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    hostApp.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      hostApp.use(express.static(distPath));
      hostApp.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  hostApp.listen(env.port, '0.0.0.0', () => {
    console.log(`[Dependency Radar] Server running on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error(
    '[Dependency Radar] Startup failed:',
    err instanceof Error ? err.message : err
  );
  process.exitCode = 1;
});
