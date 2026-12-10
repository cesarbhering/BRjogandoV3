// Opens the match modal from anywhere (chat mentions, finished match cards).
// Rendered once by components/modals/MatchModalHost.vue in the default layout.
import { useGamesStore } from "~/store/games";

const OCCURRENCES = ["running", "upcoming", "past"];

export function useMatchModal() {
  const openMatchId = useState("match-modal-id", () => null);
  const gamesStore = useGamesStore();

  // Looks the match up in the store, so the modal shows the latest data and the
  // rosters it loads are saved on the right list.
  const current = computed(() => {
    if (openMatchId.value == null) return null;
    for (const occurrence of OCCURRENCES) {
      const match = gamesStore[`${occurrence}Matches`].find((m) => m.id === openMatchId.value);
      if (match) return { match, occurrence };
    }
    return null;
  });

  const findMatch = (matchId) =>
    OCCURRENCES.some((o) => gamesStore[`${o}Matches`].some((m) => m.id === matchId));

  return {
    current,
    findMatch,
    open: (matchId) => (openMatchId.value = matchId),
    close: () => (openMatchId.value = null),
  };
}
