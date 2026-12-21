import { getRepos } from '../config/db.js';
import { simulationCreateSchema } from '../validators/schemas.js';
import { runFailureSimulation } from '../services/simulationEngine.js';
import { AppError, isValidObjectId } from '../utils/errors.js';

export async function createSimulation(req, res, next) {
  try {
    const data = simulationCreateSchema.parse(req.body);
    if (!isValidObjectId(data.failedComponentId)) {
      throw new AppError('Invalid component ID.', 400);
    }

    const repos = getRepos();
    const [components, dependencies] = await Promise.all([
      repos.components.find({ organizationId: req.organizationId }),
      repos.dependencies.find({ organizationId: req.organizationId }),
    ]);

    const result = runFailureSimulation(components, dependencies, data.failedComponentId);
    if (!result) {
      throw new AppError('Component not found in your organization.', 404);
    }

    const saved = await repos.simulations.create({
      ...result,
      organizationId: req.organizationId,
      createdBy: req.user._id,
      createdByName: req.user.name,
    });

    return res.status(201).json({
      success: true,
      data: saved,
      message: `Failure simulation completed for ${saved.failedComponentName}.`,
    });
  } catch (err) {
    next(err);
  }
}

export async function listSimulations(req, res, next) {
  try {
    const repos = getRepos();
    const simulations = await repos.simulations.find(
      { organizationId: req.organizationId },
      { sort: { createdAt: -1 } }
    );

    return res.json({
      success: true,
      data: simulations,
      total: simulations.length,
    });
  } catch (err) {
    next(err);
  }
}

export async function getSimulation(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new AppError('Invalid simulation ID.', 400);
    }

    const repos = getRepos();
    const sim = await repos.simulations.findOne({
      _id: id,
      organizationId: req.organizationId,
    });

    if (!sim) {
      throw new AppError('Simulation not found.', 404);
    }

    return res.json({
      success: true,
      data: sim,
    });
  } catch (err) {
    next(err);
  }
}
