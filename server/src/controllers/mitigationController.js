import { getRepos } from '../config/db.js';
import { mitigationCreateSchema, mitigationUpdateSchema } from '../validators/schemas.js';
import { AppError, isValidObjectId, toIdString } from '../utils/errors.js';

export async function listMitigations(req, res, next) {
  try {
    const repos = getRepos();
    const [mitigations, components] = await Promise.all([
      repos.mitigations.find({ organizationId: req.organizationId }, { sort: { createdAt: -1 } }),
      repos.components.find({ organizationId: req.organizationId }),
    ]);

    const byId = new Map(components.map((c) => [toIdString(c._id), c]));
    const now = Date.now();

    let enriched = mitigations.map((m) => {
      const comp = m.componentId ? byId.get(toIdString(m.componentId)) : null;
      const isOverdue =
        Boolean(m.dueDate) &&
        m.status !== 'Completed' &&
        new Date(m.dueDate).getTime() < now;
      return {
        ...m,
        componentName: comp?.name || null,
        componentCriticality: comp?.criticality || null,
        isOverdue,
      };
    });

    const { priority, status, overdue } = req.query;
    if (priority && priority !== 'All') {
      enriched = enriched.filter((m) => m.priority === priority);
    }
    if (status && status !== 'All') {
      enriched = enriched.filter((m) => m.status === status);
    }
    if (overdue === 'true') {
      enriched = enriched.filter((m) => m.isOverdue);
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

export async function createMitigation(req, res, next) {
  try {
    const data = mitigationCreateSchema.parse(req.body);
    const repos = getRepos();

    let validComponentId = null;
    if (data.componentId) {
      if (!isValidObjectId(data.componentId)) {
        throw new AppError('Invalid related component ID.', 400);
      }
      const comp = await repos.components.findOne({
        _id: data.componentId,
        organizationId: req.organizationId,
      });
      if (!comp) {
        throw new AppError('Related component not found in your organization.', 404);
      }
      validComponentId = comp._id;
    }

    const created = await repos.mitigations.create({
      title: data.title,
      description: data.description,
      componentId: validComponentId,
      priority: data.priority,
      assignedTo: data.assignedTo,
      status: data.status,
      dueDate: data.dueDate ? new Date(data.dueDate).toISOString() : null,
      organizationId: req.organizationId,
      createdBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      data: created,
      message: 'Mitigation task created.',
    });
  } catch (err) {
    next(err);
  }
}

export async function updateMitigation(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new AppError('Invalid mitigation task ID.', 400);
    }

    const data = mitigationUpdateSchema.parse(req.body);
    const repos = getRepos();

    const payload = { ...data };
    if (data.componentId !== undefined) {
      if (data.componentId === null || data.componentId === '') {
        payload.componentId = null;
      } else {
        if (!isValidObjectId(data.componentId)) {
          throw new AppError('Invalid related component ID.', 400);
        }
        const comp = await repos.components.findOne({
          _id: data.componentId,
          organizationId: req.organizationId,
        });
        if (!comp) {
          throw new AppError('Related component not found in your organization.', 404);
        }
        payload.componentId = comp._id;
      }
    }
    if (data.dueDate !== undefined) {
      payload.dueDate = data.dueDate ? new Date(data.dueDate).toISOString() : null;
    }

    const updated = await repos.mitigations.findOneAndUpdate(
      { _id: id, organizationId: req.organizationId },
      payload
    );

    if (!updated) {
      throw new AppError('Mitigation task not found.', 404);
    }

    return res.json({
      success: true,
      data: updated,
      message: 'Mitigation task updated.',
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteMitigation(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new AppError('Invalid mitigation task ID.', 400);
    }

    const repos = getRepos();
    const existing = await repos.mitigations.findOne({
      _id: id,
      organizationId: req.organizationId,
    });

    if (!existing) {
      throw new AppError('Mitigation task not found.', 404);
    }

    await repos.mitigations.deleteOne({ _id: id, organizationId: req.organizationId });

    return res.json({
      success: true,
      message: 'Mitigation task deleted.',
    });
  } catch (err) {
    next(err);
  }
}
