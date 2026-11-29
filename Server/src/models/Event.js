import mongoose from 'mongoose';

const requiredDocSchema = new mongoose.Schema(
  {
    type: { type: String, required: true, trim: true },
    mandatory: { type: Boolean, default: true },
    notes: { type: String, default: '' }
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    // FEATURE: Short unambiguous human-shareable join code for students.
    roomId: { type: String, unique: true, sparse: true, uppercase: true, trim: true, index: true },
    orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: Date, required: true },
    requiredDocs: { type: [requiredDocSchema], default: [] },
    verifierIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    status: { type: String, enum: ['active', 'closed'], default: 'active' }
  },
  { timestamps: true }
);

export default mongoose.model('Event', eventSchema);
