import { getRepos } from '../config/db.js';
import { runFailureSimulation } from './simulationEngine.js';

/**
 * Repeatable demonstration dataset clearly labelled as sample data.
 * Organization: TechNova E-Commerce (12 components, 11 directed dependencies,
 * 3 pre-computed BFS failure simulation scenarios, and 6 mitigation tasks).
 */
export const DEMO_ORG_NAME = 'TechNova E-Commerce';
export const DEMO_ORG_DESCRIPTION =
  'A demonstration technology company operating an e-commerce platform with interconnected applications, APIs, databases and external providers.';

export const DEMO_COMPONENTS = [
  {
    name: 'Customer Web App',
    slug: 'customer-web-app',
    description: 'Primary customer-facing storefront SPA handling browsing, cart, checkout, and account views.',
    type: 'Application',
    environment: 'Production',
    criticality: 'Critical',
    failureLikelihood: 20,
    status: 'Healthy',
    owner: 'Web Experience Team',
    tags: ['demo', 'frontend', 'tier-1'],
  },
  {
    name: 'API Gateway',
    slug: 'api-gateway',
    description: 'Edge routing gateway managing TLS termination, rate limiting, and request dispatch to backend APIs.',
    type: 'API',
    environment: 'Production',
    criticality: 'Critical',
    failureLikelihood: 18,
    status: 'Healthy',
    owner: 'Platform Edge Team',
    tags: ['demo', 'gateway', 'tier-1'],
  },
  {
    name: 'Order Service',
    slug: 'order-service',
    description: 'Core microservice orchestrating checkout workflows, order lifecycle, and fulfillment events.',
    type: 'Microservice',
    environment: 'Production',
    criticality: 'Critical',
    failureLikelihood: 28,
    status: 'Healthy',
    owner: 'Commerce Core',
    tags: ['demo', 'checkout', 'tier-1'],
  },
  {
    name: 'Payment Service',
    slug: 'payment-service',
    description: 'Internal payment orchestration microservice handling authorizations, captures, and refunds.',
    type: 'Microservice',
    environment: 'Production',
    criticality: 'Critical',
    failureLikelihood: 22,
    status: 'Healthy',
    owner: 'Payments Team',
    tags: ['demo', 'pci', 'billing'],
  },
  {
    name: 'Payment Gateway',
    slug: 'payment-gateway',
    description: 'External third-party card processor used for all credit and debit card transactions without failover.',
    type: 'External Service',
    environment: 'Production',
    criticality: 'Critical',
    failureLikelihood: 42,
    status: 'Healthy',
    owner: 'Payments Team',
    tags: ['demo', 'third-party', 'external', 'single-provider'],
  },
  {
    name: 'Inventory Service',
    slug: 'inventory-service',
    description: 'Microservice tracking real-time SKU stock levels and reserving units during checkout.',
    type: 'Microservice',
    environment: 'Production',
    criticality: 'High',
    failureLikelihood: 30,
    status: 'Degraded',
    owner: 'Supply Chain Ops',
    tags: ['demo', 'stock', 'latency-warning'],
  },
  {
    name: 'Inventory Database',
    slug: 'inventory-database',
    description: 'Primary relational database storing SKU quantities, warehouse allocations, and active reservations.',
    type: 'Database',
    environment: 'Production',
    criticality: 'Critical',
    failureLikelihood: 20,
    status: 'Healthy',
    owner: 'Data Platform',
    tags: ['demo', 'database', 'persistent', 'no-replica'],
  },
  {
    name: 'Notification Service',
    slug: 'notification-service',
    description: 'Asynchronous messaging microservice dispatching order confirmations, receipts, and shipment updates.',
    type: 'Microservice',
    environment: 'Production',
    criticality: 'Medium',
    failureLikelihood: 26,
    status: 'Healthy',
    owner: 'Platform Messaging',
    tags: ['demo', 'async', 'notifications'],
  },
  {
    name: 'Email Provider',
    slug: 'email-provider',
    description: 'External transactional SMTP/API vendor delivering customer emails; secondary relay configured.',
    type: 'External Service',
    environment: 'Production',
    criticality: 'Medium',
    failureLikelihood: 40,
    status: 'Failed',
    owner: 'Platform Messaging',
    tags: ['demo', 'third-party', 'email', 'fallback-active'],
  },
  {
    name: 'Authentication Service',
    slug: 'authentication-service',
    description: 'Central identity API validating sessions, issuing tokens, and enforcing access control policies.',
    type: 'API',
    environment: 'Production',
    criticality: 'High',
    failureLikelihood: 22,
    status: 'Healthy',
    owner: 'Identity & Security',
    tags: ['demo', 'auth', 'security'],
  },
  {
    name: 'User Database',
    slug: 'user-database',
    description: 'Encrypted database holding user credentials, profiles, and organization memberships.',
    type: 'Database',
    environment: 'Production',
    criticality: 'High',
    failureLikelihood: 16,
    status: 'Healthy',
    owner: 'Data Platform',
    tags: ['demo', 'database', 'identity'],
  },
  {
    name: 'Redis Cache',
    slug: 'redis-cache',
    description: 'In-memory session and catalog cache accelerating storefront reads with origin fallback.',
    type: 'Cloud Infrastructure',
    environment: 'Production',
    criticality: 'Medium',
    failureLikelihood: 34,
    status: 'Degraded',
    owner: 'Infrastructure Team',
    tags: ['demo', 'cache', 'infrastructure', 'redis'],
  },
];

// Semantics: sourceSlug -> targetSlug means source DEPENDS ON target (A -> B)
export const DEMO_DEPENDENCIES = [
  {
    sourceSlug: 'customer-web-app',
    targetSlug: 'api-gateway',
    relationshipType: 'Communicates With',
    required: true,
    fallbackAvailable: false,
    description: 'All storefront API traffic routes through the API Gateway.',
  },
  {
    sourceSlug: 'api-gateway',
    targetSlug: 'order-service',
    relationshipType: 'Requires',
    required: true,
    fallbackAvailable: false,
    description: 'Gateway dispatches checkout and order queries synchronously to Order Service.',
  },
  {
    sourceSlug: 'api-gateway',
    targetSlug: 'authentication-service',
    relationshipType: 'Requires',
    required: true,
    fallbackAvailable: false,
    description: 'Protected routes require token introspection via Authentication Service.',
  },
  {
    sourceSlug: 'order-service',
    targetSlug: 'payment-service',
    relationshipType: 'Requires',
    required: true,
    fallbackAvailable: false,
    description: 'Order placement synchronously authorizes customer payments.',
  },
  {
    sourceSlug: 'payment-service',
    targetSlug: 'payment-gateway',
    relationshipType: 'Integrates With',
    required: true,
    fallbackAvailable: false,
    description: 'Single external card processor without failover provider configured.',
  },
  {
    sourceSlug: 'order-service',
    targetSlug: 'inventory-service',
    relationshipType: 'Requires',
    required: true,
    fallbackAvailable: false,
    description: 'Order Service reserves SKU stock before finalizing checkout.',
  },
  {
    sourceSlug: 'inventory-service',
    targetSlug: 'inventory-database',
    relationshipType: 'Reads From',
    required: true,
    fallbackAvailable: false,
    description: 'Reads and locks stock quantities in the primary Inventory Database.',
  },
  {
    sourceSlug: 'order-service',
    targetSlug: 'notification-service',
    relationshipType: 'Communicates With',
    required: false,
    fallbackAvailable: true,
    description: 'Order confirmation notifications are queued asynchronously with retry buffer.',
  },
  {
    sourceSlug: 'notification-service',
    targetSlug: 'email-provider',
    relationshipType: 'Integrates With',
    required: true,
    fallbackAvailable: true,
    description: 'Secondary SMTP relay takes over when primary email vendor experiences outages.',
  },
  {
    sourceSlug: 'authentication-service',
    targetSlug: 'user-database',
    relationshipType: 'Reads From',
    required: true,
    fallbackAvailable: false,
    description: 'Credential verification and user lookup require the User Database.',
  },
  {
    sourceSlug: 'customer-web-app',
    targetSlug: 'redis-cache',
    relationshipType: 'Reads From',
    required: false,
    fallbackAvailable: true,
    description: 'Storefront reads cached catalog responses with graceful fallback to API origin.',
  },
];

const DEMO_SIMULATION_SLUGS = [
  'payment-gateway',        // Scenario A: Payment Gateway Failure
  'inventory-database',     // Scenario B: Inventory Database Failure
  'authentication-service', // Scenario C: Authentication Service Failure
];

export async function populateDemoWorkspace(organizationId, createdByUserId, createdByName) {
  const repos = getRepos();

  // 1. Seed components idempotently by slug
  const existing = await repos.components.find({ organizationId });
  const bySlug = new Map(existing.map((c) => [c.slug, c]));

  const createdComponents = [...existing];
  for (const spec of DEMO_COMPONENTS) {
    if (!bySlug.has(spec.slug)) {
      const created = await repos.components.create({
        ...spec,
        organizationId,
      });
      bySlug.set(created.slug, created);
      createdComponents.push(created);
    }
  }

  // 2. Seed directed dependencies idempotently by sourceId->targetId
  const existingDeps = await repos.dependencies.find({ organizationId });
  const depKeys = new Set(existingDeps.map((d) => `${d.sourceId}->${d.targetId}`));
  const createdDeps = [...existingDeps];

  for (const spec of DEMO_DEPENDENCIES) {
    const source = bySlug.get(spec.sourceSlug);
    const target = bySlug.get(spec.targetSlug);
    if (!source || !target) continue;
    const key = `${source._id}->${target._id}`;
    if (!depKeys.has(key)) {
      const created = await repos.dependencies.create({
        sourceId: source._id,
        targetId: target._id,
        relationshipType: spec.relationshipType,
        required: spec.required,
        fallbackAvailable: spec.fallbackAvailable,
        description: spec.description,
        organizationId,
      });
      depKeys.add(key);
      createdDeps.push(created);
    }
  }

  // 3. Seed mitigation tasks idempotently by title
  const existingMitigations = await repos.mitigations.find({ organizationId });
  const existingTitles = new Set(existingMitigations.map((m) => m.title.toLowerCase()));
  const daysFromNow = (d) => new Date(Date.now() + d * 86400000).toISOString();

  const mitSpecs = [
    {
      title: 'Configure a secondary payment provider',
      description: 'Integrate a backup card processor behind Payment Service with automated circuit-breaker failover.',
      slug: 'payment-gateway',
      priority: 'Critical',
      assignedTo: 'Payments Team',
      status: 'Open',
      dueDate: daysFromNow(6),
    },
    {
      title: 'Introduce database replication for Inventory Database',
      description: 'Deploy synchronous standby replication and verify automated failover to eliminate single-node risk.',
      slug: 'inventory-database',
      priority: 'Critical',
      assignedTo: 'Data Platform',
      status: 'In Progress',
      dueDate: daysFromNow(12),
    },
    {
      title: 'Configure Redis failover',
      description: 'Enable Sentinel/clustered failover and cache warm-up routines to stabilize degraded cache reads.',
      slug: 'redis-cache',
      priority: 'High',
      assignedTo: 'Infrastructure Team',
      status: 'Open',
      dueDate: daysFromNow(9),
    },
    {
      title: 'Document payment recovery procedures',
      description: 'Publish step-by-step triage, webhook replay, and manual reconciliation runbooks for payment incidents.',
      slug: 'payment-service',
      priority: 'High',
      assignedTo: 'Payments Team',
      status: 'Open',
      dueDate: daysFromNow(-2), // Demonstrates overdue tracking
    },
    {
      title: 'Implement health checks for critical microservices',
      description: 'Add readiness and dependency-aware liveness probes across Order, Payment, and Inventory services.',
      slug: 'order-service',
      priority: 'Medium',
      assignedTo: 'Platform SRE',
      status: 'In Progress',
      dueDate: daysFromNow(15),
    },
    {
      title: 'Review Authentication Service availability',
      description: 'Audit multi-AZ scaling limits, token TTL fallback behavior, and rate-limit thresholds.',
      slug: 'authentication-service',
      priority: 'Medium',
      assignedTo: 'Identity & Security',
      status: 'Completed',
      dueDate: daysFromNow(-5),
    },
  ];

  let mitigationsAdded = 0;
  for (const m of mitSpecs) {
    if (existingTitles.has(m.title.toLowerCase())) continue;
    const comp = bySlug.get(m.slug);
    await repos.mitigations.create({
      title: m.title,
      description: m.description,
      componentId: comp ? comp._id : null,
      priority: m.priority,
      assignedTo: m.assignedTo,
      status: m.status,
      dueDate: m.dueDate,
      organizationId,
      createdBy: createdByUserId,
    });
    existingTitles.add(m.title.toLowerCase());
    mitigationsAdded += 1;
  }

  // 4. Seed the 3 realistic BFS failure simulations idempotently by failedComponentId
  const existingSims = await repos.simulations.find({ organizationId });
  const existingSimTargets = new Set(existingSims.map((s) => String(s.failedComponentId)));
  let simulationsAdded = 0;

  for (const slug of DEMO_SIMULATION_SLUGS) {
    const comp = bySlug.get(slug);
    if (!comp || existingSimTargets.has(String(comp._id))) continue;
    const simResult = runFailureSimulation(createdComponents, createdDeps, comp._id);
    if (simResult) {
      await repos.simulations.create({
        ...simResult,
        organizationId,
        createdBy: createdByUserId,
        createdByName: createdByName || 'Demo Architect',
      });
      existingSimTargets.add(String(comp._id));
      simulationsAdded += 1;
    }
  }

  return {
    componentsCount: createdComponents.length,
    dependenciesCount: createdDeps.length,
    mitigationsAdded,
    simulationsAdded,
  };
}
