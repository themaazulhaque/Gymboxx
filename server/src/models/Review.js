import mongoose from 'mongoose';

export const REVIEW_STATUS = ['pending', 'approved', 'rejected'];

const reviewSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 80 },
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true,
      maxlength: 160,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Enter a valid email address']
    },
    rating: {
      type: Number,
      required: [true, 'Rating is required'],
      min: 1,
      max: 5,
      validate: { validator: Number.isInteger, message: 'Rating must be a whole number from 1 to 5' }
    },
    text: { type: String, required: [true, 'Review text is required'], trim: true, maxlength: 2000 },
    role: { type: String, default: '', trim: true, maxlength: 120 },
    date: { type: String, default: '', trim: true, maxlength: 80 },
    photo: { type: String, default: '', trim: true },
    photoName: { type: String, default: '', trim: true },
    status: { type: String, enum: REVIEW_STATUS, default: 'pending', index: true },
    featured: { type: Boolean, default: false },
    tone: { type: String, enum: ['lime', 'cobalt', 'bone'], default: 'cobalt' },
    moderationNote: { type: String, default: '', trim: true, maxlength: 500 },
    moderatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    moderatedAt: { type: Date, default: null },
    publishedAt: { type: Date, default: null },
    ipHash: { type: String, default: '' }
  },
  { timestamps: true }
);

reviewSchema.index({ status: 1, createdAt: -1 });
reviewSchema.index({ name: 'text', text: 'text' });

export const Review = mongoose.model('Review', reviewSchema);
