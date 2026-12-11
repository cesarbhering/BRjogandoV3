// Matches the visitor bookmarked, kept in this browser only (localStorage), never sent to the server.
// app/plugins/bookmarks.client.js loads them after the page hydrates, saves every change, and drops
// matches that are over (no longer live or upcoming: they aren't listed anywhere any more).
export const BOOKMARKS_KEY = "brj-bookmarks";

export function useBookmarks() {
  const ids = useState("bookmarks", () => []);

  const isBookmarked = (id) => ids.value.includes(id);
  function toggle(id) {
    ids.value = isBookmarked(id) ? ids.value.filter((x) => x !== id) : [...ids.value, id];
  }

  return { ids, isBookmarked, toggle, count: computed(() => ids.value.length) };
}
