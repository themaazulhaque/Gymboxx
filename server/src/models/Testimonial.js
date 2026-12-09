import mongoose from 'mongoose';

const testimonialSchema = new mongoose.Schema(
  {
    index: { type: String, default: '', trim: true, maxlength: 6 },
    name: { type: String, default: '', trim: true, maxlength: 120 },
    caption: { type: String, default: '', trim: true, maxlength: 160 },
    thumb: { type: String, default: '', trim: true },
    alt: { type: String, default: '', trim: true, maxlength: 240 },
    preview: { type: String, default: '', trim: true },
    url: { type: String, default: '', trim: true, maxlength: 500 },
    tone: { type: String, enum: ['cobalt', 'ink', 'lime', 'chrome'], default: 'cobalt' },
    position: { type: Number, default: 0 },
    published: { type: Boolean, default: true }
  },
  { timestamps: true }
);

testimonialSchema.index({ position: 1 });

export const Testimonial = mongoose.model('Testimonial', testimonialSchema);
