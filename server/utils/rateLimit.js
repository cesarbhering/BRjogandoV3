// Small in-memory rate limiter: allows `count` hits per `windowMs` for each key.
// Resets when the server restarts, which is fine for slowing down spam.
export function createRateLimit(count, windowMs) {
  const hits = new Map(); // key -> timestamps
  return function allow(key) {
    const now = Date.now();
    const recent = (hits.get(key) || []).filter((time) => now - time < windowMs);
    if (recent.length >= count) {
      hits.set(key, recent);
      return false;
    }
    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 10_000) for (const [k, times] of hits) if (!times.some((t) => now - t < windowMs)) hits.delete(k);
    return true;
  };
}
