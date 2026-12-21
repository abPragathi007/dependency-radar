import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import apiRoutes from './routes/index.js';
import { errorHandler } from './middleware/errorHandler.js';
import { env } from './config/env.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  // Disable frameguard and CSP so embedded preview iframes and Vite dev modules load cleanly
  app.use(
    helmet({
      frameguard: false,
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    })
  );

  // Strict origin allowlist when cross-origin requests occur; never use wildcard with credentials
  const allowedOrigins = new Set(env.corsOrigins);
  app.use(
    cors({
      credentials: true,
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (allowedOrigins.size === 0 || allowedOrigins.has(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(cookieParser());

  // Mount REST API
  app.use('/api', apiRoutes);

  // Unknown API route handler
  app.use('/api', (_req, res) => {
    res.status(404).json({
      success: false,
      message: 'API endpoint not found.',
    });
  });

  app.use(errorHandler);

  return app;
}
