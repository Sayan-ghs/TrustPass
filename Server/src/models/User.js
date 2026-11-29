import mongoose from 'mongoose';

// FIX: Added email (unique, required for password-based auth) and passwordHash fields.
// phone is kept for backward compatibility but is now optional.
const userSchema = new mongoose.Schema(
  {
    phone: { type: String, trim: true, sparse: true },
    email: { type: String, trim: true, lowercase: true, unique: true, sparse: true },
    passwordHash: { type: String },
    name: { type: String, trim: true },
    role: {
      type: String,
      enum: ['candidate', 'verifier', 'admin'],
      default: 'candidate',
      required: true
    },
    publicKey: { type: String },
    // FEATURE: Personal vault verification status & one-time onboarding state.
    verificationStatus: {
      type: String,
      enum: ['unverified', 'partial', 'verified'],
      default: 'unverified'
    },
    onboardingSeen: { type: Boolean, default: false },
    verifiedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);
