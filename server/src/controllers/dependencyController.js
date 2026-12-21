import { getRepos } from '../config/db.js';
import { dependencyCreateSchema, dependencyUpdateSchema } from '../validators/schemas.js';
import { AppError, isValidObjectId, toIdString } from '../utils/errors.js';
import { wouldCreateCycle } from '../services/graphEngine.js';

export async function listDependencies(req, res, next) {
  try {
    const repos = getRepos();
    const [components, dependencies] = await Promise.all([
      repos.components.find({ organizationId: req.organizationId }),
      repos.dependencies.find({ organizationId: req.organizationId }, { sort: { createdAt: -1 } }),
    ]);

    const byId = new Map(components.map((c) => [toIdString(c._id), c]));

    let enriched = dependencies
      .map((dep) => {
        const source = byId.get(toIdString(dep.sourceId));
        const target = byId.get(toIdString(dep.targetId));
        return {
          ...dep,
          source: source
            ? {
                _id: source._id,
                name: source.name,
                slug: source.slug,
                type: source.type,
                status: source.status,
                criticality: source.criticality,
                environment: source.environment,
              }
            : null,
          target: target
            ? {
                _id: target._id,
                name: target.name,
                slug: target.slug,
                type: target.type,
                status: target.status,
                criticality: target.criticality,
                environment: target.environment,
              }
            : null,
        };
      })
      .filter((d) => d.source && d.target);

    const { search, relationshipType } = req.query;
    if (search) {
      const q = String(search).toLowerCase().trim();
      enriched = enriched.filter(
        (d) =>
          d.source.name.toLowerCase().includes(q) ||
          d.target.name.toLowerCase().includes(q) ||
          (d.description || '').toLowerCase().includes(q)
      );
    }
    if (relationshipType && relationshipType !== 'All') {
      enriched = enriched.filter((d) => d.relationshipType === relationshipType);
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

export async function createDependency(req, res, next) {
  try {
    const data = dependencyCreateSchema.parse(req.body);

    if (!isValidObjectId(data.sourceId) || !isValidObjectId(data.targetId)) {
      throw new AppError('Invalid source or target component ID.', 400);
    }

    if (data.sourceId === data.targetId) {
      throw new AppError('Self-dependencies are not allowed. A component cannot depend on itself.', 400);
    }

    const repos = getRepos();
    const [source, target] = await Promise.all([
      repos.components.findOne({ _id: data.sourceId, organizationId: req.organizationId }),
      repos.components.findOne({ _id: data.targetId, organizationId: req.organizationId }),
    ]);

    if (!source || !target) {
      throw new AppError('Both source and target components must exist in your organization.', 404);
    }

    const existing = await repos.dependencies.findOne({
      organizationId: req.organizationId,
      sourceId: data.sourceId,
      targetId: data.targetId,
    });
    if (existing) {
      throw new AppError(
        `Dependency "${source.name} -> ${target.name}" already exists.`,
        409
      );
    }

    const [allComponents, allDeps] = await Promise.all([
      repos.components.find({ organizationId: req.organizationId }),
      repos.dependencies.find({ organizationId: req.organizationId }),
    ]);

    const cycleCheck = wouldCreateCycle(allComponents, allDeps, data.sourceId, data.targetId);
    if (cycleCheck.createsCycle) {
      const byId = new Map(allComponents.map((c) => [toIdString(c._id), c.name]));
      const pathNames = cycleCheck.cyclePath.map((id) => byId.get(id) || id).join(' -> ');
      throw new AppError(
        `Invalid dependency: adding "${source.name} -> ${target.name}" creates a circular dependency (${pathNames}). Remove or reverse one edge to keep the graph acyclic.`,
        400
      );
    }

    const created = await repos.dependencies.create({
      sourceId: data.sourceId,
      targetId: data.targetId,
      relationshipType: data.relationshipType,
      required: data.required,
      fallbackAvailable: data.fallbackAvailable,
      description: data.description,
      organizationId: req.organizationId,
    });

    return res.status(201).json({
      success: true,
      data: {
        ...created,
        source: { _id: source._id, name: source.name, type: source.type, status: source.status },
        target: { _id: target._id, name: target.name, type: target.type, status: target.status },
      },
      message: `Dependency "${source.name} -> ${target.name}" created.`,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateDependency(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new AppError('Invalid dependency ID.', 400);
    }

    const data = dependencyUpdateSchema.parse(req.body);
    const repos = getRepos();

    const updated = await repos.dependencies.findOneAndUpdate(
      { _id: id, organizationId: req.organizationId },
      data
    );

    if (!updated) {
      throw new AppError('Dependency not found.', 404);
    }

    return res.json({
      success: true,
      data: updated,
      message: 'Dependency updated.',
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteDependency(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new AppError('Invalid dependency ID.', 400);
    }

    const repos = getRepos();
    const existing = await repos.dependencies.findOne({
      _id: id,
      organizationId: req.organizationId,
    });

    if (!existing) {
      throw new AppError('Dependency not found.', 404);
    }

    await repos.dependencies.deleteOne({ _id: id, organizationId: req.organizationId });

    return res.json({
      success: true,
      message: 'Dependency removed.',
    });
  } catch (err) {
    next(err);
  }
}
