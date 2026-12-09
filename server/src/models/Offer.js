import mongoose from 'mongoose';

const offerSchema = new mongoose.Schema(
  {
    label: { type: String, required: [true, 'Label is required'], trim: true, maxlength: 80 },
    tone: { type: String, enum: ['lime', 'plain'], default: 'plain' },
    position: { type: Number, default: 0 },
    published: { type: Boolean, default: true }
  },
  { timestamps: true }
);

offerSchema.index({ position: 1 });

export const Offer = mongoose.model('Offer', offerSchema);
