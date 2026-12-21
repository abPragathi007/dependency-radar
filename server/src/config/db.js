import crypto from 'crypto';
import mongoose from 'mongoose';
import { env } from './env.js';
import { Organization } from '../models/Organization.js';
import { User } from '../models/User.js';
import { Component } from '../models/Component.js';
import { Dependency } from '../models/Dependency.js';
import { Simulation } from '../models/Simulation.js';
import { Mitigation } from '../models/Mitigation.js';
import { toIdString } from '../utils/errors.js';

let dbState = {
  connected: false,
  mode: 'ephemeral-memory',
  configured: Boolean(env.mongodbUri),
  lastError: null,
};

// Server-side ephemeral document collections used ONLY when MONGODB_URI is not yet configured
// (for local previews or unit tests without a running MongoDB server).
// Production and local setups with MONGODB_URI always execute against real MongoDB via Mongoose.
const memoryStore = {
  organizations: [],
  users: [],
  components: [],
  dependencies: [],
  simulations: [],
  mitigations: [],
};

function generateObjectId() {
  return crypto.randomBytes(12).toString('hex');
}

function cloneDoc(doc) {
  if (!doc) return null;
  return JSON.parse(JSON.stringify(doc));
}

function matchesQuery(doc, query = {}) {
  for (const [key, expected] of Object.entries(query)) {
    const actual = doc[key];
    if (expected === null || expected === undefined) {
      if (actual !== expected) return false;
      continue;
    }
    if (typeof expected === 'object' && !Array.isArray(expected) && !(expected instanceof Date)) {
      if ('$ne' in expected && toIdString(actual) === toIdString(expected.$ne)) return false;
      if ('$in' in expected && !expected.$in.map(toIdString).includes(toIdString(actual))) {
        return false;
      }
      if ('$or' in expected) {
        if (!expected.$or.some((sub) => matchesQuery(doc, sub))) return false;
      }
      continue;
    }
    if (key === '$or' && Array.isArray(expected)) {
      if (!expected.some((sub) => matchesQuery(doc, sub))) return false;
      continue;
    }
    if (toIdString(actual) !== toIdString(expected)) return false;
  }
  return true;
}

function normalizeMongooseDoc(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  obj._id = toIdString(obj._id);
  if (obj.organizationId) obj.organizationId = toIdString(obj.organizationId);
  if (obj.sourceId) obj.sourceId = toIdString(obj.sourceId);
  if (obj.targetId) obj.targetId = toIdString(obj.targetId);
  if (obj.componentId) obj.componentId = toIdString(obj.componentId);
  if (obj.failedComponentId) obj.failedComponentId = toIdString(obj.failedComponentId);
  if (obj.createdBy) obj.createdBy = toIdString(obj.createdBy);
  if (Array.isArray(obj.affectedComponents)) {
    obj.affectedComponents = obj.affectedComponents.map((entry) => ({
      ...entry,
      componentId: toIdString(entry.componentId),
    }));
  }
  if (Array.isArray(obj.degradedComponents)) {
    obj.degradedComponents = obj.degradedComponents.map((entry) => ({
      ...entry,
      componentId: toIdString(entry.componentId),
    }));
  }
  return obj;
}

function createDuplicateKeyError(message = 'Duplicate key error') {
  const err = new Error(message);
  err.code = 11000;
  return err;
}

function makeMemoryCollection(name, uniqueChecks = []) {
  const list = () => memoryStore[name];

  return {
    async find(query = {}, options = {}) {
      let results = list().filter((doc) => matchesQuery(doc, query));
      if (options.sort) {
        const [[field, dir]] = Object.entries(options.sort);
        results = [...results].sort((a, b) => {
          const av = a[field] ?? '';
          const bv = b[field] ?? '';
          if (av < bv) return dir < 0 ? 1 : -1;
          if (av > bv) return dir < 0 ? -1 : 1;
          return 0;
        });
      }
      if (options.limit) {
        results = results.slice(0, options.limit);
      }
      return results.map((doc) => cloneDoc(doc));
    },

    async findOne(query = {}) {
      const found = list().find((doc) => matchesQuery(doc, query));
      return cloneDoc(found);
    },

    async findById(id) {
      const target = toIdString(id);
      const found = list().find((doc) => doc._id === target);
      return cloneDoc(found);
    },

    async create(data) {
      for (const check of uniqueChecks) {
        const exists = list().some((doc) => check.fields.every((f) => toIdString(doc[f]) === toIdString(data[f])));
        if (exists) {
          throw createDuplicateKeyError(check.message);
        }
      }
      const now = new Date().toISOString();
      const doc = {
        ...cloneDoc(data),
        _id: data._id ? toIdString(data._id) : generateObjectId(),
        createdAt: data.createdAt || now,
        updatedAt: data.updatedAt || now,
      };
      if (doc.organizationId) doc.organizationId = toIdString(doc.organizationId);
      if (doc.sourceId) doc.sourceId = toIdString(doc.sourceId);
      if (doc.targetId) doc.targetId = toIdString(doc.targetId);
      if (doc.componentId) doc.componentId = toIdString(doc.componentId);
      if (doc.failedComponentId) doc.failedComponentId = toIdString(doc.failedComponentId);
      if (doc.createdBy) doc.createdBy = toIdString(doc.createdBy);
      list().push(doc);
      return cloneDoc(doc);
    },

    async findOneAndUpdate(query, update) {
      const idx = list().findIndex((doc) => matchesQuery(doc, query));
      if (idx === -1) return null;
      const candidate = { ...list()[idx], ...cloneDoc(update) };
      for (const check of uniqueChecks) {
        const exists = list().some(
          (doc, otherIdx) =>
            otherIdx !== idx &&
            check.fields.every((f) => toIdString(doc[f]) === toIdString(candidate[f]))
        );
        if (exists) {
          throw createDuplicateKeyError(check.message);
        }
      }
      candidate.updatedAt = new Date().toISOString();
      list()[idx] = candidate;
      return cloneDoc(candidate);
    },

    async deleteOne(query) {
      const idx = list().findIndex((doc) => matchesQuery(doc, query));
      if (idx === -1) return { deletedCount: 0 };
      list().splice(idx, 1);
      return { deletedCount: 1 };
    },

    async deleteMany(query) {
      const before = list().length;
      memoryStore[name] = list().filter((doc) => !matchesQuery(doc, query));
      return { deletedCount: before - memoryStore[name].length };
    },

    async countDocuments(query = {}) {
      return list().filter((doc) => matchesQuery(doc, query)).length;
    },
  };
}

function makeMongoCollection(Model, includeSecretFields = []) {
  return {
    async find(query = {}, options = {}) {
      let q = Model.find(query);
      if (options.sort) q = q.sort(options.sort);
      if (options.limit) q = q.limit(options.limit);
      const docs = await q.lean();
      return docs.map(normalizeMongooseDoc);
    },

    async findOne(query = {}, options = {}) {
      let q = Model.findOne(query);
      if (options.selectPassword && includeSecretFields.length) {
        q = q.select(includeSecretFields.map((f) => `+${f}`).join(' '));
      }
      const doc = await q.lean();
      return normalizeMongooseDoc(doc);
    },

    async findById(id) {
      const doc = await Model.findById(id).lean();
      return normalizeMongooseDoc(doc);
    },

    async create(data) {
      const doc = await Model.create(data);
      return normalizeMongooseDoc(doc);
    },

    async findOneAndUpdate(query, update) {
      const doc = await Model.findOneAndUpdate(query, { $set: update }, { new: true, runValidators: true }).lean();
      return normalizeMongooseDoc(doc);
    },

    async deleteOne(query) {
      return Model.deleteOne(query);
    },

    async deleteMany(query) {
      return Model.deleteMany(query);
    },

    async countDocuments(query = {}) {
      return Model.countDocuments(query);
    },
  };
}

const memRepos = {
  organizations: makeMemoryCollection('organizations'),
  users: makeMemoryCollection('users', [
    { fields: ['email'], message: 'An account with this email already exists.' },
  ]),
  components: makeMemoryCollection('components', [
    {
      fields: ['organizationId', 'slug'],
      message: 'A component with this slug already exists in your organization.',
    },
  ]),
  dependencies: makeMemoryCollection('dependencies', [
    {
      fields: ['organizationId', 'sourceId', 'targetId'],
      message: 'This dependency relationship already exists.',
    },
  ]),
  simulations: makeMemoryCollection('simulations'),
  mitigations: makeMemoryCollection('mitigations'),
};

const mongoRepos = {
  organizations: makeMongoCollection(Organization),
  users: makeMongoCollection(User, ['passwordHash']),
  components: makeMongoCollection(Component),
  dependencies: makeMongoCollection(Dependency),
  simulations: makeMongoCollection(Simulation),
  mitigations: makeMongoCollection(Mitigation),
};

export function getRepos() {
  if (dbState.mode === 'mongodb') return mongoRepos;
  if (dbState.mode === 'ephemeral-memory') return memRepos;
  throw new Error('Database is unavailable; repository operations are disabled.');
}

export function getDatabaseStatus() {
  return { ...dbState };
}

export async function connectDatabase() {
  if (!env.mongodbUri) {
    dbState = {
      connected: false,
      mode: env.nodeEnv === 'production' ? 'unavailable' : 'ephemeral-memory',
      configured: false,
      lastError:
        env.nodeEnv === 'production' ? 'MONGODB_URI is required in production.' : null,
    };
    if (env.nodeEnv === 'production') {
      throw new Error('MONGODB_URI is required in production.');
    }
    return dbState;
  }

  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 5000,
    });
    dbState = {
      connected: true,
      mode: 'mongodb',
      configured: true,
      lastError: null,
    };
    return dbState;
  } catch (error) {
    dbState = {
      connected: false,
      mode: env.nodeEnv === 'production' ? 'unavailable' : 'ephemeral-memory',
      configured: true,
      lastError: error instanceof Error ? error.message : 'MongoDB connection failed',
    };
    throw error;
  }
}

export function resetMemoryStore() {
  memoryStore.organizations = [];
  memoryStore.users = [];
  memoryStore.components = [];
  memoryStore.dependencies = [];
  memoryStore.simulations = [];
  memoryStore.mitigations = [];
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  dbState.connected = false;
}
