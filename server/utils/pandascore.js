// Every PandaScore request from Nitro goes through here, so all of them share one budget.
//
// The free plan allows 1,000 requests per hour and, since 2025, a burst of 60 per minute (a 429
// with Retry-After past that). We keep under both with headroom: at most 50 in any minute and
// 900 in any hour. A request over budget waits for a free slot instead of failing; background
// jobs (the match lists, Brazilian discovery) can afford to wait, and visitor requests are cached
// by their routes so they rarely get here.

const BASE = "https://api.pandascore.co";
const PER_MINUTE = 50;
const PER_HOUR = 900;
const TIMEOUT_MS = 10_000;

const sent = []; // timestamps of the requests of the last hour, oldest first
let queue = Promise.resolve();

// Resolves when a request may be sent, and books its slot. Calls are chained so two waiting
// requests never take the same slot.
function takeSlot() {
  const turn = queue.then(async () => {
    for (;;) {
      const now = Date.now();
      while (sent.length && now - sent[0] >= 3_600_000) sent.shift();
      const lastMinute = sent.filter((at) => now - at < 60_000);
      let waitMs = 0;
      if (lastMinute.length >= PER_MINUTE) waitMs = 60_000 - (now - lastMinute[0]) + 50;
      else if (sent.length >= PER_HOUR) waitMs = 3_600_000 - (now - sent[0]) + 50;
      if (!waitMs) {
        sent.push(now);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  });
  queue = turn.catch(() => {});
  return turn;
}

function token() {
  return useRuntimeConfig().pandascoreToken || process.env.API_PANDASCORE_TOKEN || "";
}

export class PandaScoreError extends Error {
  constructor(status, path) {
    super(`PandaScore HTTP ${status} for ${path.split("?")[0]}`);
    this.status = status;
  }
}

/**
 * GET a PandaScore path ("/matches/running?per_page=100") and return the parsed JSON.
 * With { withTotal: true } returns { data, total } (total from the X-Total header, for paging).
 * Throws PandaScoreError with .status on HTTP errors (403 = not in the free plan, 404 = unknown id).
 */
export async function pandascore(path, { withTotal = false } = {}) {
  const auth = token();
  if (!auth) throw new PandaScoreError(503, path);
  for (let attempt = 0; ; attempt++) {
    await takeSlot();
    const response = await fetch(`${BASE}${path}`, {
      headers: { authorization: `Bearer ${auth}`, accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // Over the limit anyway (another process on the same token, or a restart that forgot the
    // count): wait as told, once.
    if (response.status === 429 && attempt === 0) {
      const retryAfter = Number(response.headers.get("retry-after")) || 30;
      await new Promise((resolve) => setTimeout(resolve, Math.min(retryAfter, 120) * 1000));
      continue;
    }
    if (!response.ok) throw new PandaScoreError(response.status, path);
    const data = await response.json();
    return withTotal ? { data, total: Number(response.headers.get("x-total")) || data.length } : data;
  }
}

/** Requests sent in the last hour and minute, for the admin panel and logs. */
export function pandascoreUsage() {
  const now = Date.now();
  return {
    lastHour: sent.filter((at) => now - at < 3_600_000).length,
    lastMinute: sent.filter((at) => now - at < 60_000).length,
  };
}
