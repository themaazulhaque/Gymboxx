import mongoose from 'mongoose';

const equipmentItemSchema = new mongoose.Schema(
  {
    title: { type: String, default: '', trim: true, maxlength: 100 },
    subtitle: { type: String, default: '', trim: true, maxlength: 140 },
    image: { type: String, required: [true, 'Image is required'], trim: true },
    alt: { type: String, default: '', trim: true, maxlength: 240 },
    position: { type: Number, default: 0 },
    published: { type: Boolean, default: true }
  },
  { timestamps: true }
);

equipmentItemSchema.index({ position: 1 });

export const EquipmentItem = mongoose.model('EquipmentItem', equipmentItemSchema);
