import { ZodError } from 'zod';
import { AppError } from '../utils/errors.js';
import { env } from '../config/env.js';

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    const fieldErrors = {};
    for (const issue of err.issues) {
      const key = issue.path.join('.') || 'body';
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return res.status(400).json({
      success: false,
      message: err.issues[0]?.message || 'Validation failed.',
      errors: fieldErrors,
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.details ? { errors: err.details } : {}),
    });
  }

  // MongoDB duplicate key error
  if (err && err.code === 11000) {
    return res.status(409).json({
      success: false,
      message: err.message && !err.message.includes('E11000')
        ? err.message
        : 'A record with the same unique value already exists.',
    });
  }

  // Mongoose cast / validation errors
  if (err && err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: 'Invalid identifier format.',
    });
  }

  if (err && err.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Invalid data submitted.',
    });
  }

  if (env.nodeEnv !== 'production') {
    console.error('[API Error]', err);
  }

  return res.status(500).json({
    success: false,
    message: 'An unexpected server error occurred.',
  });
}
