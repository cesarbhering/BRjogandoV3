// Matches mentioned in chat messages that are in none of the page's lists any more, mostly because they
// ended: asked of our server (/api/matches/results), together for all the mentions on screen. A match it
// doesn't know (older than our archive) is asked again only after a while.
const ASK_AGAIN_MS = 2 * 60 * 1000;
const BATCH = 50;

const askedAt = new Map(); // match id -> ms
let queue = new Set();
let timer = null;

export function useMentionedMatches() {
  const found = useState("mentioned-matches", () => ({})); // match id -> match

  async function flush() {
    timer = null;
    const ids = [...queue];
    queue = new Set();
    for (let i = 0; i < ids.length; i += BATCH) {
      try {
        const { matches } = await $fetch("/api/matches/results", { query: { ids: ids.slice(i, i + BATCH).join(",") } });
        found.value = { ...found.value, ...Object.fromEntries(matches.map((m) => [m.id, m])) };
      } catch {
        // The mention stays as it was saved with the message.
      }
    }
  }

  /** Asks for a match, in the browser only. What comes back is in found[id]. */
  function need(id) {
    if (import.meta.server || found.value[id]?.status === "finished" || Date.now() - (askedAt.get(id) || 0) < ASK_AGAIN_MS) return;
    askedAt.set(id, Date.now());
    queue.add(id);
    timer ||= setTimeout(flush, 50);
  }

  return { found, need };
}
