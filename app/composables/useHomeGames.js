// The featured games with their live and upcoming counts, and the ?game= filter of the home page.
// Used by the mobile game picker (components/home/GamePickerDropdown.vue), which replaces the big
// game cards on phones (chosen on 2026-12-11 over a picker inside the header menu).
import { useGamesStore } from "~/stores/games";
import { gameImage, gameSectionHash } from "~/utils/games";
import { FEATURED_GAMES, findGame } from "#shared/utils/games";

export function useHomeGames() {
  const gamesStore = useGamesStore();
  const route = useRoute();
  const router = useRouter();
  const localePath = useLocalePath();

  const count = (matches, slug) => matches.filter((match) => match.videogame?.slug === slug).length;
  const games = computed(() =>
    FEATURED_GAMES.map((game) => {
      const live = count(gamesStore.runningMatches, game.slug);
      const upcoming = count(gamesStore.upcomingMatches, game.slug);
      return { ...game, image: gameImage(game.slug), live, upcoming, available: live + upcoming > 0 };
    })
  );
  const liveTotal = computed(() => games.value.reduce((sum, game) => sum + game.live, 0));

  const selected = computed(() => (findGame(route.query.game) ? route.query.game : null));
  const selectedGame = computed(() => games.value.find((game) => game.slug === selected.value) || null);

  // Filters the home page by a game (null clears it) and scrolls to its live or upcoming matches.
  // From another page it goes to the home page.
  function select(slug) {
    const query = { ...route.query };
    if (slug) query.game = slug;
    else delete query.game;
    const hash = slug ? gameSectionHash(slug, gamesStore.runningMatches) : "#proximas-partidas";
    router.push(localePath({ path: "/", query, hash }));
  }

  return { games, liveTotal, selected, selectedGame, select };
}
