// Bookmarked matches: read from localStorage once the page has fully hydrated (reading earlier makes
// the first render differ from the server's; "app:mounted" is too early, the home page hydrates
// after it because of its async setup), saved on every change, and pruned when a match is over.
import { BOOKMARKS_KEY } from "~/composables/useBookmarks";
import { useGamesStore } from "~/stores/games";

export default defineNuxtPlugin(() => {
  const { ids } = useBookmarks();
  const gamesStore = useGamesStore();

  onNuxtReady(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(BOOKMARKS_KEY) || "[]");
      if (Array.isArray(saved)) ids.value = saved.filter((id) => Number.isSafeInteger(id) && id > 0);
    } catch {
      // Storage blocked or corrupted: start empty.
    }

    watch(
      ids,
      (value) => {
        try {
          localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(value));
        } catch {
          // Private mode: bookmarks last until the tab closes.
        }
      },
      { deep: true }
    );

    // A bookmarked match that is neither live nor upcoming is over: unmark it. Only once both lists have
    // loaded, or every bookmark would be dropped while they're still on their way.
    watch(
      () => [gamesStore.loaded.running && gamesStore.loaded.upcoming, gamesStore.runningMatches, gamesStore.upcomingMatches],
      ([ready, running, upcoming]) => {
        if (!ready || !ids.value.length) return;
        const listed = new Set([...running, ...upcoming].map((m) => m.id));
        const kept = ids.value.filter((id) => listed.has(id));
        if (kept.length !== ids.value.length) ids.value = kept;
      },
      { immediate: true }
    );
  });
});
