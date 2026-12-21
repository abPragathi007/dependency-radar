import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

// Ephemeral signing key fallback so unconfigured local/preview environments boot securely.
// Set JWT_SECRET in production so sessions survive server restarts.
const fallbackJwtSecret = crypto.randomBytes(32).toString('hex');
const nodeEnv = process.env.NODE_ENV || 'development';
const configuredJwtSecret = (process.env.JWT_SECRET || '').trim();

if (nodeEnv === 'production' && configuredJwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be configured with at least 32 characters in production.');
}

export const env = {
  nodeEnv,
  port: Number(process.env.PORT) || 3000,
  mongodbUri: (process.env.MONGODB_URI || '').trim(),
  jwtSecret: configuredJwtSecret || fallbackJwtSecret,
  jwtUsingFallback: !configuredJwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigins: (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};
