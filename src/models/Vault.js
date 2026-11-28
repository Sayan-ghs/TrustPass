import mongoose from 'mongoose';

const vaultSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true
    },
    merkleRoot: { type: String, required: true, lowercase: true, trim: true },
    leaves: { type: [String], default: [] }
  },
  { timestamps: true }
);

export default mongoose.model('Vault', vaultSchema);
