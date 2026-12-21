import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getRepos } from '../config/db.js';
import { AppError, isValidObjectId } from '../utils/errors.js';

export const AUTH_COOKIE_NAME = 'dr_session';

export function signAuthToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      org: String(user.organizationId),
      role: user.role || 'owner',
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export function setAuthCookie(req, res, token) {
  const isHttps =
    req.secure ||
    String(req.headers['x-forwarded-proto'] || '').includes('https') ||
    env.nodeEnv === 'production';

  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    partitioned: isHttps,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(req, res) {
  const isHttps =
    req.secure ||
    String(req.headers['x-forwarded-proto'] || '').includes('https') ||
    env.nodeEnv === 'production';

  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    partitioned: isHttps,
    path: '/',
  });
}

function isTrustedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return false;

  try {
    const parsedOrigin = new URL(origin);
    if (!['http:', 'https:'].includes(parsedOrigin.protocol) || parsedOrigin.origin !== origin) {
      return false;
    }

    const requestOrigin = `${req.protocol}://${req.get('host')}`;
    return parsedOrigin.origin === requestOrigin || env.corsOrigins.includes(parsedOrigin.origin);
  } catch {
    return false;
  }
}

export async function requireAuth(req, _res, next) {
  try {
    let token = null;
    let usedCookie = false;

    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else if (req.cookies && req.cookies[AUTH_COOKIE_NAME]) {
      token = req.cookies[AUTH_COOKIE_NAME];
      usedCookie = true;
    }

    if (!token) {
      throw new AppError('Authentication required. Please sign in.', 401);
    }

    // CSRF protection for cookie-authenticated state-changing requests
    if (usedCookie && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      if (!isTrustedOrigin(req)) {
        throw new AppError('Cross-origin request rejected.', 403);
      }
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch {
      throw new AppError('Your session has expired or is invalid. Please sign in again.', 401);
    }

    const userId = String(payload.sub || '');
    if (!isValidObjectId(userId)) {
      throw new AppError('Invalid authentication session.', 401);
    }

    const repos = getRepos();
    const user = await repos.users.findById(userId);
    if (!user) {
      throw new AppError('Account not found. Please sign in again.', 401);
    }

    // Always derive organizationId strictly from the verified database user record
    req.user = {
      _id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      organizationId: String(user.organizationId),
      createdAt: user.createdAt,
    };
    req.organizationId = String(user.organizationId);
    next();
  } catch (err) {
    next(err);
  }
}
