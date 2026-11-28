import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectToDatabase() {
  await mongoose.connect(env.MONGODB_URI);
  console.info('Connected to MongoDB');
}
