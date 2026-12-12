// Bookmarks, followed teams and exceptions (useSaved): read from localStorage once the page has fully
// hydrated (reading earlier makes the first render differ from the server's; "app:mounted" is too early, the
// home page hydrates after it because of its async setup), saved on every change, kept in step with other
// tabs, and cleaned of matches that are over. Followed teams are never cleaned: they play again.
import { useGamesStore } from "~/stores/games";

const CHECK_AGAIN_MS = 30_000;

export default defineNuxtPlugin(() => {
  const { bookmarks, follows, exceptions, ready } = useSaved();
  const lists = { bookmarks, follows, exceptions };
  const gamesStore = useGamesStore();

  onNuxtReady(() => {
    for (const [name, list] of Object.entries(lists)) {
      const key = SAVED_KEYS[name];
      try {
        list.value = parseSaved(name, localStorage.getItem(key));
      } catch {
        // Storage blocked: start empty.
      }
      watch(list, (value) => {
        try {
          const json = JSON.stringify(value);
          if (json !== localStorage.getItem(key)) localStorage.setItem(key, json);
        } catch {
          // Private mode: kept until the tab closes.
        }
      });
    }

    ready.value = true;

    // Another tab changed something: take it, or this tab's next change would write over it.
    window.addEventListener("storage", (event) => {
      for (const [name, list] of Object.entries(lists))
        if (event.key === SAVED_KEYS[name] || event.key === null) list.value = parseSaved(name, event.newValue);
    });

    // A match that is neither live nor upcoming is over: its bookmark or exception goes. Only with both
    // whole lists (the server's page has just the first upcoming matches, and a failed request leaves a list
    // empty), and only if it's still missing a while later: the two lists arrive separately, so a match
    // going live can be in neither for a moment.
    const missing = () => {
      if (!gamesStore.hasFullLists) return new Set();
      const listed = new Set([...gamesStore.runningMatches, ...gamesStore.upcomingMatches].map((m) => m.id));
      return new Set([...bookmarks.value, ...exceptions.value.map((e) => e.id)].filter((id) => !listed.has(id)));
    };
    let timer = null;
    watch(
      () => [gamesStore.hasFullLists, gamesStore.runningMatches, gamesStore.upcomingMatches],
      () => {
        if (timer) return;
        const before = missing();
        if (!before.size) return;
        timer = setTimeout(() => {
          timer = null;
          const over = new Set([...missing()].filter((id) => before.has(id)));
          if (bookmarks.value.some((id) => over.has(id))) bookmarks.value = bookmarks.value.filter((id) => !over.has(id));
          if (exceptions.value.some((e) => over.has(e.id))) exceptions.value = exceptions.value.filter((e) => !over.has(e.id));
        }, CHECK_AGAIN_MS);
      },
      { immediate: true }
    );
  });
});
