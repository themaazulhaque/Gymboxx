import mongoose from 'mongoose';

/* --------------------------------------------------------------------------
   ACHIEVEMENTS

   The proof points shown on the About page: a competition placing, a
   certification, a milestone the gym actually reached. Copy, year, category and
   the supporting image or icon all come from the admin panel — nothing here
   invents a result. An entry without an image falls back to one of the site's
   own icons, so a card can still render before a photograph exists.
   -------------------------------------------------------------------------- */

/** The sprite icons an achievement card may use when it has no photograph. */
export const ACHIEVEMENT_ICONS = ['star', 'asterisk', 'pin', 'expand', 'arrow'];

const achievementSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 160 },
    description: { type: String, default: '', trim: true, maxlength: 600 },
    year: { type: String, default: '', trim: true, maxlength: 20 },
    category: { type: String, default: '', trim: true, maxlength: 80 },
    image: { type: String, default: '', trim: true },
    alt: { type: String, default: '', trim: true, maxlength: 240 },
    icon: { type: String, default: '', trim: true, enum: ['', ...ACHIEVEMENT_ICONS] },
    position: { type: Number, default: 0 },
    published: { type: Boolean, default: true }
  },
  { timestamps: true }
);

achievementSchema.index({ position: 1 });

export const Achievement = mongoose.model('Achievement', achievementSchema);
