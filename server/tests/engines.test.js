import { describe, it, expect } from 'vitest';
import { wouldCreateCycle, detectCycles, getDependents } from '../src/services/graphEngine.js';
import { runFailureSimulation } from '../src/services/simulationEngine.js';
import { calculateRiskProfiles, detectSinglePointsOfFailure } from '../src/services/riskEngine.js';

const baseComponents = [
  { _id: '100000000000000000000001', name: 'Customer App', slug: 'customer-app', type: 'Application', environment: 'Production', criticality: 'Critical', failureLikelihood: 20, status: 'Healthy' },
  { _id: '100000000000000000000002', name: 'Order Service', slug: 'order-service', type: 'Microservice', environment: 'Production', criticality: 'Critical', failureLikelihood: 25, status: 'Healthy' },
  { _id: '100000000000000000000003', name: 'Payment Service', slug: 'payment-service', type: 'Microservice', environment: 'Production', criticality: 'Critical', failureLikelihood: 20, status: 'Healthy' },
  { _id: '100000000000000000000004', name: 'Payment Gateway', slug: 'payment-gateway', type: 'External Service', environment: 'Production', criticality: 'Critical', failureLikelihood: 40, status: 'Healthy' },
  { _id: '100000000000000000000005', name: 'Email Provider', slug: 'email-provider', type: 'External Service', environment: 'Production', criticality: 'Low', failureLikelihood: 30, status: 'Healthy' },
];

const baseDependencies = [
  // Customer App -> Order Service -> Payment Service -> Payment Gateway
  { _id: 'd1', sourceId: '100000000000000000000001', targetId: '100000000000000000000002', relationshipType: 'Requires', required: true, fallbackAvailable: false },
  { _id: 'd2', sourceId: '100000000000000000000002', targetId: '100000000000000000000003', relationshipType: 'Requires', required: true, fallbackAvailable: false },
  { _id: 'd3', sourceId: '100000000000000000000003', targetId: '100000000000000000000004', relationshipType: 'Integrates With', required: true, fallbackAvailable: false },
  // Order Service -> Email Provider (optional)
  { _id: 'd4', sourceId: '100000000000000000000002', targetId: '100000000000000000000005', relationshipType: 'Communicates With', required: false, fallbackAvailable: false },
];

describe('graphEngine', () => {
  it('enforces correct dependency direction for reverse dependents', () => {
    const { direct, indirect } = getDependents(
      baseComponents,
      baseDependencies,
      '100000000000000000000004'
    );
    expect(direct.map((d) => d.component.name)).toEqual(['Payment Service']);
    expect(indirect.map((d) => d.component.name)).toEqual(['Order Service', 'Customer App']);
  });

  it('rejects self-dependencies as cycles', () => {
    const res = wouldCreateCycle(
      baseComponents,
      baseDependencies,
      '100000000000000000000001',
      '100000000000000000000001'
    );
    expect(res.createsCycle).toBe(true);
  });

  it('detects indirect cycles before adding an edge', () => {
    // Payment Gateway -> Customer App would close: Customer -> Order -> Payment -> Gateway -> Customer
    const res = wouldCreateCycle(
      baseComponents,
      baseDependencies,
      '100000000000000000000004',
      '100000000000000000000001'
    );
    expect(res.createsCycle).toBe(true);
    expect(res.cyclePath.length).toBeGreaterThanOrEqual(4);
  });

  it('allows valid acyclic edges and reports no existing cycles', () => {
    const res = wouldCreateCycle(
      baseComponents,
      baseDependencies,
      '100000000000000000000001',
      '100000000000000000000005'
    );
    expect(res.createsCycle).toBe(false);
    expect(detectCycles(baseComponents, baseDependencies)).toHaveLength(0);
  });
});

describe('simulationEngine', () => {
  it('propagates hard failures through required edges without fallbacks using reverse BFS', () => {
    const sim = runFailureSimulation(
      baseComponents,
      baseDependencies,
      '100000000000000000000004'
    );
    expect(sim.affectedComponents.map((c) => c.name)).toEqual([
      'Payment Service',
      'Order Service',
      'Customer App',
    ]);
    expect(sim.degradedComponents).toHaveLength(0);
    expect(sim.summary.directCount).toBe(1);
    expect(sim.summary.indirectCount).toBe(2);
    expect(sim.summary.severity).toBe('Critical');
  });

  it('marks optional dependencies as degraded rather than failed', () => {
    const sim = runFailureSimulation(
      baseComponents,
      baseDependencies,
      '100000000000000000000005'
    );
    expect(sim.affectedComponents).toHaveLength(0);
    expect(sim.degradedComponents.map((c) => c.name)).toEqual([
      'Order Service',
      'Customer App',
    ]);
  });

  it('marks dependencies with fallbacks as degraded rather than failed', () => {
    const depsWithFallback = baseDependencies.map((d) =>
      d._id === 'd3' ? { ...d, fallbackAvailable: true } : d
    );
    const sim = runFailureSimulation(
      baseComponents,
      depsWithFallback,
      '100000000000000000000004'
    );
    expect(sim.affectedComponents).toHaveLength(0);
    expect(sim.degradedComponents.map((c) => c.name)).toContain('Payment Service');
  });
});

describe('riskEngine', () => {
  it('calculates explainable risk scores using the project heuristic formula', () => {
    const profiles = calculateRiskProfiles(baseComponents, baseDependencies);
    const gateway = profiles.find((p) => p.slug === 'payment-gateway');
    expect(gateway).toBeDefined();
    expect(gateway.riskScore).toBeGreaterThanOrEqual(75);
    expect(gateway.riskCategory).toBe('Critical');
    expect(gateway.factors.alternativeAvailability).toBe(0);
    expect(gateway.factors.criticality).toBe(100);
  });

  it('identifies true single points of failure and excludes optional/fallback-only targets', () => {
    const spofs = detectSinglePointsOfFailure(baseComponents, baseDependencies);
    const spofNames = spofs.map((s) => s.name);
    expect(spofNames).toContain('Payment Gateway');
    expect(spofNames).toContain('Payment Service');
    expect(spofNames).not.toContain('Email Provider');
  });
});
