// Data and reasoning behind the "road to the title" section of the match modal
// (components/modals/RoadToTitle.vue). The server does the fetching and groups bracket matches into
// rounds (server/api/tournaments/[id]/road.get.js); this works out what the rounds mean: where a
// match's teams come from and who is still in the running.

const REFRESH_LIVE_MS = 60 * 1000;

// PandaScore names rounds in English ("Lower bracket round 3", "Grand final"). Portuguese visitors
// get them translated piece by piece; unknown words stay as they are.
const PT_ROUND_WORDS = [
  [/grand final/i, "grande final"],
  [/3rd place decider|third place( match| decider)?|3rd place( match)?/i, "disputa de 3º lugar"],
  [/upper bracket/i, "chave superior"],
  [/lower bracket/i, "chave inferior"],
  [/quarterfinals?/i, "quartas de final"],
  [/semifinals?/i, "semifinal"],
  [/round of 16/i, "oitavas de final"],
  [/\bfinals?\b/i, "final"],
  [/\bround\b/i, "rodada"],
  [/\bmatch\b/i, "jogo"],
  [/\bdecider\b/i, "decisivo"],
];

export function useRoad(matchRef) {
  const match = computed(() => toValue(matchRef));
  const { t, locale } = useI18n();
  const tournamentId = computed(() => match.value?.tournament_id || match.value?.tournament?.id || null);

  const road = ref(null);
  const loading = ref(true);
  const failed = ref(false);

  async function load() {
    if (!tournamentId.value) {
      loading.value = false;
      return;
    }
    try {
      road.value = await $fetch(`/api/tournaments/${tournamentId.value}/road`);
      failed.value = false;
    } catch {
      if (!road.value) failed.value = true;
    } finally {
      loading.value = false;
    }
  }

  // While a match of the stage is live, results move the bracket: refresh with the server cache.
  let timer = null;
  onMounted(() => {
    load();
    timer = setInterval(() => road.value?.live && !document.hidden && load(), REFRESH_LIVE_MS);
  });
  onBeforeUnmount(() => clearInterval(timer));

  // ---- Names ---------------------------------------------------------------------------------
  function translate(label) {
    if (!label) return "";
    if (!String(locale.value).startsWith("pt")) return label;
    let text = label;
    for (const [pattern, word] of PT_ROUND_WORDS) text = text.replace(pattern, word);
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  // Inside a section the header already says "Upper/Lower bracket", so columns drop it.
  const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
  const columnName = (round) =>
    capitalize(translate(round.section === "upper" || round.section === "lower" ? round.label.replace(/^(upper|lower) bracket\s*/i, "") || round.label : round.label));
  const roundName = (round) => translate(round?.label);
  // "Semifinal 2", for "Winner of Semifinal 2".
  const shortName = (m) => translate((m?.name || "").split(":")[0].trim());

  // ---- Bracket reasoning ---------------------------------------------------------------------
  const rounds = computed(() => (road.value?.kind === "bracket" ? road.value.rounds : []));
  const allMatches = computed(() =>
    road.value?.kind === "bracket" ? rounds.value.flatMap((round) => round.matches) : (road.value?.days || []).flatMap((day) => day.matches)
  );
  const byId = computed(() => new Map(allMatches.value.map((m) => [m.id, m])));
  const roundOf = computed(() => {
    const map = new Map();
    for (const round of rounds.value) for (const m of round.matches) map.set(m.id, round);
    return map;
  });

  const currentId = computed(() => match.value?.id);
  const currentRound = computed(() => roundOf.value.get(currentId.value) || null);

  // Where the winner and the loser of a match go next (null = champion / out).
  function nextOf(matchId) {
    let win = null;
    let lose = null;
    for (const m of allMatches.value) {
      for (const p of m.prev) {
        if (p.matchId !== matchId) continue;
        if (p.type === "winner") win = m;
        else if (p.type === "loser") lose = m;
      }
    }
    return { win, lose };
  }

  // A slot of a match: the team when known, otherwise where it comes from ("Winner of Semifinal 1").
  function slotLabel(m, index) {
    const team = m.opponents[index];
    if (team) return team.acronym;
    const feeder = m.prev[index];
    const source = feeder && byId.value.get(feeder.matchId);
    if (!source) return t("road.tbd");
    return t(feeder.type === "loser" ? "road.loserOf" : "road.winnerOf", { match: shortName(source) });
  }

  // Teams still in the running and teams already out. Each team is judged by its latest match:
  // still to play or won means in; lost means out, unless the loss sends it somewhere (a lower
  // bracket). PandaScore often leaves out the link from an upper-bracket loss to the lower
  // bracket, so a loss in the upper bracket never counts as elimination.
  const standing = computed(() => {
    const teams = new Map();
    const latest = new Map(); // team id -> its most recent finished (or canceled) match
    const pending = new Set();
    for (const m of allMatches.value) {
      for (const o of m.opponents) {
        if (!o) continue;
        teams.set(o.id, o);
        if (m.status === "running" || m.status === "not_started") pending.add(o.id);
        // Walkovers come as "canceled" with a winner; a canceled match without one was dropped,
        // and if it was a team's last match, the team didn't go on.
        if (m.status === "finished" || m.status === "canceled") {
          const before = latest.get(o.id);
          if (!before || String(m.beginAt) > String(before.beginAt)) latest.set(o.id, m);
        }
      }
    }
    const champion = road.value?.tournament?.champion?.id || null;
    const isOut = (team) => {
      if (champion) return team.id !== champion;
      if (pending.has(team.id)) return false;
      const last = latest.get(team.id);
      if (!last || last.winnerId === team.id) return false;
      if (!last.winnerId) return true;
      if (nextOf(last.id).lose) return false;
      return !(roundOf.value.get(last.id)?.section === "upper");
    };
    const list = [...teams.values()];
    return {
      alive: list.filter((team) => !isOut(team)).sort((a, b) => (b.id === champion) - (a.id === champion) || b.brazilian - a.brazilian),
      out: list.filter(isOut),
      champion,
    };
  });

  // ---- Group stages ----------------------------------------------------------------------------
  const standings = computed(() => (road.value?.kind === "groups" ? road.value.standings : []));
  const matchesOf = (teamId) => allMatches.value.filter((m) => m.opponents.some((o) => o?.id === teamId));

  const teamIds = computed(() => (match.value?.opponents || []).map((o) => o?.opponent?.id).filter(Boolean));
  const isInThisMatch = (teamId) => teamIds.value.includes(teamId);

  const scoreLine = (m) => (m.opponents.every((o) => o?.score != null) ? `${m.opponents[0].score}–${m.opponents[1].score}` : null);

  const dayLabel = (day) =>
    day === "tbd"
      ? t("road.tbd")
      : new Date(`${day}T12:00:00Z`).toLocaleDateString(locale.value, { weekday: "short", day: "2-digit", month: "2-digit" });

  return {
    road, loading, failed, reload: load,
    rounds, allMatches, byId, roundOf, currentId, currentRound,
    translate, columnName, roundName, shortName, slotLabel,
    nextOf, standing,
    standings, matchesOf, teamIds, isInThisMatch, scoreLine, dayLabel,
  };
}
