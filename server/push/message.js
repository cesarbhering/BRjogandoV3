// What a notification says, and how long it's worth delivering to a phone that was off.
const MINUTE = 60;
const TTL = { soon: 10 * MINUTE, live: 30 * MINUTE, result: 4 * 60 * MINUTE }; // seconds

const WORDS = {
  "pt-BR": {
    versus: (a, b) => `${a} x ${b}`,
    score: (a, x, y, b) => `${a} ${x} x ${y} ${b}`,
    soon: (n) => (n === 1 ? "Começa em 1 minuto" : `Começa em ${n} minutos`),
    live: "Começou!",
    result: "Resultado final",
    forfeit: "Vitória por W.O.",
  },
  en: {
    versus: (a, b) => `${a} vs ${b}`,
    score: (a, x, y, b) => `${a} ${x}–${y} ${b}`,
    soon: (n) => (n === 1 ? "Starts in 1 minute" : `Starts in ${n} minutes`),
    live: "It's live!",
    result: "Final result",
    forfeit: "Won by forfeit",
  },
};

// The name when it's short enough for a notification's title; the acronym otherwise.
const nameOf = ({ name, acronym }) => (name.length <= 16 || !acronym ? name : acronym);

/** { title, body, ttl (seconds), tag, data } of a match's event ("soon", "live", "result"), in a locale. */
export function buildMessage(match, event, locale, now = Date.now()) {
  const words = WORDS[locale] || WORDS["pt-BR"];
  const [a, b] = match.opponents.map((entry) => entry.opponent);
  const score = (opponent) => match.results?.find((r) => (r.team_id ?? r.player_id) === opponent.id)?.score ?? 0;
  const minutes = Math.max(1, Math.round((Date.parse(match.begin_at || match.scheduled_at) - now) / 60_000));

  const isScore = event === "result" && !match.forfeit;
  const title = isScore ? words.score(nameOf(a), score(a), score(b), nameOf(b)) : words.versus(nameOf(a), nameOf(b));
  const winner = match.forfeit && [a, b].find((opponent) => opponent.id === match.winner_id);
  const what = { soon: () => words.soon(minutes), live: () => words.live, result: () => (winner ? `${words.forfeit}: ${nameOf(winner)}` : words.result) }[event]();
  return {
    title,
    body: [what, match.league?.name, match.videogame?.name].filter(Boolean).join(" · "),
    ttl: TTL[event],
    tag: `match-${match.id}`, // a match's newer notification replaces the older one
    data: { match: String(match.id), event }, // tells the app what to open
  };
}
