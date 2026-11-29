import mongoose from 'mongoose';

const telegramLinkSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true
    },
    telegramChatId: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
      index: true
    },
    linkCode: {
      type: String,
      trim: true,
      uppercase: true,
      index: true
    },
    linkCodeExpiresAt: {
      type: Date
    },
    linkedAt: {
      type: Date
    },
    lastEventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event'
    }
  },
  { timestamps: true }
);

export default mongoose.model('TelegramLink', telegramLinkSchema);
