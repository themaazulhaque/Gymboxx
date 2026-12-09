import mongoose from 'mongoose';

export const ACTIVITY_TYPES = [
  'review.submitted',
  'review.approved',
  'review.rejected',
  'review.deleted',
  'trainer.created',
  'trainer.updated',
  'trainer.deleted',
  'enquiry.received',
  'enquiry.updated',
  'gallery.updated',
  'social.updated',
  'content.updated',
  'auth.login',
  'auth.failed'
];

const activitySchema = new mongoose.Schema(
  {
    type: { type: String, enum: ACTIVITY_TYPES, required: true, index: true },
    message: { type: String, required: true, trim: true, maxlength: 300 },
    actor: { type: String, default: 'system', trim: true, maxlength: 120 },
    targetType: { type: String, default: '', trim: true, maxlength: 40 },
    targetId: { type: String, default: '', trim: true, maxlength: 80 },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} }
  },
  { timestamps: true }
);

activitySchema.index({ createdAt: -1 });

export const Activity = mongoose.model('Activity', activitySchema);
