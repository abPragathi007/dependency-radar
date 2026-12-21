import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const ENV_KEYS = ['NODE_ENV', 'JWT_SECRET', 'MONGODB_URI', 'CORS_ORIGIN'];
const originalEnv = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));

function setEnv(values) {
  for (const key of ENV_KEYS) {
    if (Object.prototype.hasOwnProperty.call(values, key)) {
      if (values[key] === undefined) delete process.env[key];
      else process.env[key] = values[key];
    } else {
      delete process.env[key];
    }
  }
}

async function loadApp(corsOrigin = 'https://trusted.example') {
  vi.resetModules();
  setEnv({
    NODE_ENV: 'test',
    CORS_ORIGIN: corsOrigin,
  });
  const [{ createApp }, { resetMemoryStore }] = await Promise.all([
    import('../src/app.js'),
    import('../src/config/db.js'),
  ]);
  resetMemoryStore();
  return createApp();
}

async function registerAndGetCookie(app) {
  const response = await request(app).post('/api/auth/register').send({
    name: 'Test Owner',
    email: 'security-test@example.com',
    password: 'StrongPassword123!',
    organizationName: 'Security Test Org',
  });
  expect(response.status).toBe(201);
  return response.headers['set-cookie'][0].split(';')[0];
}

beforeAll(() => {
  vi.restoreAllMocks();
});

afterAll(() => {
  setEnv(originalEnv);
  vi.restoreAllMocks();
  vi.resetModules();
});

describe('production configuration', () => {
  it('requires a JWT secret with at least 32 characters in production', async () => {
    vi.resetModules();
    setEnv({ NODE_ENV: 'production' });
    await expect(import('../src/config/env.js')).rejects.toThrow(/JWT_SECRET.*32 characters/);

    vi.resetModules();
    setEnv({ NODE_ENV: 'production', JWT_SECRET: 'too-short' });
    await expect(import('../src/config/env.js')).rejects.toThrow(/JWT_SECRET.*32 characters/);
  });

  it('accepts a configured production JWT secret of at least 32 characters', async () => {
    vi.resetModules();
    setEnv({
      NODE_ENV: 'production',
      JWT_SECRET: 'a-production-secret-with-at-least-32-chars',
    });

    const { env } = await import('../src/config/env.js');
    expect(env.jwtUsingFallback).toBe(false);
    expect(env.jwtSecret).toBe('a-production-secret-with-at-least-32-chars');
  });

  it('refuses production startup without MongoDB and disables repository access', async () => {
    vi.resetModules();
    setEnv({
      NODE_ENV: 'production',
      JWT_SECRET: 'a-production-secret-with-at-least-32-chars',
    });

    const { connectDatabase, getDatabaseStatus, getRepos } = await import('../src/config/db.js');
    await expect(connectDatabase()).rejects.toThrow(/MONGODB_URI is required in production/);
    expect(getDatabaseStatus().mode).toBe('unavailable');
    expect(() => getRepos()).toThrow(/Database is unavailable/);
  });

  it('disables repository access after a production MongoDB connection failure', async () => {
    vi.resetModules();
    setEnv({
      NODE_ENV: 'production',
      JWT_SECRET: 'a-production-secret-with-at-least-32-chars',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/dependency-radar-test',
    });
    const mongoose = (await import('mongoose')).default;
    const connect = vi
      .spyOn(mongoose, 'connect')
      .mockRejectedValueOnce(new Error('simulated connection failure'));
    const { connectDatabase, getDatabaseStatus, getRepos } = await import('../src/config/db.js');

    await expect(connectDatabase()).rejects.toThrow(/simulated connection failure/);
    expect(connect).toHaveBeenCalledOnce();
    expect(getDatabaseStatus().mode).toBe('unavailable');
    expect(() => getRepos()).toThrow(/Database is unavailable/);
  });
});

describe('CORS and cookie CSRF protection', () => {
  it('reflects only explicitly configured credentialed origins', async () => {
    const app = await loadApp();

    const trusted = await request(app)
      .get('/api/health')
      .set('Origin', 'https://trusted.example');
    expect(trusted.headers['access-control-allow-origin']).toBe('https://trusted.example');
    expect(trusted.headers['access-control-allow-credentials']).toBe('true');

    const untrusted = await request(app)
      .get('/api/health')
      .set('Origin', 'https://attacker.example');
    expect(untrusted.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('rejects cookie-authenticated writes without Origin even if X-Requested-With is set', async () => {
    const app = await loadApp();
    const cookie = await registerAndGetCookie(app);

    const response = await request(app)
      .put('/api/auth/workspace')
      .set('Cookie', cookie)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ organizationName: 'Updated Org' });

    expect(response.status).toBe(403);
  });

  it('rejects an untrusted cookie-authenticated write despite X-Requested-With', async () => {
    const app = await loadApp();
    const cookie = await registerAndGetCookie(app);

    const response = await request(app)
      .put('/api/auth/workspace')
      .set('Cookie', cookie)
      .set('Origin', 'https://attacker.example')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ organizationName: 'Updated Org' });

    expect(response.status).toBe(403);
  });

  it('accepts same-origin and configured cross-origin cookie-authenticated writes', async () => {
    const app = await loadApp();
    const cookie = await registerAndGetCookie(app);

    const sameOrigin = await request(app)
      .put('/api/auth/workspace')
      .set('Host', 'app.test')
      .set('Cookie', cookie)
      .set('Origin', 'http://app.test')
      .send({ organizationName: 'Same Origin Org' });
    expect(sameOrigin.status).toBe(200);

    const configuredCrossOrigin = await request(app)
      .put('/api/auth/workspace')
      .set('Cookie', cookie)
      .set('Origin', 'https://trusted.example')
      .send({ organizationName: 'Trusted Origin Org' });
    expect(configuredCrossOrigin.status).toBe(200);
  });
});
