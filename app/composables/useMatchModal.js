// Opens the match modal from anywhere (cards, chat mentions, links).
// Rendered once by components/modals/MatchModalHost.vue (default layout and the chat window).
//
// The open match lives in the URL as ?match=<id>, so a link opens the page with the modal open
// and the browser's back button closes it. On a match's own page (/partida/<id>, pages/partida/[id].vue)
// the modal opens for that match without ?match=, and closing it goes to the home page.
import { useGamesStore } from "~/stores/games";

// "linked" holds matches loaded only because a link pointed at them; the lists win when they have it.
const OCCURRENCES = ["running", "upcoming", "past", "linked"];

export function useMatchModal() {
  const gamesStore = useGamesStore();
  const route = useRoute();
  const router = useRouter();
  const localePath = useLocalePath();

  const onMatchPage = computed(() => String(route.name || "").startsWith("partida-id"));
  const openMatchId = computed(() => {
    const id = Number(route.query.match ?? (onMatchPage.value ? route.params.id : null));
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  });

  // Looks the match up in the store, so the modal shows the latest data. Rosters are
  // kept by match id (stores/games.js), so they survive the switch from the linked copy to the list's.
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

  const withoutMatch = () => {
    const query = { ...route.query };
    delete query.match;
    return { query, hash: route.hash };
  };

  function open(matchId) {
    router.push({ query: { ...route.query, match: String(matchId) }, hash: route.hash });
  }

  // Match cards are links to the match's page (/partida/<id>), so crawlers and AI agents can follow
  // them. A plain click opens the modal here instead; ctrl/cmd/shift/middle-click keep the link's own
  // behaviour (new tab or window).
  const matchPath = (matchId) => localePath(`/partida/${matchId}`);
  function openFromLink(event, matchId) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    open(matchId);
  }

  // Goes back when the previous history entry is this page without the modal (the usual case
  // after open()), so back/forward keep working; otherwise just drops ?match from the URL.
  function close() {
    if (openMatchId.value == null) return;
    if (route.query.match == null && onMatchPage.value) {
      router.push(localePath("/"));
      return;
    }
    const target = withoutMatch();
    const back = import.meta.client ? window.history.state?.back : null;
    if (back && back === router.resolve(target).fullPath) router.back();
    else router.replace(target);
  }

  return { openMatchId, current, findMatch, open, close, matchPath, openFromLink };
}
