// A match game by game (heroes or champions, players, gold): /api/matches/<id>/games. Only the game titles below have
// it, so nothing is asked for the others. While the match is live, asks every half minute for the game being played; after it, while
// the server is still looking for something (minutes after a Dota game, hours after a LoL one).
const EMPTY = { games: [], live: null, heroes: {}, pending: false, source: null };
const LIVE_MS = 30_000;
const AGAIN_MS = 60_000;
const TRIES = 10;

const GAMES = new Set(["dota-2", "league-of-legends"]); // as in server/live/gameDetails.js
export const hasGameDetails = (match) => GAMES.has(match?.videogame?.slug) && ["running", "finished"].includes(match?.status);

/** match: ref or getter. initial: what a page already loaded on the server, if anything. */
export function useGameDetails(match, initial = null) {
  const details = shallowRef(initial || EMPTY);
  let timer = null;
  let tries = 0;

  async function load() {
    clearTimeout(timer);
    const current = toValue(match);
    if (!hasGameDetails(current)) return (details.value = EMPTY);
    const loaded = await $fetch(`/api/matches/${current.id}/games`, { query: { wait: 1 } }).catch(() => null);
    if (toValue(match)?.id !== current.id) return;
    if (loaded) details.value = loaded;
    if (current.status === "running") timer = setTimeout(whenVisible, LIVE_MS);
    else if (details.value.pending && ++tries < TRIES) timer = setTimeout(load, AGAIN_MS);
  }

  // A hidden tab asks nothing; it looks again a little later.
  const whenVisible = () => (document.hidden ? (timer = setTimeout(whenVisible, 5000)) : load());

  onMounted(() =>
    watch(
      () => [toValue(match)?.id, (toValue(match)?.games || []).filter((g) => g.status === "finished").length],
      ([id], old) => {
        if (old && old[0] !== id) details.value = EMPTY;
        tries = 0;
        load();
      },
      { immediate: true }
    )
  );
  onBeforeUnmount(() => clearTimeout(timer));
  return details;
}
