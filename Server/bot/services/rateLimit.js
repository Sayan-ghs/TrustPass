// In-memory sliding-window rate limiter keyed by telegramChatId.
const linkAttempts = new Map();
const eventAttempts = new Map();
const docUploads = new Map();

function checkSlidingWindow(store, chatId, limit, windowMs) {
  const key = String(chatId);
  const now = Date.now();
  const cutoff = now - windowMs;
  const recent = (store.get(key) || []).filter((ts) => ts > cutoff);

  if (recent.length >= limit) {
    const oldest = recent[0];
    const retryAfterMin = Math.max(1, Math.ceil((oldest + windowMs - now) / 60_000));
    return { allowed: false, retryAfterMin };
  }

  recent.push(now);
  store.set(key, recent);
  return { allowed: true };
}

export function checkLinkRateLimit(chatId) {
  return checkSlidingWindow(linkAttempts, chatId, 5, 15 * 60 * 1000);
}

export function checkEventCodeRateLimit(chatId) {
  return checkSlidingWindow(eventAttempts, chatId, 5, 15 * 60 * 1000);
}

export function checkDocUploadRateLimit(chatId) {
  return checkSlidingWindow(docUploads, chatId, 20, 60 * 60 * 1000);
}
