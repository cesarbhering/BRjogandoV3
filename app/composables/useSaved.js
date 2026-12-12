// What the visitor saved, kept in this browser only (localStorage), never sent to the server. Three lists that
// work together; useBookmarks (matches) and useFollows (teams) are what components use.
//
// - bookmarks: ids of the matches bookmarked by hand.
// - follows: the followed teams (useFollows). Every match of theirs counts as bookmarked, worked out when
//   asked, so new ones are bookmarked as soon as they're listed.
// - exceptions: matches of followed teams whose bookmark the visitor removed: { id, sides }, with the
//   match's teams, so unfollowing a team can drop the exceptions that were about it.
//
// app/plugins/bookmarks.client.js loads them after the page hydrates, saves every change and cleans up.
export const SAVED_KEYS = { bookmarks: "brj-bookmarks", follows: "brj-follows", exceptions: "brj-bookmark-exceptions" };

const isId = (id) => Number.isSafeInteger(id) && id > 0;
export const followKey = ({ type, id }) => `${type}:${id}`;

/** The sides of a match as follow keys: ["team:1", "team:2"]. Undecided sides are left out. */
export const sidesOf = (match) =>
  (match?.opponents || [])
    .filter((entry) => entry?.opponent?.id)
    .map((entry) => followKey({ type: entry.type === "Player" ? "player" : "team", id: entry.opponent.id }));

// What was stored, without anything that isn't valid (an older shape, something edited by hand).
const VALID = {
  bookmarks: isId,
  follows: (f) => ["team", "player"].includes(f?.type) && isId(f.id) && typeof f.name === "string" && !!f.name,
  exceptions: (e) => isId(e?.id) && Array.isArray(e.sides),
};
const KEY = { bookmarks: (id) => id, follows: followKey, exceptions: (e) => e.id };
export function parseSaved(list, json) {
  try {
    const saved = JSON.parse(json || "[]");
    if (!Array.isArray(saved)) return [];
    return [...new Map(saved.filter(VALID[list]).map((item) => [KEY[list](item), item])).values()];
  } catch {
    return [];
  }
}

export function useSaved() {
  const bookmarks = useState("bookmarks", () => []);
  const follows = useState("follows", () => []);
  const exceptions = useState("bookmark-exceptions", () => []);
  const ready = useState("saved-ready", () => false); // the lists were read from the browser

  const followed = computed(() => new Set(follows.value.map(followKey)));
  const followsMatch = (match) => sidesOf(match).some((side) => followed.value.has(side));

  /** Remembers the three lists as they are; the returned function puts them back (a toast's "Undo"). */
  function snapshot() {
    const before = [bookmarks.value, follows.value, exceptions.value];
    return () => ([bookmarks.value, follows.value, exceptions.value] = before);
  }

  return { bookmarks, follows, exceptions, ready, followed, followsMatch, snapshot };
}
