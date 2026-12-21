import { toIdString } from '../utils/errors.js';

/**
 * Graph Engine
 *
 * Directed edge semantics:
 *   sourceId -> targetId means "sourceId DEPENDS ON targetId".
 *   Example: Order Service -> Payment Service (Order Service depends on Payment Service).
 *
 * Two adjacency maps are maintained:
 *   - forwardAdj[A]: dependencies that A relies on (outgoing edges A -> B)
 *   - reverseAdj[B]: components that depend on B (incoming edges A -> B)
 *
 * Failure impact flows along reverseAdj because when B fails, every A that depends on B is impacted.
 */
export function buildAdjacencyLists(components = [], dependencies = []) {
  const componentMap = new Map();
  const forwardAdj = new Map();
  const reverseAdj = new Map();

  for (const comp of components) {
    const id = toIdString(comp._id);
    componentMap.set(id, comp);
    forwardAdj.set(id, []);
    reverseAdj.set(id, []);
  }

  for (const dep of dependencies) {
    const sourceId = toIdString(dep.sourceId);
    const targetId = toIdString(dep.targetId);

    if (!componentMap.has(sourceId) || !componentMap.has(targetId)) {
      continue;
    }

    const edge = {
      id: toIdString(dep._id),
      sourceId,
      targetId,
      relationshipType: dep.relationshipType || 'Requires',
      required: Boolean(dep.required),
      fallbackAvailable: Boolean(dep.fallbackAvailable),
      description: dep.description || '',
    };

    forwardAdj.get(sourceId).push(edge);
    reverseAdj.get(targetId).push(edge);
  }

  return { componentMap, forwardAdj, reverseAdj };
}

/**
 * Checks if adding directed edge `sourceId -> targetId` would introduce a cycle.
 *
 * Reasoning:
 *   A cycle exists after adding A -> B if and only if A is already reachable from B
 *   by following existing forward dependency edges (B -> ... -> A).
 */
export function wouldCreateCycle(components, dependencies, sourceId, targetId) {
  const src = toIdString(sourceId);
  const tgt = toIdString(targetId);

  if (src === tgt) {
    return { createsCycle: true, cyclePath: [src, tgt] };
  }

  const { forwardAdj } = buildAdjacencyLists(components, dependencies);
  const visited = new Set();
  const queue = [[tgt, [src, tgt]]];

  while (queue.length > 0) {
    const [current, path] = queue.shift();
    if (visited.has(current)) continue;
    visited.add(current);

    const neighbors = forwardAdj.get(current) || [];
    for (const edge of neighbors) {
      if (edge.targetId === src) {
        return { createsCycle: true, cyclePath: [...path, edge.targetId] };
      }
      if (!visited.has(edge.targetId)) {
        queue.push([edge.targetId, [...path, edge.targetId]]);
      }
    }
  }

  return { createsCycle: false, cyclePath: [] };
}

/**
 * Detects whether the entire dependency graph currently contains any directed cycles.
 */
export function detectCycles(components, dependencies) {
  const { forwardAdj, componentMap } = buildAdjacencyLists(components, dependencies);
  const state = new Map(); // 0 = unvisited, 1 = visiting, 2 = visited
  const cycles = [];

  function dfs(nodeId, stack) {
    state.set(nodeId, 1);
    const edges = forwardAdj.get(nodeId) || [];

    for (const edge of edges) {
      const next = edge.targetId;
      const nextState = state.get(next) || 0;
      if (nextState === 1) {
        const cycleStart = stack.indexOf(next);
        if (cycleStart !== -1) {
          cycles.push([...stack.slice(cycleStart), next]);
        }
      } else if (nextState === 0) {
        dfs(next, [...stack, next]);
      }
    }

    state.set(nodeId, 2);
  }

  for (const id of componentMap.keys()) {
    if ((state.get(id) || 0) === 0) {
      dfs(id, [id]);
    }
  }

  return cycles;
}

/**
 * Returns direct and indirect dependents of a component using reverse BFS.
 */
export function getDependents(components, dependencies, componentId) {
  const rootId = toIdString(componentId);
  const { reverseAdj, componentMap } = buildAdjacencyLists(components, dependencies);
  if (!componentMap.has(rootId)) {
    return { direct: [], indirect: [], all: [] };
  }

  const visited = new Set([rootId]);
  const queue = [{ id: rootId, depth: 0 }];
  const direct = [];
  const indirect = [];

  while (queue.length > 0) {
    const { id, depth } = queue.shift();
    const incoming = reverseAdj.get(id) || [];

    for (const edge of incoming) {
      const dependentId = edge.sourceId;
      if (visited.has(dependentId)) continue;
      visited.add(dependentId);

      const entry = {
        componentId: dependentId,
        component: componentMap.get(dependentId),
        depth: depth + 1,
        edge,
      };

      if (depth + 1 === 1) {
        direct.push(entry);
      } else {
        indirect.push(entry);
      }

      queue.push({ id: dependentId, depth: depth + 1 });
    }
  }

  return { direct, indirect, all: [...direct, ...indirect] };
}

/**
 * Returns all components that a given component directly depends on (forward edges).
 */
export function getUpstreamDependencies(components, dependencies, componentId) {
  const rootId = toIdString(componentId);
  const { forwardAdj, componentMap } = buildAdjacencyLists(components, dependencies);
  const edges = forwardAdj.get(rootId) || [];
  return edges
    .filter((e) => componentMap.has(e.targetId))
    .map((e) => ({
      componentId: e.targetId,
      component: componentMap.get(e.targetId),
      edge: e,
    }));
}
