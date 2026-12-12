// Teams the visitor follows (players, in one-on-one games). Their matches are bookmarked automatically
// (useBookmarks). Kept like bookmarks, in this browser (useSaved), but until the visitor removes them.
//
// PandaScore gives an organisation one team id per game (FURIA's Counter-Strike and Valorant teams are
// two teams), so a follow is for one game's team and keeps which game it is.
//
// A follow: { type: "team" | "player", id, name, short, slug, image, country, game: { id, slug, name },
// at (ms) }. type and id identify it; the rest is there to show the list without a request.

/** A follow from one of match.opponents ({ type, opponent }), or null when the side isn't known yet. */
export function toFollow(entry, match) {
  const opponent = entry?.opponent;
  if (!opponent?.id) return null;
  const type = entry.type === "Player" ? "player" : "team";
  return {
    type,
    id: opponent.id,
    name: opponent.name,
    short: opponent.acronym || opponent.name,
    slug: opponent.slug || null,
    image: opponent.image_url || null,
    country: (type === "player" ? opponent.nationality : opponent.location) || null,
    game: { id: match?.videogame?.id || null, slug: match?.videogame?.slug || null, name: match?.videogame?.name || "" },
    at: Date.now(),
  };
}

export function useFollows() {
  const { follows, exceptions, followed, snapshot } = useSaved();
  const { show } = useToast();
  const { t } = useI18n();

  const isFollowing = (follow) => !!follow && followed.value.has(followKey(follow));
  function toggle(follow) {
    if (isFollowing(follow)) {
      follows.value = follows.value.filter((f) => followKey(f) !== followKey(follow));
      // Exceptions with nobody followed left are over: following the team again saves all its matches.
      exceptions.value = exceptions.value.filter((e) => e.sides.some((side) => followed.value.has(side)));
    } else {
      follows.value = [...follows.value, follow];
    }
  }

  // Follows or unfollows, and says what that did to the matches, with an undo.
  function toggleWithToast(follow) {
    const undo = snapshot();
    toggle(follow);
    const added = isFollowing(follow);
    show(t(added ? "follows.added" : "follows.removed", { name: follow.name }), {
      icon: added ? "mdi-account-check" : "mdi-account-minus-outline",
      action: { label: t("follows.undo"), run: undo },
    });
  }

  return { follows, isFollowing, toggle, toggleWithToast, count: computed(() => follows.value.length) };
}
