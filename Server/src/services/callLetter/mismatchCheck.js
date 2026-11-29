// FEATURE: Deterministic server-side mismatch & problem checker against user's DB vault documents.
// Never calls any LLM and never leaks personal metadata to external services.

const HONORIFIC_TITLES = new Set(['mr', 'mrs', 'ms', 'miss', 'dr', 'prof', 'shri', 'smt', 'kumari']);

export function normalizePersonName(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const cleaned = raw
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  const tokens = cleaned.split(' ').filter(Boolean);
  while (tokens.length > 1 && HONORIFIC_TITLES.has(tokens[0])) {
    tokens.shift();
  }
  while (tokens.length > 1 && tokens[0].length === 1) {
    tokens.shift();
  }
  while (tokens.length > 1 && tokens[tokens.length - 1].length === 1) {
    tokens.pop();
  }
  return tokens.join(' ');
}

function toIsoDay(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

/**
 * Compare extracted call-letter requirements against the user's existing vault documents.
 * @param {{ requiredDocs: Array<{type: string, mandatory?: boolean}>, event?: {date?: string|null}, vaultDocs: Array<{type: string, metadata?: any}> }} input
 * @returns {Array<{ type: string, issue: 'name_mismatch'|'dob_mismatch'|'expired'|'missing'|'photo_size'|'other', severity: 'high'|'medium'|'low', humanMessage: string }>}
 */
export function checkVaultMismatches({ requiredDocs = [], event = {}, vaultDocs = [] }) {
  const problems = [];

  // Map latest vault doc per type
  const vaultByType = new Map();
  for (const doc of vaultDocs) {
    if (!vaultByType.has(doc.type)) {
      vaultByType.set(doc.type, doc);
    }
  }

  // 1. Missing mandatory documents
  for (const req of requiredDocs) {
    if (req.mandatory !== false && !vaultByType.has(req.type)) {
      problems.push({
        type: req.type,
        issue: 'missing',
        severity: 'high',
        humanMessage: `Required document "${req.type}" is missing from your vault — add it before the event.`
      });
    }
  }

  // 2. Name mismatch across vault documents
  const namedDocs = vaultDocs.filter((d) => d.metadata?.name && String(d.metadata.name).trim());
  const byNormName = new Map();
  for (const d of namedDocs) {
    const norm = normalizePersonName(d.metadata.name);
    if (norm && !byNormName.has(norm)) {
      byNormName.set(norm, { raw: String(d.metadata.name).trim(), type: d.type });
    }
  }
  if (byNormName.size > 1) {
    const entries = [...byNormName.values()];
    const first = entries[0];
    const second = entries[1];
    problems.push({
      type: second.type,
      issue: 'name_mismatch',
      severity: 'high',
      humanMessage: `Name mismatch across documents: "${first.raw}" (${first.type}) vs "${second.raw}" (${second.type}) — this will likely get you rejected.`
    });
  }

  // 3. Date-of-birth mismatch across vault documents
  const dobDocs = vaultDocs.filter((d) => d.metadata?.dob);
  const byDob = new Map();
  for (const d of dobDocs) {
    const iso = toIsoDay(d.metadata.dob);
    if (iso && !byDob.has(iso)) {
      byDob.set(iso, { iso, type: d.type });
    }
  }
  if (byDob.size > 1) {
    const entries = [...byDob.values()];
    problems.push({
      type: entries[1].type,
      issue: 'dob_mismatch',
      severity: 'high',
      humanMessage: `Date of birth mismatch: ${entries[0].iso} (${entries[0].type}) vs ${entries[1].iso} (${entries[1].type}).`
    });
  }

  // 4. Expired documents (expiresOn earlier than event date, or today if event date is null)
  const referenceDate = toIsoDay(event?.date) ? new Date(toIsoDay(event.date)) : new Date();
  referenceDate.setHours(0, 0, 0, 0);

  for (const [docType, doc] of vaultByType.entries()) {
    const expIso = toIsoDay(doc.metadata?.expiresOn);
    if (expIso) {
      const expDate = new Date(expIso);
      if (expDate < referenceDate) {
        problems.push({
          type: docType,
          issue: 'expired',
          severity: 'high',
          humanMessage: `Your "${docType}" expired on ${expIso}, which is before the event date.`
        });
      }
    }
  }

  // 5. Photo file size outside 20–200 KB
  const photoDoc = vaultByType.get('photo');
  if (photoDoc && typeof photoDoc.metadata?.fileSizeKB === 'number') {
    const kb = photoDoc.metadata.fileSizeKB;
    if (kb < 20 || kb > 200) {
      problems.push({
        type: 'photo',
        issue: 'photo_size',
        severity: 'medium',
        humanMessage: `Passport photo size is ${kb} KB (expected 20–200 KB); portals often reject photos outside this range.`
      });
    }
  }

  return problems;
}
