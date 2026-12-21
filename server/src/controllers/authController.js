import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { getRepos, getDatabaseStatus } from '../config/db.js';
import { registerSchema, loginSchema, workspaceSchema } from '../validators/schemas.js';
import { signAuthToken, setAuthCookie, clearAuthCookie } from '../middleware/auth.js';
import { AppError } from '../utils/errors.js';
import {
  DEMO_ORG_NAME,
  DEMO_ORG_DESCRIPTION,
  populateDemoWorkspace,
} from '../services/demoData.js';

function sanitizeUser(user) {
  return {
    _id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    organizationId: String(user.organizationId),
    createdAt: user.createdAt,
  };
}

export async function register(req, res, next) {
  try {
    const data = registerSchema.parse(req.body);
    const repos = getRepos();
    const normalizedEmail = data.email.toLowerCase();

    const existing = await repos.users.findOne({ email: normalizedEmail });
    if (existing) {
      throw new AppError('An account with this email already exists.', 409);
    }

    const organization = await repos.organizations.create({
      name: data.organizationName || `${data.name}'s Workspace`,
      isDemo: false,
    });

    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await repos.users.create({
      name: data.name,
      email: normalizedEmail,
      passwordHash,
      organizationId: organization._id,
      role: 'owner',
    });

    const token = signAuthToken(user);
    setAuthCookie(req, res, token);

    return res.status(201).json({
      success: true,
      token,
      user: sanitizeUser(user),
      organization,
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const data = loginSchema.parse(req.body);
    const repos = getRepos();
    const normalizedEmail = data.email.toLowerCase();

    const user = await repos.users.findOne(
      { email: normalizedEmail },
      { selectPassword: true }
    );

    if (!user || !user.passwordHash) {
      throw new AppError('Invalid email or password.', 401);
    }

    const valid = await bcrypt.compare(data.password, user.passwordHash);
    if (!valid) {
      throw new AppError('Invalid email or password.', 401);
    }

    const organization = await repos.organizations.findById(user.organizationId);
    const token = signAuthToken(user);
    setAuthCookie(req, res, token);

    return res.json({
      success: true,
      token,
      user: sanitizeUser(user),
      organization,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Provisions a clearly labelled isolated demonstration workspace with the 10-component
 * Acme Commerce sample topology so evaluators can immediately test every workflow.
 */
export async function launchDemoWorkspace(req, res, next) {
  try {
    const repos = getRepos();
    const uniqueSuffix = crypto.randomBytes(4).toString('hex');
    const organization = await repos.organizations.create({
      name: DEMO_ORG_NAME,
      description: DEMO_ORG_DESCRIPTION,
      isDemo: true,
    });

    const randomPasswordHash = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
    const user = await repos.users.create({
      name: 'Demo Architect',
      email: `demo-${uniqueSuffix}@dependency-radar.local`,
      passwordHash: randomPasswordHash,
      organizationId: organization._id,
      role: 'owner',
    });

    await populateDemoWorkspace(organization._id, user._id, user.name);

    const token = signAuthToken(user);
    setAuthCookie(req, res, token);

    return res.status(201).json({
      success: true,
      token,
      user: sanitizeUser(user),
      organization,
      message: 'Demonstration workspace created with sample infrastructure data.',
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req, res) {
  clearAuthCookie(req, res);
  return res.json({
    success: true,
    message: 'Signed out successfully.',
  });
}

export async function me(req, res, next) {
  try {
    const repos = getRepos();
    const organization = await repos.organizations.findById(req.organizationId);
    return res.json({
      success: true,
      user: sanitizeUser(req.user),
      organization,
      database: getDatabaseStatus(),
    });
  } catch (err) {
    next(err);
  }
}

export async function reseedDemoWorkspace(req, res, next) {
  try {
    const repos = getRepos();
    const organization = await repos.organizations.findById(req.organizationId);
    if (!organization || !organization.isDemo) {
      throw new AppError(
        'Demo reseeding is restricted to demonstration workspaces so real data is never overwritten.',
        403
      );
    }

    const summary = await populateDemoWorkspace(req.organizationId, req.user._id, req.user.name);
    return res.json({
      success: true,
      data: summary,
      message: 'Demonstration workspace verified with no duplicate records created.',
    });
  } catch (err) {
    next(err);
  }
}

export async function updateWorkspace(req, res, next) {
  try {
    const data = workspaceSchema.parse(req.body);
    const repos = getRepos();

    const organization = await repos.organizations.findOneAndUpdate(
      { _id: req.organizationId },
      { name: data.organizationName }
    );

    let updatedUser = req.user;
    if (data.userName) {
      const saved = await repos.users.findOneAndUpdate(
        { _id: req.user._id, organizationId: req.organizationId },
        { name: data.userName }
      );
      if (saved) updatedUser = sanitizeUser(saved);
    }

    return res.json({
      success: true,
      user: updatedUser,
      organization,
      message: 'Workspace settings saved.',
    });
  } catch (err) {
    next(err);
  }
}
