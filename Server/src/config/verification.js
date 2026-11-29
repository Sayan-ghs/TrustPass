import Document from '../models/Document.js';
import User from '../models/User.js';

// FEATURE: Configurable minimum issuer-verified document requirements for "verified" badge.
// Students need all `requiredAll` types PLUS at least one of `requiredOneOf`.
export const verificationRequirements = {
  requiredAll: ['aadhaar'],
  requiredOneOf: ['marksheet_10', 'marksheet_12', 'pan']
};

export async function computeVerificationStatus(userId) {
  const [verifiedDocs, user] = await Promise.all([
    Document.find({ userId, trust: 'issuer-verified' }).select('type').lean(),
    User.findById(userId).select('verificationStatus verifiedAt').lean()
  ]);

  const haveSet = new Set(verifiedDocs.map((d) => d.type));
  const haveTypes = [...haveSet];

  const missingTypes = [];
  let satisfiedCount = 0;
  const requiredCount =
    verificationRequirements.requiredAll.length +
    (verificationRequirements.requiredOneOf.length > 0 ? 1 : 0);

  for (const reqType of verificationRequirements.requiredAll) {
    if (haveSet.has(reqType)) {
      satisfiedCount += 1;
    } else {
      missingTypes.push(reqType);
    }
  }

  if (verificationRequirements.requiredOneOf.length > 0) {
    const hasOneOf = verificationRequirements.requiredOneOf.some((t) => haveSet.has(t));
    if (hasOneOf) {
      satisfiedCount += 1;
    } else {
      missingTypes.push(verificationRequirements.requiredOneOf.join(' / '));
    }
  }

  let status = 'unverified';
  if (satisfiedCount >= requiredCount && requiredCount > 0) {
    status = 'verified';
  } else if (satisfiedCount > 0 || haveTypes.length > 0) {
    status = 'partial';
  }

  const completedAt =
    status === 'verified' ? (user?.verifiedAt || new Date()) : null;

  await User.findByIdAndUpdate(userId, {
    $set: {
      verificationStatus: status,
      ...(status === 'verified' && !user?.verifiedAt ? { verifiedAt: completedAt } : {})
    }
  });

  return {
    status,
    haveTypes,
    missingTypes,
    satisfiedCount,
    requiredCount,
    completedAt
  };
}
