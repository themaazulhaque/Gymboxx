import mongoose from 'mongoose';

export const ENQUIRY_STATUS = ['new', 'contacted', 'closed'];

const enquirySchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 100 },
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true,
      maxlength: 160,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Enter a valid email address']
    },
    phone: { type: String, default: '', trim: true, maxlength: 40 },
    goal: { type: String, default: '', trim: true, maxlength: 200 },
    message: { type: String, default: '', trim: true, maxlength: 2000 },
    source: { type: String, default: 'membership', trim: true, maxlength: 60 },
    status: { type: String, enum: ENQUIRY_STATUS, default: 'new', index: true },
    note: { type: String, default: '', trim: true, maxlength: 1000 },
    ipHash: { type: String, default: '' }
  },
  { timestamps: true }
);

enquirySchema.index({ status: 1, createdAt: -1 });
enquirySchema.index({ name: 'text', email: 'text', goal: 'text' });

export const Enquiry = mongoose.model('Enquiry', enquirySchema);
