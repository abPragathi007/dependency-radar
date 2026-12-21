import { getRepos } from '../config/db.js';
import { componentCreateSchema, componentUpdateSchema } from '../validators/schemas.js';
import { AppError, isValidObjectId, slugify, toIdString } from '../utils/errors.js';
import { calculateRiskProfiles } from '../services/riskEngine.js';
import { getDependents, getUpstreamDependencies } from '../services/graphEngine.js';

export async function listComponents(req, res, next) {
  try {
    const repos = getRepos();
    const [components, dependencies] = await Promise.all([
      repos.components.find({ organizationId: req.organizationId }, { sort: { createdAt: -1 } }),
      repos.dependencies.find({ organizationId: req.organizationId }),
    ]);

    const riskProfiles = calculateRiskProfiles(components, dependencies);
    const riskById = new Map(riskProfiles.map((r) => [r.componentId, r]));

    let enriched = components.map((comp) => {
      const id = toIdString(comp._id);
      const risk = riskById.get(id);
      return {
        ...comp,
        riskScore: risk?.riskScore ?? 0,
        riskCategory: risk?.riskCategory ?? 'Low',
        dependentCount: risk?.dependentCount ?? 0,
      };
    });

    const { search, type, status, criticality, environment, sort } = req.query;

    if (search) {
      const q = String(search).toLowerCase().trim();
      enriched = enriched.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.slug.toLowerCase().includes(q) ||
          (c.owner || '').toLowerCase().includes(q) ||
          (c.description || '').toLowerCase().includes(q) ||
          (c.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    }
    if (type && type !== 'All') {
      enriched = enriched.filter((c) => c.type === type);
    }
    if (status && status !== 'All') {
      enriched = enriched.filter((c) => c.status === status);
    }
    if (criticality && criticality !== 'All') {
      enriched = enriched.filter((c) => c.criticality === criticality);
    }
    if (environment && environment !== 'All') {
      enriched = enriched.filter((c) => c.environment === environment);
    }

    if (sort === 'name') {
      enriched.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sort === 'risk') {
      enriched.sort((a, b) => b.riskScore - a.riskScore);
    } else if (sort === 'oldest') {
      enriched.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
    } else {
      enriched.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    }

    return res.json({
      success: true,
      data: enriched,
      total: enriched.length,
    });
  } catch (err) {
    next(err);
  }
}

export async function getComponent(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new AppError('Invalid component ID.', 400);
    }

    const repos = getRepos();
    const component = await repos.components.findOne({
      _id: id,
      organizationId: req.organizationId,
    });

    if (!component) {
      throw new AppError('Component not found.', 404);
    }

    const [allComponents, allDeps, mitigations] = await Promise.all([
      repos.components.find({ organizationId: req.organizationId }),
      repos.dependencies.find({ organizationId: req.organizationId }),
      repos.mitigations.find({ organizationId: req.organizationId, componentId: id }),
    ]);

    const riskProfile = calculateRiskProfiles(allComponents, allDeps).find(
      (r) => r.componentId === id
    );
    const dependents = getDependents(allComponents, allDeps, id);
    const upstream = getUpstreamDependencies(allComponents, allDeps, id);

    return res.json({
      success: true,
      data: {
        ...component,
        risk: riskProfile,
        dependents: dependents.direct.map((d) => ({
          componentId: d.componentId,
          name: d.component?.name,
          type: d.component?.type,
          criticality: d.component?.criticality,
          status: d.component?.status,
          relationshipType: d.edge.relationshipType,
          required: d.edge.required,
          fallbackAvailable: d.edge.fallbackAvailable,
        })),
        dependencies: upstream.map((u) => ({
          componentId: u.componentId,
          name: u.component?.name,
          type: u.component?.type,
          criticality: u.component?.criticality,
          status: u.component?.status,
          relationshipType: u.edge.relationshipType,
          required: u.edge.required,
          fallbackAvailable: u.edge.fallbackAvailable,
        })),
        mitigations,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createComponent(req, res, next) {
  try {
    const data = componentCreateSchema.parse(req.body);
    const slug = slugify(data.slug || data.name);

    if (!slug || slug.length < 2) {
      throw new AppError('Component slug must contain at least 2 alphanumeric characters.', 400);
    }

    const repos = getRepos();
    const duplicate = await repos.components.findOne({
      organizationId: req.organizationId,
      slug,
    });

    if (duplicate) {
      throw new AppError(`A component with identifier "${slug}" already exists in this workspace.`, 409);
    }

    const created = await repos.components.create({
      ...data,
      slug,
      organizationId: req.organizationId,
    });

    return res.status(201).json({
      success: true,
      data: created,
      message: `Component "${created.name}" created.`,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateComponent(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new AppError('Invalid component ID.', 400);
    }

    const data = componentUpdateSchema.parse(req.body);
    const repos = getRepos();

    const existing = await repos.components.findOne({
      _id: id,
      organizationId: req.organizationId,
    });

    if (!existing) {
      throw new AppError('Component not found.', 404);
    }

    const updatePayload = { ...data };
    if (data.slug !== undefined) {
      const normalized = slugify(data.slug || data.name || existing.name);
      if (!normalized || normalized.length < 2) {
        throw new AppError('Component slug must contain at least 2 alphanumeric characters.', 400);
      }
      if (normalized !== existing.slug) {
        const dup = await repos.components.findOne({
          organizationId: req.organizationId,
          slug: normalized,
        });
        if (dup) {
          throw new AppError(`A component with identifier "${normalized}" already exists.`, 409);
        }
      }
      updatePayload.slug = normalized;
    }

    const updated = await repos.components.findOneAndUpdate(
      { _id: id, organizationId: req.organizationId },
      updatePayload
    );

    return res.json({
      success: true,
      data: updated,
      message: `Component "${updated.name}" updated.`,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteComponent(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new AppError('Invalid component ID.', 400);
    }

    const repos = getRepos();
    const existing = await repos.components.findOne({
      _id: id,
      organizationId: req.organizationId,
    });

    if (!existing) {
      throw new AppError('Component not found.', 404);
    }

    // Safely remove associated dependencies and unlink mitigation references
    await Promise.all([
      repos.dependencies.deleteMany({ organizationId: req.organizationId, sourceId: id }),
      repos.dependencies.deleteMany({ organizationId: req.organizationId, targetId: id }),
      repos.components.deleteOne({ _id: id, organizationId: req.organizationId }),
    ]);

    const linkedMitigations = await repos.mitigations.find({
      organizationId: req.organizationId,
      componentId: id,
    });
    for (const mit of linkedMitigations) {
      await repos.mitigations.findOneAndUpdate(
        { _id: mit._id, organizationId: req.organizationId },
        { componentId: null }
      );
    }

    return res.json({
      success: true,
      message: `Component "${existing.name}" and its connected dependencies were removed.`,
    });
  } catch (err) {
    next(err);
  }
}
