import mongoose from 'mongoose';

/* Equipment plates are one fixed shape: the layout decides it, the administrator
   only positions the photograph inside it. `slot` records which registry entry
   chose the ratio and `ratio` records the shape actually stored, so a card can
   render the file as it was cropped rather than cropping it again with CSS. */
const equipmentItemSchema = new mongoose.Schema(
  {
    title: { type: String, default: '', trim: true, maxlength: 100 },
    subtitle: { type: String, default: '', trim: true, maxlength: 140 },
    image: { type: String, required: [true, 'Image is required'], trim: true },
    slot: { type: String, default: 'equipment', index: true },
    ratio: { type: Number, default: null },
    alt: { type: String, default: '', trim: true, maxlength: 240 },
    position: { type: Number, default: 0 },
    published: { type: Boolean, default: true }
  },
  { timestamps: true }
);

equipmentItemSchema.index({ position: 1 });

export const EquipmentItem = mongoose.model('EquipmentItem', equipmentItemSchema);
