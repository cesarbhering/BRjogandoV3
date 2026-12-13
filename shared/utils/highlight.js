// Which live match is highlighted beside the home page's banner, on larger screens (owner, 2026-12-13): one with a
// Brazilian side always comes first, however few people watch it; without any, the most watched, if it has more
// than HIGHLIGHT_OVER viewers on all its streams together. Among equals, the order the matches came in.
export const HIGHLIGHT_OVER = 20_000;

/** isBrazilian(match); viewers(match): how many are watching, or null when unknown. Returns a match or null. */
export function pickHighlight(matches, { isBrazilian, viewers }) {
  const mostWatched = (list) => list.reduce((best, match) => (!best || (viewers(match) ?? -1) > (viewers(best) ?? -1) ? match : best), null);
  return mostWatched(matches.filter(isBrazilian)) || mostWatched(matches.filter((match) => (viewers(match) ?? 0) > HIGHLIGHT_OVER));
}
