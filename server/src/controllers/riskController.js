import { getRepos } from '../config/db.js';
import { calculateRiskProfiles, detectSinglePointsOfFailure } from '../services/riskEngine.js';

export async function getRisks(req, res, next) {
  try {
    const repos = getRepos();
    const [components, dependencies] = await Promise.all([
      repos.components.find({ organizationId: req.organizationId }),
      repos.dependencies.find({ organizationId: req.organizationId }),
    ]);

    const profiles = calculateRiskProfiles(components, dependencies);
    const spofs = detectSinglePointsOfFailure(components, dependencies);
    const spofSet = new Set(spofs.map((s) => s.componentId));

    const distribution = {
      Critical: profiles.filter((p) => p.riskCategory === 'Critical').length,
      High: profiles.filter((p) => p.riskCategory === 'High').length,
      Moderate: profiles.filter((p) => p.riskCategory === 'Moderate').length,
      Low: profiles.filter((p) => p.riskCategory === 'Low').length,
    };

    const averageRisk =
      profiles.length > 0
        ? Math.round(profiles.reduce((sum, p) => sum + p.riskScore, 0) / profiles.length)
        : 0;

    return res.json({
      success: true,
      data: {
        components: profiles.map((p) => ({ ...p, isSpof: spofSet.has(p.componentId) })),
        distribution,
        averageRisk,
        spofCount: spofs.length,
        formula:
          'Risk Score = 0.35 × Criticality + 0.25 × Impact + 0.20 × Failure Likelihood + 0.20 × (100 - Alternative Availability)',
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getSinglePointsOfFailure(req, res, next) {
  try {
    const repos = getRepos();
    const [components, dependencies] = await Promise.all([
      repos.components.find({ organizationId: req.organizationId }),
      repos.dependencies.find({ organizationId: req.organizationId }),
    ]);

    const spofs = detectSinglePointsOfFailure(components, dependencies);

    return res.json({
      success: true,
      data: spofs,
      total: spofs.length,
      note: 'Potential single points of failure identified from the recorded dependency model and fallback configuration.',
    });
  } catch (err) {
    next(err);
  }
}
