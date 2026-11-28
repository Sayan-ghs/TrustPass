import crypto from 'node:crypto';
import { env } from '../../config/env.js';

// FEATURE: Simulated DigiLocker provider for demo mode (clearly labeled in UI and docs).

const MOCK_CATALOG = [
  {
    docId: 'dl-aadhaar-001',
    type: 'aadhaar',
    title: 'Aadhaar Card',
    issuer: 'Unique Identification Authority of India (UIDAI)',
    issuerId: 'in.gov.uidai',
    issuedOn: '2021-04-12'
  },
  {
    docId: 'dl-pan-002',
    type: 'pan',
    title: 'PAN Verification Record',
    issuer: 'Income Tax Department',
    issuerId: 'in.gov.incometax',
    issuedOn: '2022-07-08'
  },
  {
    docId: 'dl-10th-003',
    type: 'marksheet_10',
    title: 'Class X Marksheet',
    issuer: 'Central Board of Secondary Education (CBSE)',
    issuerId: 'in.gov.cbse',
    issuedOn: '2019-05-06'
  },
  {
    docId: 'dl-12th-004',
    type: 'marksheet_12',
    title: 'Class XII Marksheet',
    issuer: 'Central Board of Secondary Education (CBSE)',
    issuerId: 'in.gov.cbse',
    issuedOn: '2021-07-30'
  },
  {
    docId: 'dl-dl-005',
    type: 'driving_license',
    title: 'Driving Licence',
    issuer: 'Ministry of Road Transport & Highways',
    issuerId: 'in.gov.transport',
    issuedOn: '2023-02-19',
    expiresOn: '2043-02-18'
  }
];

function escapePdfText(text) {
  return String(text).replace(/[\\()]/g, '\\$&');
}

function buildDeterministicPdf({ title, issuer, holderName, dob, issuedOn, docId }) {
  const lines = [
    'TrustPass Simulated DigiLocker Document',
    `Document: ${title}`,
    `Holder: ${holderName}`,
    `DOB: ${dob}`,
    `Issuer: ${issuer}`,
    `Issued On: ${issuedOn}`,
    `Record ID: ${docId}`
  ];

  const streamContent = [
    'BT',
    '/F1 12 Tf',
    '50 740 Td',
    ...lines.map((line, i) => (i === 0 ? `(${escapePdfText(line)}) Tj` : `0 -20 Td (${escapePdfText(line)}) Tj`)),
    'ET'
  ].join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n'
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefStart = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}

function getPrimaryClientOrigin() {
  return (env.CLIENT_ORIGIN || 'http://localhost:3000').split(',')[0].trim().replace(/\/$/, '');
}

export const mockProvider = {
  getAuthorizeUrl({ state, codeChallenge, clientOrigin }) {
    const base = (clientOrigin || getPrimaryClientOrigin()).replace(/\/$/, '');
    const params = new URLSearchParams({
      state,
      code_challenge: codeChallenge
    });
    return `${base}/digilocker/mock-consent?${params.toString()}`;
  },

  async exchangeCode({ code }) {
    if (!code) {
      throw new Error('Missing authorization code');
    }
    const tokenSuffix = crypto.randomBytes(12).toString('hex');
    return {
      accessToken: `dl_mock_tok_${tokenSuffix}`
    };
  },

  async listIssuedDocuments(_accessToken, user) {
    const holderName = user?.name || 'Candidate';
    const dob = '2003-08-14';
    return MOCK_CATALOG.map((item) => ({
      ...item,
      holderName,
      dob
    }));
  },

  async pullDocument(_accessToken, docId, user) {
    const entry = MOCK_CATALOG.find((d) => d.docId === docId);
    if (!entry) {
      const err = new Error(`Unknown DigiLocker document: ${docId}`);
      err.status = 404;
      throw err;
    }

    const holderName = user?.name || 'Candidate';
    const dob = '2003-08-14';
    const buffer = buildDeterministicPdf({
      title: entry.title,
      issuer: entry.issuer,
      holderName,
      dob,
      issuedOn: entry.issuedOn,
      docId: entry.docId
    });

    return {
      docId: entry.docId,
      type: entry.type,
      title: entry.title,
      buffer,
      mimeType: 'application/pdf',
      issuerId: entry.issuerId,
      metadata: {
        name: holderName,
        dob,
        issuedOn: entry.issuedOn,
        ...(entry.expiresOn ? { expiresOn: entry.expiresOn } : {})
      }
    };
  }
};
