import { getRepos } from '../config/db.js';
import { calculateRiskProfiles, detectSinglePointsOfFailure } from '../services/riskEngine.js';
import { toIdString } from '../utils/errors.js';

/**
 * Computes hierarchical layered positions using longest path depth from source roots
 * (nodes that no other node depends on sit at layer 0 on the left, flowing toward
 * foundational databases and external providers on the right).
 */
function computeLayeredPositions(components, dependencies) {
  const byId = new Map(components.map((c) => [toIdString(c._id), c]));
  const outgoing = new Map();
  const inDegree = new Map();

  for (const c of components) {
    const id = toIdString(c._id);
    outgoing.set(id, []);
    inDegree.set(id, 0);
  }

  for (const d of dependencies) {
    const src = toIdString(d.sourceId);
    const tgt = toIdString(d.targetId);
    if (!byId.has(src) || !byId.has(tgt)) continue;
    outgoing.get(src).push(tgt);
    inDegree.set(tgt, (inDegree.get(tgt) || 0) + 1);
  }

  const level = new Map();
  const queue = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) {
      level.set(id, 0);
      queue.push(id);
    }
  }

  while (queue.length > 0) {
    const current = queue.shift();
    const curLevel = level.get(current) || 0;
    for (const next of outgoing.get(current) || []) {
      const candidateLevel = curLevel + 1;
      if ((level.get(next) || 0) < candidateLevel) {
        level.set(next, candidateLevel);
      }
      inDegree.set(next, inDegree.get(next) - 1);
      if (inDegree.get(next) === 0) {
        queue.push(next);
      }
    }
  }

  const layers = new Map();
  for (const c of components) {
    const id = toIdString(c._id);
    const lvl = level.get(id) ?? 0;
    if (!layers.has(lvl)) layers.set(lvl, []);
    layers.get(lvl).push(id);
  }

  const positions = new Map();
  const xSpacing = 310;
  const ySpacing = 155;

  const maxLayerSize = Math.max(1, ...Array.from(layers.values()).map((arr) => arr.length));
  const totalHeight = (maxLayerSize - 1) * ySpacing;

  for (const [lvl, ids] of Array.from(layers.entries()).sort((a, b) => a[0] - b[0])) {
    const layerHeight = (ids.length - 1) * ySpacing;
    const yOffset = (totalHeight - layerHeight) / 2;
    ids.forEach((id, idx) => {
      positions.set(id, {
        x: 60 + lvl * xSpacing,
        y: 60 + yOffset + idx * ySpacing,
      });
    });
  }

  return positions;
}

export async function getGraph(req, res, next) {
  try {
    const repos = getRepos();
    const [components, dependencies] = await Promise.all([
      repos.components.find({ organizationId: req.organizationId }),
      repos.dependencies.find({ organizationId: req.organizationId }),
    ]);

    const riskProfiles = calculateRiskProfiles(components, dependencies);
    const riskById = new Map(riskProfiles.map((r) => [r.componentId, r]));
    const spofs = detectSinglePointsOfFailure(components, dependencies);
    const spofIds = new Set(spofs.map((s) => s.componentId));
    const positions = computeLayeredPositions(components, dependencies);

    const nodes = components.map((comp) => {
      const id = toIdString(comp._id);
      const risk = riskById.get(id);
      return {
        id,
        type: 'componentNode',
        position: positions.get(id) || { x: 0, y: 0 },
        data: {
          componentId: id,
          name: comp.name,
          slug: comp.slug,
          description: comp.description || '',
          componentType: comp.type,
          environment: comp.environment,
          criticality: comp.criticality,
          status: comp.status,
          owner: comp.owner || '',
          tags: comp.tags || [],
          riskScore: risk?.riskScore ?? 0,
          riskCategory: risk?.riskCategory ?? 'Low',
          dependentCount: risk?.dependentCount ?? 0,
          isSpof: spofIds.has(id),
        },
      };
    });

    const nodeIds = new Set(nodes.map((n) => n.id));
    const edges = dependencies
      .filter((d) => nodeIds.has(toIdString(d.sourceId)) && nodeIds.has(toIdString(d.targetId)))
      .map((d) => ({
        id: toIdString(d._id),
        source: toIdString(d.sourceId),
        target: toIdString(d.targetId),
        data: {
          relationshipType: d.relationshipType,
          required: Boolean(d.required),
          fallbackAvailable: Boolean(d.fallbackAvailable),
          description: d.description || '',
        },
        label: d.relationshipType,
      }));

    return res.json({
      success: true,
      data: { nodes, edges },
    });
  } catch (err) {
    next(err);
  }
}
