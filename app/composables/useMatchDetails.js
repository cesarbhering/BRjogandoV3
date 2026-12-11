// Everything the match modal (components/modals/MatchModal.vue) needs that isn't layout: teams,
// score, state, countdown, streams, rosters, chat window, player selection and sharing.
import { useGamesStore } from "~/stores/games";
import { findGame } from "#shared/utils/games";

// Big artwork for the hero, by PandaScore videogame.slug (public/).
const GAME_ART = {
  "rl": "/images/games/rl.webp",
  "kog": "/images/games/kog.webp",
  "starcraft-2": "/images/games/starcraft-2.webp",
};

const STREAM_PLATFORMS = [
  [/twitch\.tv/, "Twitch", "fab fa-twitch"],
  [/youtube\.com|youtu\.be/, "YouTube", "fab fa-youtube"],
  [/kick\.com/, "Kick", "fas fa-play"],
  [/sooplive\.com|afreecatv\.com/, "SOOP", "fas fa-play"],
  [/bilibili\.com/, "Bilibili", "fas fa-play"],
  [/huya\.com/, "Huya", "fas fa-play"],
  [/facebook\.com/, "Facebook", "fab fa-facebook"],
  [/tiktok\.com/, "TikTok", "fab fa-tiktok"],
];

// The channel in a stream URL: twitch.tv/esl_csgo -> "esl_csgo", youtube.com/@MLBBeSports/live ->
// "@MLBBeSports", sooplive.com/station/zodiactv -> "zodiactv". A video link (youtube.com/watch?v=…,
// youtu.be/…) names no channel: null, and the modal shows the stream's language instead.
function streamChannel(url) {
  try {
    const { hostname, pathname } = new URL(url);
    const parts = pathname.split("/").filter(Boolean);
    if (/youtu\.be$/.test(hostname) || ["watch", "live", "embed", "shorts"].includes(parts[0])) return null;
    const index = ["station", "channel", "c", "user"].includes(parts[0]) ? 1 : 0;
    return parts[index] ? decodeURIComponent(parts[index]) : null;
  } catch {
    return null;
  }
}

export function useMatchDetails(matchRef) {
  const match = computed(() => toValue(matchRef));
  const gamesStore = useGamesStore();
  const { t, locale } = useI18n();
  const localePath = useLocalePath();

  // ---- Teams and score ----------------------------------------------------------
  const teams = computed(() =>
    [0, 1].map((index) => {
      const entry = match.value.opponents?.[index];
      const opponent = entry?.opponent;
      // country: the organisation's location for a team, the nationality for a player (one-on-one games).
      return opponent
        ? {
            id: opponent.id,
            name: opponent.name,
            acronym: opponent.acronym || opponent.name,
            imageUrl: opponent.image_url,
            location: opponent.location,
            country: (entry.type === "Player" ? opponent.nationality : opponent.location) || null,
            isPlayer: entry.type === "Player",
          }
        : { id: null, name: t("match.tbd"), acronym: t("match.tbd"), imageUrl: null, location: null, country: null, isPlayer: false };
    })
  );

  const scores = computed(() =>
    teams.value.map((team) => match.value.results?.find((result) => (result.team_id ?? result.player_id) === team.id)?.score ?? 0)
  );

  const status = computed(() => match.value.status); // not_started | running | finished | canceled | postponed
  const isLive = computed(() => status.value === "running");
  const isFinished = computed(() => status.value === "finished");
  const winnerIndex = computed(() => teams.value.findIndex((team) => team.id && team.id === match.value.winner_id));

  const bestOf = computed(() => match.value.number_of_games || null);

  // ---- Clock --------------------------------------------------------------------
  const now = ref(Date.now());
  let timer = null;
  onMounted(() => (timer = setInterval(() => (now.value = Date.now()), 1000)));
  onBeforeUnmount(() => clearInterval(timer));

  const startsIn = computed(() => {
    if (status.value !== "not_started" || !match.value.begin_at) return null;
    const ms = new Date(match.value.begin_at) - now.value;
    if (ms <= 0) return null;
    const total = Math.floor(ms / 1000);
    return {
      days: Math.floor(total / 86400),
      hours: Math.floor((total % 86400) / 3600),
      minutes: Math.floor((total % 3600) / 60),
      seconds: total % 60,
    };
  });
  // Past its start time but not started yet (delays are common).
  const awaitingStart = computed(() => status.value === "not_started" && !startsIn.value);

  // ---- Event ----------------------------------------------------------------------
  const game = computed(() => ({
    name: match.value.videogame?.name,
    slug: match.value.videogame?.slug,
    icon: gameIcon(match.value.videogame?.name),
    art: GAME_ART[match.value.videogame?.slug] || (findGame(match.value.videogame?.slug) ? `/images/home/games/${match.value.videogame.slug}.webp` : null),
  }));
  const eventTitle = computed(() => [match.value.league?.name, match.value.serie?.full_name || match.value.serie?.name].filter(Boolean).join(" · "));
  const stage = computed(() => match.value.tournament?.name || null);
  const tier = computed(() => {
    const value = String(match.value.tournament?.tier || "").toLowerCase();
    return ["s", "a", "b", "c", "d"].includes(value) ? value.toUpperCase() : null;
  });

  // ---- Streams --------------------------------------------------------------------
  // Viewer counts (Twitch and Kick; useViewers): fetched once a minute while the match is live.
  const { viewersOf, watchViewers } = useViewers();
  // Only in the browser, once mounted; the watcher belongs to the component and ends with it.
  let stopViewers = null;
  const mounted = ref(false);
  onMounted(() => (mounted.value = true));
  watch(
    () => mounted.value && match.value.status === "running",
    (live) => {
      stopViewers?.();
      stopViewers = live ? watchViewers() : null;
    },
    { immediate: true }
  );
  onBeforeUnmount(() => stopViewers?.());

  const streams = computed(() =>
    (match.value.streams_list || [])
      .filter((stream) => stream.raw_url)
      .map((stream) => {
        const [, platform, icon] = STREAM_PLATFORMS.find(([pattern]) => pattern.test(stream.raw_url)) || [null, "Stream", "fas fa-play"];
        return {
          url: stream.raw_url,
          channel: streamChannel(stream.raw_url),
          language: stream.language,
          official: stream.official,
          main: stream.main,
          platform,
          icon,
          viewers: viewersOf(stream.raw_url),
        };
      })
  );
  // The stream to highlight: for a Portuguese visitor, a Portuguese stream when there is one;
  // otherwise the official one (PandaScore's "main" breaks ties), else the first.
  const primaryStream = computed(() => {
    const list = streams.value;
    const best = (candidates) =>
      candidates.find((s) => s.official && s.main) || candidates.find((s) => s.official) || candidates.find((s) => s.main) || candidates[0] || null;
    if (String(locale.value).startsWith("pt")) {
      const portuguese = best(list.filter((s) => String(s.language || "").toLowerCase().startsWith("pt")));
      if (portuguese) return portuguese;
    }
    return best(list);
  });
  // The rest, most watched first (streams without a count keep their order, after the counted ones).
  const otherStreams = computed(() =>
    streams.value.filter((s) => s !== primaryStream.value).sort((a, b) => (b.viewers ?? -1) - (a.viewers ?? -1))
  );
  // Everyone watching the match on the streams we count, or null when none is counted.
  const totalViewers = computed(() => {
    const counted = streams.value.filter((s) => s.viewers != null);
    return counted.length ? counted.reduce((sum, s) => sum + s.viewers, 0) : null;
  });

  // Streams grouped by platform (Twitch, YouTube, Kick…), the highlighted stream's group first and
  // that stream first in it.
  const streamGroups = computed(() => {
    const groups = new Map();
    const ordered = primaryStream.value ? [primaryStream.value, ...otherStreams.value] : [];
    for (const stream of ordered) {
      if (!groups.has(stream.platform)) groups.set(stream.platform, { platform: stream.platform, icon: stream.icon, streams: [] });
      groups.get(stream.platform).streams.push(stream);
    }
    return [...groups.values()];
  });

  // ---- Rosters (loaded once per match, kept by id in the store) --------------------
  const rosters = computed(() => gamesStore.rosters[match.value.id]);
  const activePlayers = (index) => (rosters.value?.[index]?.players || []).filter((player) => player.active).slice(0, 5);
  onMounted(() => {
    if (match.value.opponents?.length >= 2) gamesStore.fetchGameRosters(match.value);
  });

  // ---- Player modal on top ------------------------------------------------------------
  const selectedPlayer = shallowRef(null);
  const openPlayer = (player) => player?.id && (selectedPlayer.value = player);

  // ---- Chat ---------------------------------------------------------------------------
  const chatRoom = computed(() => `match:${match.value.id}`);
  const { isDetached, detach, bringBack } = useChatWindow();
  const chatDetached = computed(() => isDetached(chatRoom.value));
  const detachChat = () => detach(chatRoom.value);
  const bringChatBack = () => bringBack(chatRoom.value);

  // ---- Share --------------------------------------------------------------------------
  const linkCopied = ref(false);
  async function share() {
    // The link is in the sharer's language (Portuguese /partida/<id>, English /en/partida/<id>), so
    // the preview WhatsApp, X or Discord builds from it is too (see usePageSeo).
    const url = `${window.location.origin}${localePath(`/partida/${match.value.id}`)}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt(t("match.share"), url);
      return;
    }
    linkCopied.value = false;
    nextTick(() => (linkCopied.value = true));
  }

  return {
    match, teams, scores, status, isLive, isFinished, winnerIndex, bestOf,
    startsIn, awaitingStart, game, eventTitle, stage, tier,
    streams, primaryStream, otherStreams, streamGroups, totalViewers,
    rosters, activePlayers, selectedPlayer, openPlayer,
    chatRoom, chatDetached, detachChat, bringChatBack,
    linkCopied, share,
  };
}
