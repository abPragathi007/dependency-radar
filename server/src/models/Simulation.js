import mongoose from 'mongoose';

const affectedEntrySchema = new mongoose.Schema(
  {
    componentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Component' },
    name: { type: String, required: true },
    slug: { type: String, default: '' },
    type: { type: String, default: '' },
    criticality: { type: String, default: 'Medium' },
    environment: { type: String, default: 'Production' },
    depth: { type: Number, required: true },
    impactLevel: { type: String, enum: ['direct', 'indirect'], required: true },
    impactType: { type: String, enum: ['failed', 'degraded'], required: true },
    reason: { type: String, default: '' },
    recoveryPriority: { type: Number, default: 1 },
    path: { type: [String], default: [] },
  },
  { _id: false }
);

const simulationSchema = new mongoose.Schema(
  {
    failedComponentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Component',
      required: true,
    },
    failedComponentName: {
      type: String,
      required: true,
    },
    failedComponentCriticality: {
      type: String,
      default: 'Medium',
    },
    affectedComponents: {
      type: [affectedEntrySchema],
      default: [],
    },
    degradedComponents: {
      type: [affectedEntrySchema],
      default: [],
    },
    affectedPaths: {
      type: [[String]],
      default: [],
    },
    summary: {
      totalPotentiallyAffected: { type: Number, default: 0 },
      totalFailed: { type: Number, default: 0 },
      totalDegraded: { type: Number, default: 0 },
      directCount: { type: Number, default: 0 },
      indirectCount: { type: Number, default: 0 },
      criticalAffectedCount: { type: Number, default: 0 },
      severity: { type: String, enum: ['Low', 'Moderate', 'High', 'Critical'], default: 'Low' },
      explanation: { type: String, default: '' },
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdByName: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

simulationSchema.index({ organizationId: 1, createdAt: -1 });

export const Simulation =
  mongoose.models.Simulation || mongoose.model('Simulation', simulationSchema);
