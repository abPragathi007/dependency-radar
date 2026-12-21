import { z } from 'zod';
import {
  COMPONENT_TYPES,
  ENVIRONMENTS,
  CRITICALITIES,
  COMPONENT_STATUSES,
} from '../models/Component.js';
import { RELATIONSHIP_TYPES } from '../models/Dependency.js';
import { MITIGATION_PRIORITIES, MITIGATION_STATUSES } from '../models/Mitigation.js';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(100),
  email: z.string().trim().email('Enter a valid email address.').max(180),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  organizationName: z
    .string()
    .trim()
    .min(2, 'Organization name must be at least 2 characters.')
    .max(120)
    .optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export const workspaceSchema = z.object({
  organizationName: z.string().trim().min(2, 'Organization name must be at least 2 characters.').max(120),
  userName: z.string().trim().min(2, 'Name must be at least 2 characters.').max(100).optional(),
});

export const componentCreateSchema = z.object({
  name: z.string().trim().min(2, 'Component name must be at least 2 characters.').max(120),
  slug: z.string().trim().max(120).optional(),
  description: z.string().trim().max(600).optional().default(''),
  type: z.enum(COMPONENT_TYPES).default('Microservice'),
  environment: z.enum(ENVIRONMENTS).default('Production'),
  criticality: z.enum(CRITICALITIES).default('Medium'),
  failureLikelihood: z.coerce.number().min(0).max(100).default(25),
  status: z.enum(COMPONENT_STATUSES).default('Healthy'),
  owner: z.string().trim().max(120).optional().default(''),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional().default([]),
});

export const componentUpdateSchema = componentCreateSchema.partial();

export const dependencyCreateSchema = z.object({
  sourceId: z.string().trim().min(1, 'Source component is required.'),
  targetId: z.string().trim().min(1, 'Target component is required.'),
  relationshipType: z.enum(RELATIONSHIP_TYPES).default('Requires'),
  required: z.boolean().default(true),
  fallbackAvailable: z.boolean().default(false),
  description: z.string().trim().max(500).optional().default(''),
});

export const dependencyUpdateSchema = z.object({
  relationshipType: z.enum(RELATIONSHIP_TYPES).optional(),
  required: z.boolean().optional(),
  fallbackAvailable: z.boolean().optional(),
  description: z.string().trim().max(500).optional(),
});

export const simulationCreateSchema = z.object({
  failedComponentId: z.string().trim().min(1, 'Select a component to simulate.'),
});

export const mitigationCreateSchema = z.object({
  title: z.string().trim().min(3, 'Task title must be at least 3 characters.').max(160),
  description: z.string().trim().max(1000).optional().default(''),
  componentId: z.string().trim().nullable().optional(),
  priority: z.enum(MITIGATION_PRIORITIES).default('Medium'),
  assignedTo: z.string().trim().max(120).optional().default(''),
  status: z.enum(MITIGATION_STATUSES).default('Open'),
  dueDate: z.string().trim().nullable().optional(),
});

export const mitigationUpdateSchema = mitigationCreateSchema.partial();
