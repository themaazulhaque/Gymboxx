import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Enter a valid email address']
    },
    passwordHash: { type: String, required: true, select: false },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    role: { type: String, enum: ['owner', 'admin', 'editor'], default: 'editor' },
    lastLoginAt: { type: Date, default: null },
    active: { type: Boolean, default: true },
    /* Every token carries the value this field had when it was signed.
       Signing out (or changing the password) bumps it, which retires every
       token issued before that moment — a JWT is stateless, so without this a
       signed-out or stolen token would stay valid until it expired. */
    tokenVersion: { type: Number, default: 0, select: false }
  },
  { timestamps: true }
);

userSchema.methods.setPassword = async function setPassword(plain) {
  this.passwordHash = await bcrypt.hash(plain, 12);
};

userSchema.methods.verifyPassword = function verifyPassword(plain) {
  if (!this.passwordHash) return Promise.resolve(false);
  return bcrypt.compare(plain, this.passwordHash);
};

userSchema.statics.hashPassword = plain => bcrypt.hash(plain, 12);

export const User = mongoose.model('User', userSchema);
