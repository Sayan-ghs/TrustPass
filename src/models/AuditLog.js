import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    passId: { type: mongoose.Schema.Types.ObjectId, ref: 'Pass', index: true },
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', index: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actorRole: { type: String, enum: ['candidate', 'verifier', 'admin'], required: true },
    action: {
      type: String,
      enum: ['pass_created', 'pass_viewed', 'doc_viewed', 'decision', 'pass_revoked'],
      required: true
    },
    docType: { type: String },
    ip: { type: String },
    at: { type: Date, default: Date.now, required: true }
  },
  { timestamps: true }
);

export default mongoose.model('AuditLog', auditLogSchema);
