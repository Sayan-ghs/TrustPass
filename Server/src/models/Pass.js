import mongoose from 'mongoose';

const proofNodeSchema = new mongoose.Schema(
  {
    position: { type: String, enum: ['left', 'right'], required: true },
    hash: { type: String, required: true }
  },
  { _id: false }
);

const proofSchema = new mongoose.Schema(
  {
    docType: { type: String, required: true },
    sha256: { type: String, required: true },
    proof: { type: [proofNodeSchema], default: [] }
  },
  { _id: false }
);

const docCiphertextSchema = new mongoose.Schema(
  {
    docType: { type: String, required: true },
    ciphertext: { type: String, required: true },
    iv: { type: String, required: true }
  },
  { _id: false }
);

const passSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    merkleRoot: { type: String, required: true, lowercase: true, trim: true },
    proofs: { type: [proofSchema], default: [] },
    docCiphertexts: { type: [docCiphertextSchema], default: [] },
    wrappedPassKey: { type: String, required: true },
    salt: { type: String, required: true },
    publicKey: { type: String, required: true },
    signature: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 86400 } },
    // FIX: Added shortCode for human-readable QR display and scanner lookup.
    shortCode: { type: String, unique: true, sparse: true, index: true },
    revoked: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['active', 'used', 'revoked', 'expired'],
      default: 'active'
    }
  },
  { timestamps: true }
);

export default mongoose.model('Pass', passSchema);
