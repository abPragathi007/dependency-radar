import { getRepos } from '../config/db.js';
import { calculateRiskProfiles, detectSinglePointsOfFailure } from '../services/riskEngine.js';
import { toIdString } from '../utils/errors.js';

export async function getDashboardSummary(req, res, next) {
  try {
    const repos = getRepos();
    const [components, dependencies, simulations, mitigations] = await Promise.all([
      repos.components.find({ organizationId: req.organizationId }),
      repos.dependencies.find({ organizationId: req.organizationId }),
      repos.simulations.find({ organizationId: req.organizationId }, { sort: { createdAt: -1 }, limit: 5 }),
      repos.mitigations.find({ organizationId: req.organizationId }),
    ]);

    const riskProfiles = calculateRiskProfiles(components, dependencies);
    const spofs = detectSinglePointsOfFailure(components, dependencies);
    const compById = new Map(components.map((c) => [toIdString(c._id), c]));

    const statusCounts = {
      Healthy: components.filter((c) => c.status === 'Healthy').length,
      Degraded: components.filter((c) => c.status === 'Degraded').length,
      Failed: components.filter((c) => c.status === 'Failed').length,
      Maintenance: components.filter((c) => c.status === 'Maintenance').length,
    };

    const riskDistribution = {
      Critical: riskProfiles.filter((r) => r.riskCategory === 'Critical').length,
      High: riskProfiles.filter((r) => r.riskCategory === 'High').length,
      Moderate: riskProfiles.filter((r) => r.riskCategory === 'Moderate').length,
      Low: riskProfiles.filter((r) => r.riskCategory === 'Low').length,
    };

    const openMitigations = mitigations.filter((m) => m.status !== 'Completed');
    const highPriorityTasks = [...openMitigations]
      .sort((a, b) => {
        const rank = { Critical: 4, High: 3, Medium: 2, Low: 1 };
        return (rank[b.priority] || 0) - (rank[a.priority] || 0);
      })
      .slice(0, 5)
      .map((m) => ({
        ...m,
        componentName: m.componentId ? compById.get(toIdString(m.componentId))?.name || null : null,
        isOverdue: Boolean(m.dueDate) && new Date(m.dueDate).getTime() < Date.now(),
      }));

    return res.json({
      success: true,
      data: {
        totals: {
          components: components.length,
          healthy: statusCounts.Healthy,
          degraded: statusCounts.Degraded,
          failed: statusCounts.Failed,
          maintenance: statusCounts.Maintenance,
          dependencies: dependencies.length,
          criticalRisks: riskDistribution.Critical,
          singlePointsOfFailure: spofs.length,
          openMitigations: openMitigations.length,
        },
        healthDistribution: [
          { name: 'Healthy', value: statusCounts.Healthy, color: '#22C55E' },
          { name: 'Degraded', value: statusCounts.Degraded, color: '#F59E0B' },
          { name: 'Failed', value: statusCounts.Failed, color: '#EF4444' },
          { name: 'Maintenance', value: statusCounts.Maintenance, color: '#60A5FA' },
        ],
        riskDistribution: [
          { name: 'Critical', value: riskDistribution.Critical, color: '#EF4444' },
          { name: 'High', value: riskDistribution.High, color: '#F59E0B' },
          { name: 'Moderate', value: riskDistribution.Moderate, color: '#60A5FA' },
          { name: 'Low', value: riskDistribution.Low, color: '#22C55E' },
        ],
        topCriticalComponents: riskProfiles.slice(0, 5),
        recentSimulations: simulations,
        highPriorityTasks,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getDashboardActivity(req, res, next) {
  try {
    const repos = getRepos();
    const [components, dependencies, simulations, mitigations] = await Promise.all([
      repos.components.find({ organizationId: req.organizationId }, { sort: { updatedAt: -1 }, limit: 6 }),
      repos.dependencies.find({ organizationId: req.organizationId }, { sort: { createdAt: -1 }, limit: 6 }),
      repos.simulations.find({ organizationId: req.organizationId }, { sort: { createdAt: -1 }, limit: 6 }),
      repos.mitigations.find({ organizationId: req.organizationId }, { sort: { updatedAt: -1 }, limit: 6 }),
    ]);

    const compNames = new Map(components.map((c) => [toIdString(c._id), c.name]));
    const allComps =
      dependencies.length > 0
        ? await repos.components.find({ organizationId: req.organizationId })
        : components;
    for (const c of allComps) compNames.set(toIdString(c._id), c.name);

    const events = [];
    for (const c of components) {
      events.push({
        id: `comp-${c._id}`,
        kind: 'component',
        title: `Component registered: ${c.name}`,
        subtitle: `${c.type} · ${c.environment} · ${c.status}`,
        timestamp: c.updatedAt || c.createdAt,
      });
    }
    for (const d of dependencies) {
      events.push({
        id: `dep-${d._id}`,
        kind: 'dependency',
        title: `Dependency mapped: ${compNames.get(toIdString(d.sourceId)) || 'Unknown'} → ${compNames.get(toIdString(d.targetId)) || 'Unknown'}`,
        subtitle: `${d.relationshipType} · ${d.required ? 'Required' : 'Optional'}`,
        timestamp: d.createdAt,
      });
    }
    for (const s of simulations) {
      events.push({
        id: `sim-${s._id}`,
        kind: 'simulation',
        title: `Simulated outage: ${s.failedComponentName}`,
        subtitle: `${s.summary?.totalFailed || 0} failed · ${s.summary?.totalDegraded || 0} degraded`,
        timestamp: s.createdAt,
      });
    }
    for (const m of mitigations) {
      events.push({
        id: `mit-${m._id}`,
        kind: 'mitigation',
        title: `Mitigation task: ${m.title}`,
        subtitle: `${m.priority} priority · ${m.status}`,
        timestamp: m.updatedAt || m.createdAt,
      });
    }

    events.sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));

    return res.json({
      success: true,
      data: events.slice(0, 10),
    });
  } catch (err) {
    next(err);
  }
}
