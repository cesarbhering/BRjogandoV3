// Viewer counts of live streams, from /api/viewers (the server asks Twitch, Kick and YouTube once a minute;
// server/live/viewers.js). Empty on the server and until the first answer, so the server's HTML and
// the browser's first render agree (no hydration mismatch); counts appear a moment after load.
import { streamKey } from "#shared/utils/streams";

const EVERY_MS = 60_000;
let users = 0;
let timer = null;

export function useViewers() {
  const counts = useState("viewer-counts", () => ({}));

  async function load() {
    try {
      const body = await $fetch("/api/viewers");
      counts.value = body.counts || {};
    } catch {
      // keep the last counts
    }
  }

  /** Starts fetching (now and every minute, paused while the tab is hidden). Returns a stop function. */
  function watchViewers() {
    if (import.meta.server) return () => {};
    users++;
    if (users === 1) {
      load();
      timer = setInterval(() => !document.hidden && load(), EVERY_MS);
    }
    let stopped = false;
    return () => {
      if (stopped) return;
      stopped = true;
      users--;
      if (users === 0) clearInterval(timer);
    };
  }

  /** Viewers of a stream URL, or null when unknown (not live, or a platform we don't count). */
  const viewersOf = (url) => {
    const key = streamKey(url);
    return key && key in counts.value ? counts.value[key] : null;
  };

  /** Everyone watching a match on the streams we count, or null when none of them is counted. */
  const matchViewers = (match) => {
    const known = (match?.streams_list || []).map((stream) => stream.raw_url && viewersOf(stream.raw_url)).filter((n) => n != null);
    return known.length ? known.reduce((sum, n) => sum + n, 0) : null;
  };

  return { counts, viewersOf, matchViewers, watchViewers };
}

// "12,4 mil" / "12.4K": short enough for a chip.
export const formatViewers = (n, locale) =>
  new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: n >= 10_000 ? 0 : 1 }).format(n);
