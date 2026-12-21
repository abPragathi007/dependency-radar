import mongoose from 'mongoose';

export const RELATIONSHIP_TYPES = [
  'Requires',
  'Communicates With',
  'Reads From',
  'Writes To',
  'Hosted On',
  'Integrates With',
];

const dependencySchema = new mongoose.Schema(
  {
    // Semantics: sourceId DEPENDS ON targetId (sourceId -> targetId)
    sourceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Component',
      required: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Component',
      required: true,
    },
    relationshipType: {
      type: String,
      enum: RELATIONSHIP_TYPES,
      required: true,
      default: 'Requires',
    },
    required: {
      type: Boolean,
      default: true,
    },
    fallbackAvailable: {
      type: Boolean,
      default: false,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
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

// Prevent duplicate directed dependency edges within an organization
dependencySchema.index(
  { organizationId: 1, sourceId: 1, targetId: 1 },
  { unique: true }
);

export const Dependency =
  mongoose.models.Dependency || mongoose.model('Dependency', dependencySchema);
