// FEATURE: In-memory LRU cache (max 100 entries, 1 hour TTL) keyed by SHA-256 of uploaded file.

const MAX_ENTRIES = 100;
const TTL_MS = 60 * 60 * 1000;

const cache = new Map();

export function getCachedCallLetter(sha256) {
  const entry = cache.get(sha256);
  if (!entry) return null;

  if (Date.now() > entry.expiresAt) {
    cache.delete(sha256);
    return null;
  }

  // Refresh LRU recency
  cache.delete(sha256);
  cache.set(sha256, entry);
  return structuredClone(entry.value);
}

export function setCachedCallLetter(sha256, value) {
  if (cache.has(sha256)) {
    cache.delete(sha256);
  } else if (cache.size >= MAX_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }

  cache.set(sha256, {
    expiresAt: Date.now() + TTL_MS,
    value: structuredClone(value)
  });
}

export function clearCallLetterCache() {
  cache.clear();
}
