// The lists of the app's tabs, from the store every tab shares.
import { useGamesStore } from "~/stores/games";
import { isSTier } from "~/utils/liveMatch";

export function useMatchLists() {
  const gamesStore = useGamesStore();
  const { matchViewers } = useViewers();

  const loading = computed(() => !gamesStore.loaded.running || !gamesStore.loaded.upcoming);
  // There are always upcoming matches, so a loaded list with none means that the request failed.
  const failed = computed(() => !loading.value && !gamesStore.upcomingMatches.length);

  // Like on the site: S-tier first, then the most watched.
  const live = computed(() =>
    [...gamesStore.runningMatches].sort((a, b) => isSTier(b) - isSTier(a) || (matchViewers(b) ?? -1) - (matchViewers(a) ?? -1))
  );
  return { loading, failed, live, upcoming: computed(() => gamesStore.upcomingMatches), past: computed(() => gamesStore.pastMatches) };
}
