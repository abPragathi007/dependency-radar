import mongoose from 'mongoose';

export const COMPONENT_TYPES = [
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

export const ENVIRONMENTS = ['Development', 'Staging', 'Production'];
export const CRITICALITIES = ['Low', 'Medium', 'High', 'Critical'];
export const COMPONENT_STATUSES = ['Healthy', 'Degraded', 'Failed', 'Maintenance'];

const componentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      minlength: 2,
      maxlength: 120,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 600,
      default: '',
    },
    type: {
      type: String,
      enum: COMPONENT_TYPES,
      required: true,
      default: 'Microservice',
    },
    environment: {
      type: String,
      enum: ENVIRONMENTS,
      required: true,
      default: 'Production',
    },
    criticality: {
      type: String,
      enum: CRITICALITIES,
      required: true,
      default: 'Medium',
    },
    failureLikelihood: {
      type: Number,
      min: 0,
      max: 100,
      default: 25,
    },
    status: {
      type: String,
      enum: COMPONENT_STATUSES,
      required: true,
      default: 'Healthy',
    },
    owner: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    tags: {
      type: [String],
      default: [],
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate component slugs within the same organization
componentSchema.index({ organizationId: 1, slug: 1 }, { unique: true });

export const Component =
  mongoose.models.Component || mongoose.model('Component', componentSchema);
