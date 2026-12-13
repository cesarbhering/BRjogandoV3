// The rules of predictions ("palpites"), the same on the server (which enforces them) and in the browser.
// side: the id of the opponent picked (a team's, or a player's in one-on-one games).

/** Picks are taken until the scheduled start, so a late start gives nobody an advantage. */
export function isOpenForPicks(match, now = Date.now()) {
  const at = Date.parse(match?.begin_at || match?.scheduled_at || "");
  return match?.status === "not_started" && at > now && (match.opponents || []).filter((o) => o?.opponent?.id).length === 2;
}

/** How a pick went: "pending", "hit", "miss", or "void" (canceled, a draw, or the side picked didn't play). */
export function outcomeOf(match, side) {
  if (match?.status === "canceled") return "void";
  if (match?.status !== "finished") return "pending";
  if (!match.winner_id || !(match.opponents || []).some((o) => o?.opponent?.id === side)) return "void";
  return match.winner_id === side ? "hit" : "miss";
}

/** The numbers of a list of picks, newest match first: { settled, hits, streak (right in a row, up to now) }. */
export function recordOf(outcomes) {
  const settled = outcomes.filter((o) => o === "hit" || o === "miss");
  const firstMiss = settled.indexOf("miss");
  return {
    settled: settled.length,
    hits: settled.filter((o) => o === "hit").length,
    streak: firstMiss === -1 ? settled.length : firstMiss,
  };
}

// Over this many picks, a match's split is public: on the cards, and before picking (owner, 2026-12-13). With
// fewer it says little, and seeing it first would only make people follow the majority.
export const PUBLIC_OVER = 10;

/** { total, percents: [a, b] } (adding up to 100) of a match's picks, or null without any. counts: { <side>: n } */
export function splitOf(counts, match) {
  const ids = (match?.opponents || []).map((o) => o?.opponent?.id);
  if (!counts || ids.length !== 2) return null;
  const [a, b] = ids.map((id) => counts[id] || 0);
  if (!(a + b)) return null;
  const first = Math.round((a / (a + b)) * 100);
  return { total: a + b, percents: [first, 100 - first] };
}
