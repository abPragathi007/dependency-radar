import mongoose from 'mongoose';

export const MITIGATION_PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];
export const MITIGATION_STATUSES = ['Open', 'In Progress', 'Completed'];

const mitigationSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 160,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    componentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Component',
      default: null,
    },
    priority: {
      type: String,
      enum: MITIGATION_PRIORITIES,
      default: 'Medium',
    },
    assignedTo: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    status: {
      type: String,
      enum: MITIGATION_STATUSES,
      default: 'Open',
    },
    dueDate: {
      type: Date,
      default: null,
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
  },
  {
    timestamps: true,
  }
);

mitigationSchema.index({ organizationId: 1, status: 1 });

export const Mitigation =
  mongoose.models.Mitigation || mongoose.model('Mitigation', mitigationSchema);
