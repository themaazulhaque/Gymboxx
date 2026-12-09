import mongoose from 'mongoose';

const galleryItemSchema = new mongoose.Schema(
  {
    image: { type: String, required: [true, 'Image is required'], trim: true },
    caption: { type: String, default: '', trim: true, maxlength: 160 },
    alt: { type: String, default: '', trim: true, maxlength: 240 },
    position: { type: Number, default: 0 },
    published: { type: Boolean, default: true }
  },
  { timestamps: true }
);

galleryItemSchema.index({ position: 1 });

export const GalleryItem = mongoose.model('GalleryItem', galleryItemSchema);
