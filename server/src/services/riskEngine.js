import { buildAdjacencyLists, getDependents } from './graphEngine.js';
import { toIdString } from '../utils/errors.js';

export const CRITICALITY_SCORES = {
  Low: 25,
  Medium: 50,
  High: 75,
  Critical: 100,
};

export function classifyRisk(score) {
  if (score >= 75) return 'Critical';
  if (score >= 50) return 'High';
  if (score >= 25) return 'Moderate';
  return 'Low';
}

/**
 * Explainable Project-Designed Risk Heuristic (0–100 scale):
 *
 *   Risk Score =
 *     0.35 * Criticality
 *   + 0.25 * Impact
 *   + 0.20 * Failure Likelihood
 *   + 0.20 * (100 - Alternative Availability Score)
 *
 * Limitation: This is a transparent heuristic designed for prioritization within
 * Dependency Radar, not a probabilistic or actuarial reliability model.
 */
export function calculateRiskProfiles(components = [], dependencies = []) {
  const { reverseAdj } = buildAdjacencyLists(components, dependencies);
  const maxPossibleDependents = Math.max(1, components.length - 1);

  return components
    .map((comp) => {
      const id = toIdString(comp._id);
      const criticalityScore = CRITICALITY_SCORES[comp.criticality] ?? 50;

      // Downstream/dependent impact based on reverse graph traversal
      const { direct, indirect, all } = getDependents(components, dependencies, id);
      const weightedDependents = direct.length * 1.0 + indirect.length * 0.7;
      const ratioImpact = (weightedDependents / maxPossibleDependents) * 70;
      const criticalBonus = all.filter((d) => d.component?.criticality === 'Critical').length * 15;
      const impactScore = Math.round(Math.min(100, ratioImpact + criticalBonus));

      // User-configurable estimated failure likelihood (0–100)
      const failureLikelihoodScore = Math.max(
        0,
        Math.min(100, Math.round(Number(comp.failureLikelihood ?? 25)))
      );

      // Alternative Availability Score reflects redundancy/fallback coverage on incoming edges
      const incoming = reverseAdj.get(id) || [];
      let alternativeAvailabilityScore = 100; // Isolated nodes impose no single-edge exposure
      if (incoming.length > 0) {
        const covered = incoming.filter((e) => e.fallbackAvailable || !e.required).length;
        alternativeAvailabilityScore = Math.round((covered / incoming.length) * 100);
      } else {
        // Standalone high-criticality nodes still benefit from redundancy reviews
        alternativeAvailabilityScore = comp.criticality === 'Critical' ? 50 : 75;
      }

      const rawScore =
        0.35 * criticalityScore +
        0.25 * impactScore +
        0.2 * failureLikelihoodScore +
        0.2 * (100 - alternativeAvailabilityScore);

      const riskScore = Math.round(Math.max(0, Math.min(100, rawScore)));
      const riskCategory = classifyRisk(riskScore);

      return {
        componentId: id,
        name: comp.name,
        slug: comp.slug,
        type: comp.type,
        environment: comp.environment,
        status: comp.status,
        criticality: comp.criticality,
        owner: comp.owner || '',
        riskScore,
        riskCategory,
        dependentCount: all.length,
        directDependentCount: direct.length,
        indirectDependentCount: indirect.length,
        factors: {
          criticality: criticalityScore,
          impact: impactScore,
          failureLikelihood: failureLikelihoodScore,
          alternativeAvailability: alternativeAvailabilityScore,
          redundancyGap: 100 - alternativeAvailabilityScore,
        },
        breakdown: {
          criticalityContribution: Number((0.35 * criticalityScore).toFixed(1)),
          impactContribution: Number((0.25 * impactScore).toFixed(1)),
          likelihoodContribution: Number((0.2 * failureLikelihoodScore).toFixed(1)),
          redundancyContribution: Number(
            (0.2 * (100 - alternativeAvailabilityScore)).toFixed(1)
          ),
        },
        explanation: buildRiskExplanation(comp, {
          criticalityScore,
          impactScore,
          failureLikelihoodScore,
          alternativeAvailabilityScore,
          dependentCount: all.length,
        }),
      };
    })
    .sort((a, b) => b.riskScore - a.riskScore);
}

function buildRiskExplanation(comp, metrics) {
  const parts = [];
  parts.push(`${comp.criticality} business criticality (${metrics.criticalityScore}/100)`);
  if (metrics.dependentCount > 0) {
    parts.push(
      `impacts ${metrics.dependentCount} dependent component${metrics.dependentCount === 1 ? '' : 's'} (${metrics.impactScore}/100)`
    );
  } else {
    parts.push('has no recorded dependents');
  }
  parts.push(`estimated failure likelihood ${metrics.failureLikelihoodScore}/100`);
  if (metrics.alternativeAvailabilityScore === 0 && metrics.dependentCount > 0) {
    parts.push('no configured fallback or optional bypass on incoming dependencies');
  } else {
    parts.push(`alternative availability ${metrics.alternativeAvailabilityScore}/100`);
  }
  return parts.join('; ') + '.';
}

/**
 * Potential Single Point of Failure (SPOF) Detection
 *
 * A component is flagged as a potential SPOF when:
 *   1. It has at least one required incoming dependency WITHOUT a configured fallback.
 *   2. Those required non-fallback relationships belong to important components (Medium+)
 *      OR cascade to multiple downstream components.
 *   3. Its failure can affect other recorded components.
 *
 * Deliberately excludes nodes whose dependents all have fallbacks or optional relationships.
 */
export function detectSinglePointsOfFailure(components = [], dependencies = []) {
  const { componentMap, reverseAdj } = buildAdjacencyLists(components, dependencies);
  const candidates = [];

  for (const comp of components) {
    const id = toIdString(comp._id);
    const incoming = reverseAdj.get(id) || [];

    const requiredNoFallbackEdges = incoming.filter((e) => e.required && !e.fallbackAvailable);
    if (requiredNoFallbackEdges.length === 0) {
      continue;
    }

    const { all } = getDependents(components, dependencies, id);
    const criticalServices = all
      .filter((d) => d.component && ['Critical', 'High'].includes(d.component.criticality))
      .map((d) => ({
        componentId: d.componentId,
        name: d.component.name,
        criticality: d.component.criticality,
      }));

    const hasImportantDirectDependent = requiredNoFallbackEdges.some((edge) => {
      const dep = componentMap.get(edge.sourceId);
      return dep && ['Critical', 'High', 'Medium'].includes(dep.criticality);
    });

    // Only flag genuine bottlenecks affecting important services or cascading across >= 2 dependents
    if (!hasImportantDirectDependent && all.length < 2) {
      continue;
    }

    const fallbackCovered = incoming.filter((e) => e.fallbackAvailable).length;
    const alternativeStatus =
      fallbackCovered === 0
        ? 'No fallback configured'
        : `${fallbackCovered} of ${incoming.length} dependents have fallback`;

    const suggestedMitigation = buildSuggestedMitigation(comp, criticalServices.length);

    candidates.push({
      componentId: id,
      name: comp.name,
      slug: comp.slug,
      type: comp.type,
      environment: comp.environment,
      criticality: comp.criticality,
      status: comp.status,
      dependentCount: all.length,
      requiredWithoutFallbackCount: requiredNoFallbackEdges.length,
      affectedCriticalServices: criticalServices,
      alternativeStatus,
      reason: `Potential SPOF: ${requiredNoFallbackEdges.length} required ${requiredNoFallbackEdges.length === 1 ? 'dependency has' : 'dependencies have'} no fallback, placing ${all.length} dependent component${all.length === 1 ? '' : 's'} at risk under the recorded dependency model.`,
      suggestedMitigation,
    });
  }

  return candidates.sort((a, b) => {
    if (b.affectedCriticalServices.length !== a.affectedCriticalServices.length) {
      return b.affectedCriticalServices.length - a.affectedCriticalServices.length;
    }
    return b.dependentCount - a.dependentCount;
  });
}

function buildSuggestedMitigation(comp, criticalDependentCount) {
  if (comp.type === 'Database' || comp.type === 'Storage') {
    return 'Configure a warm read replica or automated failover cluster, verify backup restore drills, and add health checks.';
  }
  if (comp.type === 'External Service' || comp.type === 'API') {
    return 'Add a fallback provider, circuit breaker with graceful degradation, and retry timeouts.';
  }
  if (criticalDependentCount >= 2) {
    return 'Introduce multi-instance redundancy, decouple non-critical callers via queues, and document a recovery runbook.';
  }
  return 'Introduce redundancy or a fallback path, reduce unnecessary tight coupling, and implement active health checks.';
}
