import { buildAdjacencyLists } from './graphEngine.js';
import { toIdString } from '../utils/errors.js';

const CRITICALITY_RANK = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

function severityFromImpact(rootComp, affected, degraded) {
  const critAffected = affected.filter((c) => c.criticality === 'Critical').length;
  const highAffected = affected.filter((c) => c.criticality === 'High').length;
  const total = affected.length + degraded.length;

  if (critAffected >= 1 || (affected.length >= 3 && rootComp.criticality === 'Critical')) {
    return 'Critical';
  }
  if (highAffected >= 1 || affected.length >= 2) {
    return 'High';
  }
  if (total >= 1) {
    return 'Moderate';
  }
  return 'Low';
}

/**
 * Reverse BFS Failure Simulation Engine
 *
 * Rules:
 *   1. The selected component is the root failure (never mutates stored component status).
 *   2. Traverse incoming edges in reverse dependency direction (if A -> B and B fails, A is impacted).
 *   3. A required dependency WITHOUT a fallback propagates `failed` status.
 *   4. An optional dependency OR a dependency WITH a fallback marks the dependent as `degraded`
 *      rather than automatically failed.
 *   5. In diamond graphs where node X is reached via both a degrading path and a hard-failing path,
 *      we allow a `degraded` node to be promoted to `failed` if a required non-fallback path reaches it,
 *      while preventing infinite revisits via a tracked state map.
 */
export function runFailureSimulation(components = [], dependencies = [], rootComponentId) {
  const rootId = toIdString(rootComponentId);
  const { componentMap, reverseAdj } = buildAdjacencyLists(components, dependencies);
  const rootComp = componentMap.get(rootId);

  if (!rootComp) {
    return null;
  }

  // Maps componentId -> best known impact record ('failed' overrides 'degraded')
  const impactMap = new Map();
  const affectedPaths = [];

  // BFS queue items carry current node, its propagated impact state, depth, and dependency chain path
  const queue = [
    {
      id: rootId,
      state: 'failed',
      depth: 0,
      path: [rootComp.name],
    },
  ];

  // Track visited (nodeId, state) pairs to avoid repeated traversal while still allowing
  // promotion from 'degraded' -> 'failed' when a hard-failure path arrives later.
  const visitedStates = new Set([`${rootId}:failed`]);

  while (queue.length > 0) {
    const current = queue.shift();
    const incomingEdges = reverseAdj.get(current.id) || [];

    for (const edge of incomingEdges) {
      const dependentId = edge.sourceId;
      const dependentComp = componentMap.get(dependentId);
      if (!dependentComp || dependentId === rootId) continue;

      const edgePropagatesHardFailure =
        current.state === 'failed' && edge.required && !edge.fallbackAvailable;

      const nextState = edgePropagatesHardFailure ? 'failed' : 'degraded';
      const nextDepth = current.depth + 1;
      const nextPath = [...current.path, dependentComp.name];

      let reason = '';
      if (nextState === 'failed') {
        reason = `Required "${edge.relationshipType}" dependency on ${componentMap.get(current.id).name} with no configured fallback.`;
      } else if (edge.fallbackAvailable) {
        reason = `Dependency on ${componentMap.get(current.id).name} has a configured fallback; expected degradation rather than total outage.`;
      } else if (!edge.required) {
        reason = `Optional "${edge.relationshipType}" dependency on ${componentMap.get(current.id).name}; partial feature degradation likely.`;
      } else {
        reason = `Transitive impact propagated from degraded upstream component ${componentMap.get(current.id).name}.`;
      }

      const existing = impactMap.get(dependentId);
      const shouldSet =
        !existing ||
        (existing.impactType === 'degraded' && nextState === 'failed') ||
        (existing.impactType === nextState && nextDepth < existing.depth);

      if (shouldSet) {
        impactMap.set(dependentId, {
          componentId: dependentId,
          name: dependentComp.name,
          slug: dependentComp.slug || '',
          type: dependentComp.type,
          criticality: dependentComp.criticality,
          environment: dependentComp.environment,
          depth: nextDepth,
          impactLevel: nextDepth === 1 ? 'direct' : 'indirect',
          impactType: nextState,
          reason,
          path: nextPath,
        });
      }

      const stateKey = `${dependentId}:${nextState}`;
      if (!visitedStates.has(stateKey)) {
        visitedStates.add(stateKey);
        affectedPaths.push(nextPath);
        queue.push({
          id: dependentId,
          state: nextState,
          depth: nextDepth,
          path: nextPath,
        });
      }
    }
  }

  const allEntries = Array.from(impactMap.values());

  // Compute recovery priority: root failure is #1; then failed before degraded,
  // shallower depth first, and higher criticality first.
  const sortedEntries = [...allEntries].sort((a, b) => {
    if (a.impactType !== b.impactType) return a.impactType === 'failed' ? -1 : 1;
    if (a.depth !== b.depth) return a.depth - b.depth;
    return (CRITICALITY_RANK[b.criticality] || 0) - (CRITICALITY_RANK[a.criticality] || 0);
  });

  sortedEntries.forEach((entry, idx) => {
    entry.recoveryPriority = idx + 2; // #1 is reserved for the root failed component
  });

  const affectedComponents = sortedEntries.filter((e) => e.impactType === 'failed');
  const degradedComponents = sortedEntries.filter((e) => e.impactType === 'degraded');
  const directCount = sortedEntries.filter((e) => e.impactLevel === 'direct').length;
  const indirectCount = sortedEntries.filter((e) => e.impactLevel === 'indirect').length;
  const criticalAffectedCount = sortedEntries.filter((e) => e.criticality === 'Critical').length;
  const severity = severityFromImpact(rootComp, affectedComponents, degradedComponents);

  // Deduplicate display paths while preserving shortest causal chains
  const uniquePaths = Array.from(
    new Map(affectedPaths.map((p) => [p.join(' -> '), p])).values()
  ).slice(0, 30);

  let explanation = '';
  if (sortedEntries.length === 0) {
    explanation = `No recorded components depend on ${rootComp.name}. Under the current dependency model, its failure stays isolated.`;
  } else {
    explanation = `If ${rootComp.name} fails, reverse BFS traversal identifies ${affectedComponents.length} confirmed cascading failure${affectedComponents.length === 1 ? '' : 's'} and ${degradedComponents.length} potentially degraded component${degradedComponents.length === 1 ? '' : 's'} (${directCount} direct, ${indirectCount} indirect). Stored component statuses were not modified.`;
  }

  return {
    failedComponentId: rootId,
    failedComponentName: rootComp.name,
    failedComponentCriticality: rootComp.criticality,
    affectedComponents,
    degradedComponents,
    affectedPaths: uniquePaths,
    summary: {
      totalPotentiallyAffected: sortedEntries.length,
      totalFailed: affectedComponents.length,
      totalDegraded: degradedComponents.length,
      directCount,
      indirectCount,
      criticalAffectedCount,
      severity,
      explanation,
    },
  };
}
