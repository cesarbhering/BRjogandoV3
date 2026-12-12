// Bookmarked matches: the ones bookmarked by hand, and every match of a followed team unless its bookmark
// was removed (useSaved explains the lists). Ask with the match, not its id: the teams matter.
import { useGamesStore } from "~/stores/games";

// A match that's over isn't kept as a bookmark, so a followed team's past matches aren't bookmarked.
const isOver = (match) => match?.status === "finished" || match?.status === "canceled";

export function useBookmarks() {
  const { bookmarks, exceptions, followsMatch, snapshot } = useSaved();
  const gamesStore = useGamesStore();

  const byFollow = (match) => !isOver(match) && followsMatch(match);
  const isBookmarked = (match) =>
    bookmarks.value.includes(match.id) || (byFollow(match) && !exceptions.value.some((e) => e.id === match.id));

  function toggle(match) {
    const { id } = match;
    if (isBookmarked(match)) {
      bookmarks.value = bookmarks.value.filter((x) => x !== id);
      // Followed: without an exception it would stay bookmarked. The team is still followed.
      if (byFollow(match)) exceptions.value = [...exceptions.value.filter((e) => e.id !== id), { id, sides: sidesOf(match) }];
    } else {
      // Turned on by hand, so it also outlives the follow.
      exceptions.value = exceptions.value.filter((e) => e.id !== id);
      bookmarks.value = [...bookmarks.value, id];
    }
  }

  // Bookmarked matches among those listed. Until the browser has the whole upcoming list (the server sends
  // only its start), the ones bookmarked by hand are counted even if they aren't in it yet.
  const count = computed(() => {
    const ids = new Set([...gamesStore.runningMatches, ...gamesStore.upcomingMatches].filter(isBookmarked).map((m) => m.id));
    if (!gamesStore.hasFullLists) for (const id of bookmarks.value) ids.add(id);
    return ids.size;
  });

  return { isBookmarked, toggle, count, snapshot };
}
