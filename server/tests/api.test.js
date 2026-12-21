import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { resetMemoryStore } from '../src/config/db.js';

const app = createApp();

async function registerOrg(name, email, organizationName) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({
      name,
      email,
      password: 'StrongPassword123!',
      organizationName,
    });
  return res.body;
}

describe('Dependency Radar REST API', () => {
  beforeEach(() => {
    resetMemoryStore();
  });

  it('exposes health check and rejects unauthenticated protected requests', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.success).toBe(true);

    const unauth = await request(app).get('/api/components');
    expect(unauth.status).toBe(401);
  });

  it('creates valid components, rejects invalid input, and prevents duplicate slugs', async () => {
    const { token } = await registerOrg('Alice', 'alice@example.com', 'Org Alpha');

    const created = await request(app)
      .post('/api/components')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Order Service',
        type: 'Microservice',
        criticality: 'Critical',
        environment: 'Production',
      });
    expect(created.status).toBe(201);
    expect(created.body.data.slug).toBe('order-service');

    const invalid = await request(app)
      .post('/api/components')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'A', type: 'InvalidType' });
    expect(invalid.status).toBe(400);

    const duplicate = await request(app)
      .post('/api/components')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Order Service', slug: 'order-service' });
    expect(duplicate.status).toBe(409);
  });

  it('validates dependencies: rejects nonexistent components, self-links, and cycles', async () => {
    const { token } = await registerOrg('Bob', 'bob@example.com', 'Org Beta');

    const a = await request(app)
      .post('/api/components')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Service A' });
    const b = await request(app)
      .post('/api/components')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Service B' });

    const aId = a.body.data._id;
    const bId = b.body.data._id;

    // Nonexistent component
    const missing = await request(app)
      .post('/api/dependencies')
      .set('Authorization', `Bearer ${token}`)
      .send({ sourceId: aId, targetId: '000000000000000000000000' });
    expect(missing.status).toBe(404);

    // Self-dependency
    const selfDep = await request(app)
      .post('/api/dependencies')
      .set('Authorization', `Bearer ${token}`)
      .send({ sourceId: aId, targetId: aId });
    expect(selfDep.status).toBe(400);

    // Valid A -> B
    const valid = await request(app)
      .post('/api/dependencies')
      .set('Authorization', `Bearer ${token}`)
      .send({ sourceId: aId, targetId: bId, relationshipType: 'Requires', required: true });
    expect(valid.status).toBe(201);

    // Cycle B -> A rejected
    const cycle = await request(app)
      .post('/api/dependencies')
      .set('Authorization', `Bearer ${token}`)
      .send({ sourceId: bId, targetId: aId, relationshipType: 'Requires', required: true });
    expect(cycle.status).toBe(400);
    expect(cycle.body.message.toLowerCase()).toContain('circular');
  });

  it('strictly isolates records across organizations', async () => {
    const orgA = await registerOrg('Owner A', 'a@org1.com', 'Org One');
    const orgB = await registerOrg('Owner B', 'b@org2.com', 'Org Two');

    const compA = await request(app)
      .post('/api/components')
      .set('Authorization', `Bearer ${orgA.token}`)
      .send({ name: 'Private Database', type: 'Database' });
    expect(compA.status).toBe(201);

    const listB = await request(app)
      .get('/api/components')
      .set('Authorization', `Bearer ${orgB.token}`);
    expect(listB.status).toBe(200);
    expect(listB.body.data).toHaveLength(0);

    const readCrossOrg = await request(app)
      .get(`/api/components/${compA.body.data._id}`)
      .set('Authorization', `Bearer ${orgB.token}`);
    expect(readCrossOrg.status).toBe(404);
  });

  it('executes simulations and persists them without modifying component status', async () => {
    const { token } = await registerOrg('Cara', 'cara@example.com', 'Org Gamma');

    const gw = await request(app)
      .post('/api/components')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Payment Gateway', status: 'Healthy', criticality: 'Critical' });
    const svc = await request(app)
      .post('/api/components')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Payment Service', status: 'Healthy', criticality: 'Critical' });

    await request(app)
      .post('/api/dependencies')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sourceId: svc.body.data._id,
        targetId: gw.body.data._id,
        required: true,
        fallbackAvailable: false,
      });

    const sim = await request(app)
      .post('/api/simulations')
      .set('Authorization', `Bearer ${token}`)
      .send({ failedComponentId: gw.body.data._id });

    expect(sim.status).toBe(201);
    expect(sim.body.data.summary.totalFailed).toBe(1);

    const after = await request(app)
      .get(`/api/components/${gw.body.data._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(after.body.data.status).toBe('Healthy');
  });

  it('provisions isolated TechNova E-Commerce demo workspace with exact 12 components, 11 deps, 6 mitigations, 3 simulations, and idempotent reseed', async () => {
    const realOrg = await registerOrg('Real User', 'real@company.com', 'Real Company');
    const demoRes = await request(app).post('/api/auth/demo');
    expect(demoRes.status).toBe(201);
    expect(demoRes.body.organization.name).toBe('TechNova E-Commerce');
    expect(demoRes.body.organization.isDemo).toBe(true);

    const demoToken = demoRes.body.token;

    // Verify isolation: real org sees zero demo records
    const realComps = await request(app)
      .get('/api/components')
      .set('Authorization', `Bearer ${realOrg.token}`);
    expect(realComps.body.data).toHaveLength(0);

    // Real org cannot trigger demo reseed
    const blockedReseed = await request(app)
      .post('/api/auth/demo/reseed')
      .set('Authorization', `Bearer ${realOrg.token}`);
    expect(blockedReseed.status).toBe(403);

    // Verify exact seeded counts
    const [comps, deps, mits, sims, risks, spofs] = await Promise.all([
      request(app).get('/api/components').set('Authorization', `Bearer ${demoToken}`),
      request(app).get('/api/dependencies').set('Authorization', `Bearer ${demoToken}`),
      request(app).get('/api/mitigations').set('Authorization', `Bearer ${demoToken}`),
      request(app).get('/api/simulations').set('Authorization', `Bearer ${demoToken}`),
      request(app).get('/api/risks').set('Authorization', `Bearer ${demoToken}`),
      request(app).get('/api/risks/single-points-of-failure').set('Authorization', `Bearer ${demoToken}`),
    ]);

    expect(comps.body.data).toHaveLength(12);
    expect(deps.body.data).toHaveLength(11);
    expect(mits.body.data).toHaveLength(6);
    expect(sims.body.data).toHaveLength(3);
    expect(risks.body.data.components).toHaveLength(12);
    expect(spofs.body.data.length).toBeGreaterThanOrEqual(4);

    // Verify repeatable idempotent reseed creates zero duplicates
    const reseed = await request(app)
      .post('/api/auth/demo/reseed')
      .set('Authorization', `Bearer ${demoToken}`);
    expect(reseed.status).toBe(200);
    expect(reseed.body.data.mitigationsAdded).toBe(0);
    expect(reseed.body.data.simulationsAdded).toBe(0);

    const compsAfter = await request(app)
      .get('/api/components')
      .set('Authorization', `Bearer ${demoToken}`);
    expect(compsAfter.body.data).toHaveLength(12);

    // Verify exact BFS outputs for Scenario A, B, and C
    const byName = new Map(sims.body.data.map((s) => [s.failedComponentName, s]));

    const scenarioA = byName.get('Payment Gateway');
    expect(scenarioA.affectedComponents.map((c) => c.name)).toEqual([
      'Payment Service',
      'Order Service',
      'API Gateway',
      'Customer Web App',
    ]);

    const scenarioB = byName.get('Inventory Database');
    expect(scenarioB.affectedComponents.map((c) => c.name)).toEqual([
      'Inventory Service',
      'Order Service',
      'API Gateway',
      'Customer Web App',
    ]);

    const scenarioC = byName.get('Authentication Service');
    expect(scenarioC.affectedComponents.map((c) => c.name)).toEqual([
      'API Gateway',
      'Customer Web App',
    ]);

    // Ensure running simulations never altered component health statuses
    const gateway = comps.body.data.find((c) => c.slug === 'payment-gateway');
    const invDb = comps.body.data.find((c) => c.slug === 'inventory-database');
    const authSvc = comps.body.data.find((c) => c.slug === 'authentication-service');
    expect(gateway.status).toBe('Healthy');
    expect(invDb.status).toBe('Healthy');
    expect(authSvc.status).toBe('Healthy');
  });
});
