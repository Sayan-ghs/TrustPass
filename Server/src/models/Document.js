import mongoose from 'mongoose';

const metadataSchema = new mongoose.Schema(
  {
    name: { type: String },
    dob: { type: Date },
    fileSizeKB: { type: Number, min: 0 },
    issuedOn: { type: Date },
    expiresOn: { type: Date }
  },
  { _id: false }
);

const documentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, required: true, trim: true },
    ciphertext: { type: String, required: true },
    iv: { type: String, required: true },
    sha256: { type: String, required: true, lowercase: true, trim: true },
    trust: {
      type: String,
      enum: ['issuer-verified', 'self-declared'],
      default: 'self-declared'
    },
    // FEATURE: Track origin so DigiLocker-imported docs are distinguishable from manual uploads.
    source: {
      type: String,
      enum: ['upload', 'digilocker'],
      default: 'upload'
    },
    issuerId: { type: String },
    issuerSig: { type: String },
    metadata: { type: metadataSchema, default: () => ({}) }
  },
  { timestamps: true }
);

// FIX: Deduplicate only on identical content (userId + sha256), allowing multiple
// distinct documents of the same type in a user's vault.
documentSchema.index({ userId: 1, sha256: 1 }, { unique: true });

export default mongoose.model('Document', documentSchema);
