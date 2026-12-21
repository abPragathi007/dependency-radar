import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

// Ephemeral signing key fallback so unconfigured local/preview environments boot securely.
// Set JWT_SECRET in production so sessions survive server restarts.
const fallbackJwtSecret = crypto.randomBytes(32).toString('hex');

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 3000,
  mongodbUri: (process.env.MONGODB_URI || '').trim(),
  jwtSecret: (process.env.JWT_SECRET || '').trim() || fallbackJwtSecret,
  jwtUsingFallback: !(process.env.JWT_SECRET || '').trim(),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigins: (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};
