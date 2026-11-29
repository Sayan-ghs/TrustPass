import mongoose from 'mongoose';

// FEATURE: Tracks explicit student event joins before pass generation.
const eventParticipantSchema = new mongoose.Schema(
  {
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    joinedAt: { type: Date, default: Date.now, required: true },
    status: {
      type: String,
      enum: ['joined', 'ready', 'pass_generated', 'approved', 'flagged', 'rejected'],
      default: 'joined'
    }
  },
  { timestamps: true }
);

eventParticipantSchema.index({ eventId: 1, userId: 1 }, { unique: true });

export default mongoose.model('EventParticipant', eventParticipantSchema);
