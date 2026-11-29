import mongoose from 'mongoose';

// FEATURE: Per-document explicit access request from organizer to candidate.
const documentAccessRequestSchema = new mongoose.Schema(
  {
    passId: { type: mongoose.Schema.Types.ObjectId, ref: 'Pass', required: true, index: true },
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    candidateId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    documentType: { type: String, required: true, trim: true },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['pending', 'granted', 'denied'],
      default: 'pending'
    },
    requestedAt: { type: Date, default: Date.now, required: true },
    respondedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

documentAccessRequestSchema.index({ passId: 1, documentType: 1 });

export default mongoose.model('DocumentAccessRequest', documentAccessRequestSchema);
