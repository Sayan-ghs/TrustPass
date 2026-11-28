import mongoose from 'mongoose';

// FEATURE: Ephemeral DigiLocker OAuth2 + PKCE session with automatic 10-minute TTL expiry.
const digilockerSessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    state: { type: String, required: true, unique: true, index: true },
    codeVerifier: { type: String, required: true },
    clientOrigin: { type: String, default: '' },
    accessToken: { type: String, default: null },
    status: {
      type: String,
      enum: ['pending', 'connected', 'disconnected', 'error'],
      default: 'pending'
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expireAfterSeconds: 0 }
    }
  },
  { timestamps: true }
);

export default mongoose.model('DigilockerSession', digilockerSessionSchema);
