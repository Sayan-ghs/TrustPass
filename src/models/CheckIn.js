import mongoose from 'mongoose';

const checkInSchema = new mongoose.Schema(
  {
    passId: { type: mongoose.Schema.Types.ObjectId, ref: 'Pass', required: true, index: true },
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    verifierId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    decision: { type: String, enum: ['approved', 'flagged', 'rejected'], required: true },
    flags: { type: [String], default: [] },
    note: { type: String, default: '' }
  },
  { timestamps: true }
);

export default mongoose.model('CheckIn', checkInSchema);
