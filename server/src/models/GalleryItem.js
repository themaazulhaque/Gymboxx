import mongoose from 'mongoose';

/* `slot` is the mosaic position the frame occupies, chosen by the website's
   fixed repeating sequence — never by the administrator. `ratio` is the shape
   the stored file was actually cropped to. A frame uploaded before either
   existed simply has neither, and the public layout falls back to the shape its
   position in the sequence always had. */
const GALLERY_SLOTS = ['gallery', 'gallery-tall', 'gallery-cinema', 'gallery-wide'];

const galleryItemSchema = new mongoose.Schema(
  {
    image: { type: String, required: [true, 'Image is required'], trim: true },
    slot: { type: String, enum: GALLERY_SLOTS, default: '', index: true },
    ratio: { type: Number, default: null },
    caption: { type: String, default: '', trim: true, maxlength: 160 },
    alt: { type: String, default: '', trim: true, maxlength: 240 },
    position: { type: Number, default: 0 },
    published: { type: Boolean, default: true }
  },
  { timestamps: true }
);

galleryItemSchema.index({ position: 1 });

export const GalleryItem = mongoose.model('GalleryItem', galleryItemSchema);
