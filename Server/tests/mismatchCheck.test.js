import assert from 'node:assert/strict';
import test from 'node:test';
import {
  checkVaultMismatches,
  normalizePersonName
} from '../src/services/callLetter/mismatchCheck.js';

test('normalizePersonName treats spacing/case variants as equal but distinguishes abbreviations', () => {
  assert.equal(normalizePersonName('Rahul Kumar Sen '), normalizePersonName('rahul kumar sen'));
  assert.notEqual(normalizePersonName('Rahul Kr. Sen'), normalizePersonName('Rahul Kumar Sen'));
});

test('name_mismatch flags "Rahul Kr. Sen" vs "Rahul Kumar Sen" and ignores case/whitespace', () => {
  const flagged = checkVaultMismatches({
    requiredDocs: [{ type: 'aadhaar', mandatory: true }, { type: 'pan', mandatory: true }],
    vaultDocs: [
      { type: 'aadhaar', metadata: { name: 'Rahul Kr. Sen' } },
      { type: 'pan', metadata: { name: 'Rahul Kumar Sen' } }
    ]
  });
  assert.ok(flagged.some((p) => p.issue === 'name_mismatch' && p.severity === 'high'));

  const clean = checkVaultMismatches({
    requiredDocs: [{ type: 'aadhaar', mandatory: true }, { type: 'pan', mandatory: true }],
    vaultDocs: [
      { type: 'aadhaar', metadata: { name: 'Rahul Kumar Sen ' } },
      { type: 'pan', metadata: { name: 'rahul kumar sen' } }
    ]
  });
  assert.equal(clean.filter((p) => p.issue === 'name_mismatch').length, 0);
});

test('dob_mismatch flags different dates of birth across documents', () => {
  const problems = checkVaultMismatches({
    requiredDocs: [{ type: 'aadhaar', mandatory: true }],
    vaultDocs: [
      { type: 'aadhaar', metadata: { name: 'Priya', dob: '2002-05-10' } },
      { type: 'marksheet_10', metadata: { name: 'Priya', dob: '2002-05-11' } }
    ]
  });
  assert.ok(problems.some((p) => p.issue === 'dob_mismatch' && p.severity === 'high'));
});

test('expired flags documents expiring before event date', () => {
  const problems = checkVaultMismatches({
    requiredDocs: [{ type: 'passport', mandatory: true }],
    event: { date: '2027-06-15' },
    vaultDocs: [{ type: 'passport', metadata: { expiresOn: '2027-01-01' } }]
  });
  assert.ok(problems.some((p) => p.issue === 'expired' && p.type === 'passport' && p.severity === 'high'));
});

test('photo_size flags outside 20-200 KB and passes inside [20, 200]', () => {
  const tooSmall = checkVaultMismatches({
    requiredDocs: [{ type: 'photo', mandatory: true }],
    vaultDocs: [{ type: 'photo', metadata: { fileSizeKB: 12 } }]
  });
  assert.ok(tooSmall.some((p) => p.issue === 'photo_size' && p.severity === 'medium'));

  const tooBig = checkVaultMismatches({
    requiredDocs: [{ type: 'photo', mandatory: true }],
    vaultDocs: [{ type: 'photo', metadata: { fileSizeKB: 350 } }]
  });
  assert.ok(tooBig.some((p) => p.issue === 'photo_size' && p.severity === 'medium'));

  const valid = checkVaultMismatches({
    requiredDocs: [{ type: 'photo', mandatory: true }],
    vaultDocs: [{ type: 'photo', metadata: { fileSizeKB: 85 } }]
  });
  assert.equal(valid.length, 0);
});

test('missing flags absent mandatory docs but ignores absent optional docs', () => {
  const problems = checkVaultMismatches({
    requiredDocs: [
      { type: 'aadhaar', mandatory: true },
      { type: 'ncc_certificate', mandatory: false }
    ],
    vaultDocs: []
  });
  assert.equal(problems.length, 1);
  assert.equal(problems[0].type, 'aadhaar');
  assert.equal(problems[0].issue, 'missing');
});
