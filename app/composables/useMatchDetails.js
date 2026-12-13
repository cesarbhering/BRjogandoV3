// Everything the match modal (components/modals/MatchModal.vue) needs that isn't layout: teams,
// score, state, countdown, streams, rosters, chat window, player selection and sharing.
import { useGamesStore } from "~/stores/games";
import { gameArt } from "~/utils/games";
import { streamPlatform, streamChannel, pickPrimaryStream } from "~/utils/streamInfo";

export function useMatchDetails(matchRef) {
  const match = computed(() => toValue(matchRef));
  const gamesStore = useGamesStore();
  const { t, locale } = useI18n();
  const localePath = useLocalePath();
  const { siteUrl } = useRuntimeConfig().public;

  // ---- Teams and score ----------------------------------------------------------
  const teams = computed(() =>
    [0, 1].map((index) => {
      const entry = match.value.opponents?.[index];
      const opponent = entry?.opponent;
      // country: the organisation's location for a team, the nationality for a player (one-on-one games).
      return opponent
        ? {
            id: opponent.id,
            slug: opponent.slug || null, // its page's address (TeamLink); players have none
            name: opponent.name,
            acronym: opponent.acronym || opponent.name,
            imageUrl: opponent.image_url,
            location: opponent.location,
            country: (entry.type === "Player" ? opponent.nationality : opponent.location) || null,
            isPlayer: entry.type === "Player",
          }
        : { id: null, slug: null, name: t("match.tbd"), acronym: t("match.tbd"), imageUrl: null, location: null, country: null, isPlayer: false };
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
    art: gameArt(match.value.videogame),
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
        const { platform, icon } = streamPlatform(stream.raw_url);
        return {
          url: stream.raw_url,
          channel: stream.name || streamChannel(stream.raw_url),
          language: stream.language,
          official: stream.official,
          main: stream.main,
          platform,
          icon,
          viewers: viewersOf(stream.raw_url),
        };
      })
  );
  // The stream to highlight (utils/streamInfo.js): Portuguese for Portuguese visitors, else the official one.
  const primaryStream = computed(() => pickPrimaryStream(streams.value, locale.value));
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
  // Everyone PandaScore has as active, which can be more than five (a coach, somebody who left). Cutting the list hid real
  // players, like the only Brazilian of a team. With too many, the ones it updated last come first: the current squad.
  const SQUAD_MAX = 10;
  const activePlayers = (index) => {
    const players = (rosters.value?.[index]?.players || []).filter((player) => player.active);
    const day = (player) => String(player.modified_at || "").slice(0, 10);
    return (players.length > 5 ? [...players].sort((a, b) => day(b).localeCompare(day(a))) : players).slice(0, SQUAD_MAX);
  };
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
    const url = isApp
      ? `${siteUrl}${locale.value === "en" ? "/en" : ""}/partida/${match.value.id}`
      : `${window.location.origin}${localePath(`/partida/${match.value.id}`)}`;
    if (__BRJ_APP__) {
      // The phone's own share sheet; closing it without sharing rejects, which isn't an error.
      const { Share } = await import("@capacitor/share");
      if ((await Share.canShare()).value) return Share.share({ url, title: eventTitle.value }).catch(() => {});
    }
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
