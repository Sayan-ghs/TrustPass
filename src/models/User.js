import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    phone: { type: String, required: true, unique: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    name: { type: String, trim: true },
    role: {
      type: String,
      enum: ['candidate', 'verifier', 'admin'],
      default: 'candidate',
      required: true
    },
    publicKey: { type: String }
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);
