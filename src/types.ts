export type ComponentType =
  | 'Application'
  | 'Microservice'
  | 'API'
  | 'Database'
  | 'Cloud Infrastructure'
  | 'External Service'
  | 'Message Queue'
  | 'Storage'
  | 'Other';

export type EnvironmentType = 'Development' | 'Staging' | 'Production';
export type CriticalityLevel = 'Low' | 'Medium' | 'High' | 'Critical';
export type ComponentStatus = 'Healthy' | 'Degraded' | 'Failed' | 'Maintenance';
export type RelationshipType =
  | 'Requires'
  | 'Communicates With'
  | 'Reads From'
  | 'Writes To'
  | 'Hosted On'
  | 'Integrates With';

export type RiskCategory = 'Low' | 'Moderate' | 'High' | 'Critical';
export type MitigationPriority = 'Critical' | 'High' | 'Medium' | 'Low';
export type MitigationStatus = 'Open' | 'In Progress' | 'Completed';

export interface User {
  _id: string;
  name: string;
  email: string;
  role: string;
  organizationId: string;
  createdAt?: string;
}

export interface Organization {
  _id: string;
  name: string;
  description?: string;
  isDemo?: boolean;
  createdAt?: string;
}

export interface DatabaseStatus {
  connected: boolean;
  mode: 'mongodb' | 'ephemeral-memory';
  configured: boolean;
  lastError?: string | null;
}

export interface InfraComponent {
  _id: string;
  name: string;
  slug: string;
  description: string;
  type: ComponentType;
  environment: EnvironmentType;
  criticality: CriticalityLevel;
  failureLikelihood: number;
  status: ComponentStatus;
  owner: string;
  tags: string[];
  riskScore?: number;
  riskCategory?: RiskCategory;
  dependentCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface DependencyEdge {
  _id: string;
  sourceId: string;
  targetId: string;
  relationshipType: RelationshipType;
  required: boolean;
  fallbackAvailable: boolean;
  description: string;
  createdAt: string;
  source?: {
    _id: string;
    name: string;
    slug: string;
    type: ComponentType;
    status: ComponentStatus;
    criticality: CriticalityLevel;
    environment: EnvironmentType;
  };
  target?: {
    _id: string;
    name: string;
    slug: string;
    type: ComponentType;
    status: ComponentStatus;
    criticality: CriticalityLevel;
    environment: EnvironmentType;
  };
}

export interface RiskProfile {
  componentId: string;
  name: string;
  slug: string;
  type: ComponentType;
  environment: EnvironmentType;
  status: ComponentStatus;
  criticality: CriticalityLevel;
  owner: string;
  riskScore: number;
  riskCategory: RiskCategory;
  dependentCount: number;
  directDependentCount: number;
  indirectDependentCount: number;
  isSpof?: boolean;
  factors: {
    criticality: number;
    impact: number;
    failureLikelihood: number;
    alternativeAvailability: number;
    redundancyGap: number;
  };
  breakdown: {
    criticalityContribution: number;
    impactContribution: number;
    likelihoodContribution: number;
    redundancyContribution: number;
  };
  explanation: string;
}

export interface SpofCandidate {
  componentId: string;
  name: string;
  slug: string;
  type: ComponentType;
  environment: EnvironmentType;
  criticality: CriticalityLevel;
  status: ComponentStatus;
  dependentCount: number;
  requiredWithoutFallbackCount: number;
  affectedCriticalServices: Array<{
    componentId: string;
    name: string;
    criticality: CriticalityLevel;
  }>;
  alternativeStatus: string;
  reason: string;
  suggestedMitigation: string;
}

export interface SimulationAffectedEntry {
  componentId: string;
  name: string;
  slug: string;
  type: string;
  criticality: CriticalityLevel;
  environment: string;
  depth: number;
  impactLevel: 'direct' | 'indirect';
  impactType: 'failed' | 'degraded';
  reason: string;
  recoveryPriority: number;
  path: string[];
}

export interface SimulationRecord {
  _id: string;
  failedComponentId: string;
  failedComponentName: string;
  failedComponentCriticality: CriticalityLevel;
  affectedComponents: SimulationAffectedEntry[];
  degradedComponents: SimulationAffectedEntry[];
  affectedPaths: string[][];
  summary: {
    totalPotentiallyAffected: number;
    totalFailed: number;
    totalDegraded: number;
    directCount: number;
    indirectCount: number;
    criticalAffectedCount: number;
    severity: RiskCategory;
    explanation: string;
  };
  createdByName: string;
  createdAt: string;
}

export interface MitigationTask {
  _id: string;
  title: string;
  description: string;
  componentId: string | null;
  componentName?: string | null;
  componentCriticality?: CriticalityLevel | null;
  priority: MitigationPriority;
  assignedTo: string;
  status: MitigationStatus;
  dueDate: string | null;
  isOverdue?: boolean;
  createdAt: string;
  updatedAt: string;
}

export const COMPONENT_TYPES: ComponentType[] = [
  'Application',
  'Microservice',
  'API',
  'Database',
  'Cloud Infrastructure',
  'External Service',
  'Message Queue',
  'Storage',
  'Other',
];

export const ENVIRONMENTS: EnvironmentType[] = ['Development', 'Staging', 'Production'];
export const CRITICALITIES: CriticalityLevel[] = ['Low', 'Medium', 'High', 'Critical'];
export const COMPONENT_STATUSES: ComponentStatus[] = ['Healthy', 'Degraded', 'Failed', 'Maintenance'];
export const RELATIONSHIP_TYPES: RelationshipType[] = [
  'Requires',
  'Communicates With',
  'Reads From',
  'Writes To',
  'Hosted On',
  'Integrates With',
];
export const MITIGATION_PRIORITIES: MitigationPriority[] = ['Critical', 'High', 'Medium', 'Low'];
export const MITIGATION_STATUSES: MitigationStatus[] = ['Open', 'In Progress', 'Completed'];
