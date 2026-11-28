import mongoose from 'mongoose';
import { connectToDatabase } from './config/db.js';
import Document from './models/Document.js';
import Event from './models/Event.js';
import User from './models/User.js';
import Vault from './models/Vault.js';

const requiredDocs = [
  { type: 'aadhaar', mandatory: true, notes: 'Government photo ID' },
  { type: 'pan', mandatory: true, notes: 'PAN card' },
  { type: 'marksheet_10', mandatory: true, notes: 'Class 10 marksheet' },
  { type: 'marksheet_12', mandatory: true, notes: 'Class 12 marksheet' },
  { type: 'photo', mandatory: true, notes: 'Recent passport-size photo' }
];

async function seed() {
  let connected = false;
  try {
    await connectToDatabase();
    connected = true;

    const [verifier, rahul, priya] = await Promise.all([
      User.findOneAndUpdate(
        { phone: '9000000001' },
        { $set: { name: 'TrustPass Verifier', role: 'verifier' } },
        { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
      ),
      User.findOneAndUpdate(
        { phone: '9000000002' },
        { $set: { name: 'Rahul Kumar Sen', role: 'candidate' } },
        { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
      ),
      User.findOneAndUpdate(
        { phone: '9000000003' },
        { $set: { name: 'Priya Das', role: 'candidate' } },
        { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
      )
    ]);

    const eventDate = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000);
    const event = await Event.findOneAndUpdate(
      { name: 'Campus Placement Drive', orgId: verifier._id },
      {
        $set: {
          date: eventDate,
          requiredDocs,
          verifierIds: [verifier._id],
          status: 'active'
        }
      },
      { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
    );

    let hashCounter = 1;
    const fakeHash = () => (hashCounter++).toString(16).repeat(64);
    const demoCiphertext = 'AA==';
    const demoIv = 'AAAAAAAAAAAAAAAAAAAAAA==';

    for (const candidate of [rahul, priya]) {
      const leaves = [];
      for (const type of requiredDocs.map((item) => item.type)) {
        const sha256 = fakeHash();
        leaves.push(sha256);
        const candidateName = candidate.id === priya.id ? 'Priya Das' : 'Rahul Kumar Sen';
        const metadataName = candidate.id === priya.id && type === 'pan'
          ? 'Priya Dey'
          : candidateName;

        await Document.findOneAndUpdate(
          { userId: candidate._id, type },
          {
            $set: {
              ciphertext: demoCiphertext,
              iv: demoIv,
              sha256,
              trust: 'self-declared',
              metadata: {
                name: metadataName,
                dob: new Date('2002-04-15T00:00:00.000Z'),
                fileSizeKB: type === 'photo' ? 100 : undefined,
                issuedOn: new Date('2024-01-01T00:00:00.000Z'),
                expiresOn: new Date(eventDate.getTime() + 365 * 24 * 60 * 60 * 1000)
              }
            }
          },
          { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
        );
      }

      // Seed data uses opaque demo hashes; real clients must supply their own Merkle tree.
      const demoRoot = candidate.id === priya.id ? 'e'.repeat(64) : 'f'.repeat(64);
      await Vault.findOneAndUpdate(
        { userId: candidate._id },
        { $set: { merkleRoot: demoRoot, leaves } },
        { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
      );
    }

    console.log(JSON.stringify({
      verifierId: verifier.id,
      rahulId: rahul.id,
      priyaId: priya.id,
      eventId: event.id
    }, null, 2));
  } finally {
    if (connected) {
      await mongoose.disconnect();
    }
  }
}

seed().catch((error) => {
  console.error('Failed to seed TrustPass demo data:', error);
  process.exitCode = 1;
});
