// Small readings of PandaScore match fields shared by the cards and the match modal.

const MOVED_MIN_MS = 30 * 60 * 1000;

// The original start time when a match not yet played was moved by half an hour or more.
// PandaScore marks many matches "rescheduled" for a 10-minute slip; those aren't worth a badge.
export function rescheduledFrom(match) {
  if (!match?.rescheduled || !match.original_scheduled_at || match.status !== "not_started") return null;
  const now = Date.parse(match.begin_at || match.scheduled_at);
  const before = Date.parse(match.original_scheduled_at);
  return Math.abs(now - before) >= MOVED_MIN_MS ? match.original_scheduled_at : null;
}

// Score of opponents[index]: results are matched by id, since PandaScore doesn't promise the same
// order in results as in opponents. One-on-one games key results by player_id instead of team_id.
export function scoreOf(match, index) {
  const id = match?.opponents?.[index]?.opponent?.id;
  return match?.results?.find((result) => (result.team_id ?? result.player_id) === id)?.score ?? match?.results?.[index]?.score ?? 0;
}
