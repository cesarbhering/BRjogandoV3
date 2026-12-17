// What a playoff match is worth (owner, 2026-12-13: chosen over a band, tags and a golden card), from how PandaScore names
// things: the stage is called "Playoffs" and the match starts with its round ("Lower bracket semifinal 2: A vs B").
//
// Says only what is true of every event: a lower bracket loss is always the end, an upper bracket one never is, and a
// semifinal's loser may still play for third place, so that one says what the winner gets.
const ROUNDS = [
  [/3rd place|third place/i, "third"],
  [/lower bracket|losers? bracket/i, "out"],
  [/upper bracket|winners? bracket/i, "lower"],
  [/semi-?finals?/i, "final"],
  [/quarter-?finals?/i, "semifinal"],
  [/round of 16/i, "quarterfinal"],
  [/\bfinals?\b/i, "title"],
];

/** A key of i18n stakes.*, or null outside playoffs: title, third, out, lower, final, semifinal, quarterfinal, playoffs. */
export function stakeOf(match) {
  if (!/play-?offs?|^top \d+$/i.test(match?.tournament?.name || "")) return null; // "Top 8": fighting games
  const round = match.name?.includes(":") ? match.name.split(":")[0] : "";
  return ROUNDS.find(([pattern]) => pattern.test(round))?.[1] || "playoffs";
}
