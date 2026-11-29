import mongoose from 'mongoose';

// FEATURE: In-app notifications for event approval and access requests.
const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: ['event_approved', 'access_requested'],
      required: true
    },
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event' },
    eventName: { type: String, default: '' },
    message: { type: String, required: true },
    read: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now, required: true }
  },
  { timestamps: true }
);

export default mongoose.model('Notification', notificationSchema);
