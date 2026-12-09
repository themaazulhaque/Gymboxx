import mongoose from 'mongoose';

const factSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 60 },
    value: { type: String, required: true, trim: true, maxlength: 160 }
  },
  { _id: false }
);

const trainerSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 100 },
    role: { type: String, default: 'Specialism to be confirmed', trim: true, maxlength: 160 },
    quote: { type: String, default: '', trim: true, maxlength: 400 },
    bio: { type: String, default: '', trim: true, maxlength: 2000 },
    focus: { type: [String], default: [] },
    facts: { type: [factSchema], default: [] },
    image: { type: String, default: '', trim: true },
    alt: { type: String, default: '', trim: true, maxlength: 240 },
    position: { type: Number, default: 0 },
    published: { type: Boolean, default: true },
    isPlaceholder: { type: Boolean, default: true }
  },
  { timestamps: true }
);

trainerSchema.index({ position: 1 });

export const Trainer = mongoose.model('Trainer', trainerSchema);
