import { getRepos } from '../config/db.js';
import { calculateRiskProfiles, detectSinglePointsOfFailure } from '../services/riskEngine.js';
import { escapeCsvCell, toIdString } from '../utils/errors.js';

export async function getReportsSummary(req, res, next) {
  try {
    const repos = getRepos();
    const [components, dependencies, simulations, mitigations] = await Promise.all([
      repos.components.find({ organizationId: req.organizationId }),
      repos.dependencies.find({ organizationId: req.organizationId }),
      repos.simulations.find({ organizationId: req.organizationId }, { sort: { createdAt: -1 }, limit: 10 }),
      repos.mitigations.find({ organizationId: req.organizationId }),
    ]);

    const riskProfiles = calculateRiskProfiles(components, dependencies);
    const spofs = detectSinglePointsOfFailure(components, dependencies);

    const riskDistribution = {
      Critical: riskProfiles.filter((r) => r.riskCategory === 'Critical').length,
      High: riskProfiles.filter((r) => r.riskCategory === 'High').length,
      Moderate: riskProfiles.filter((r) => r.riskCategory === 'Moderate').length,
      Low: riskProfiles.filter((r) => r.riskCategory === 'Low').length,
    };

    const openMitigations = mitigations.filter((m) => m.status !== 'Completed');

    return res.json({
      success: true,
      data: {
        generatedAt: new Date().toISOString(),
        totals: {
          components: components.length,
          dependencies: dependencies.length,
          spofs: spofs.length,
          openMitigations: openMitigations.length,
          simulations: simulations.length,
        },
        riskDistribution,
        highestRiskComponents: riskProfiles.slice(0, 10),
        singlePointsOfFailure: spofs,
        openMitigations,
        recentSimulations: simulations,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function exportComponentsCsv(req, res, next) {
  try {
    const repos = getRepos();
    const [components, dependencies] = await Promise.all([
      repos.components.find({ organizationId: req.organizationId }, { sort: { name: 1 } }),
      repos.dependencies.find({ organizationId: req.organizationId }),
    ]);

    const riskProfiles = calculateRiskProfiles(components, dependencies);
    const riskById = new Map(riskProfiles.map((r) => [r.componentId, r]));
    const spofSet = new Set(
      detectSinglePointsOfFailure(components, dependencies).map((s) => s.componentId)
    );

    const headers = [
      'Name',
      'Slug',
      'Type',
      'Environment',
      'Criticality',
      'Status',
      'Owner',
      'Risk Score',
      'Risk Category',
      'Dependents',
      'Potential SPOF',
      'Failure Likelihood',
      'Alternative Availability',
      'Updated At',
    ];

    const rows = components.map((c) => {
      const id = toIdString(c._id);
      const r = riskById.get(id);
      return [
        c.name,
        c.slug,
        c.type,
        c.environment,
        c.criticality,
        c.status,
        c.owner || '',
        r?.riskScore ?? 0,
        r?.riskCategory ?? 'Low',
        r?.dependentCount ?? 0,
        spofSet.has(id) ? 'Yes' : 'No',
        r?.factors.failureLikelihood ?? c.failureLikelihood ?? 0,
        r?.factors.alternativeAvailability ?? 100,
        c.updatedAt || c.createdAt || '',
      ]
        .map(escapeCsvCell)
        .join(',');
    });

    const csv = [headers.map(escapeCsvCell).join(','), ...rows].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="dependency-radar-components.csv"');
    return res.status(200).send(csv);
  } catch (err) {
    next(err);
  }
}

export async function exportDependenciesCsv(req, res, next) {
  try {
    const repos = getRepos();
    const [components, dependencies] = await Promise.all([
      repos.components.find({ organizationId: req.organizationId }),
      repos.dependencies.find({ organizationId: req.organizationId }),
    ]);

    const byId = new Map(components.map((c) => [toIdString(c._id), c]));
    const headers = [
      'Source Component',
      'Direction',
      'Target Component',
      'Relationship Type',
      'Required',
      'Fallback Available',
      'Description',
      'Created At',
    ];

    const rows = dependencies.map((d) => {
      const src = byId.get(toIdString(d.sourceId));
      const tgt = byId.get(toIdString(d.targetId));
      return [
        src?.name || d.sourceId,
        'DEPENDS ON ->',
        tgt?.name || d.targetId,
        d.relationshipType,
        d.required ? 'Yes' : 'No',
        d.fallbackAvailable ? 'Yes' : 'No',
        d.description || '',
        d.createdAt || '',
      ]
        .map(escapeCsvCell)
        .join(',');
    });

    const csv = [headers.map(escapeCsvCell).join(','), ...rows].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="dependency-radar-dependencies.csv"');
    return res.status(200).send(csv);
  } catch (err) {
    next(err);
  }
}
