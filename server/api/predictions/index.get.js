// The predictions page (/palpites, pages/palpites.vue): GET /api/predictions
// -> { open: [{ match, picks }], mine: [{ match, side, outcome, picks }], record: { settled, hits, streak } }
//
// open: the next matches to predict, Brazilian ones first when there are enough. mine and record: this
// visitor's (x-prediction-key), newest match first; empty without a key, as in the server's render.
// Matches come from the live lists and the archive. One that ended while the server was down is in neither:
// a few of those are asked of PandaScore in the background, and are in the archive at the next visit.
import { isOpenForPicks, outcomeOf, recordOf } from "#shared/utils/predictions";
import { openChatDb } from "../../chat/db";
import { getArchivedMatch } from "../../live/archive";
import { findMatch } from "../../live/lookup";
import { getList, getMatch } from "../../live/matches";
import { slim } from "../../live/slim";
import { listPicks, viewPicks, voterOf } from "../../predictions/store.js";

const OPEN_MAX = 12;
const OPEN_MIN = 6; // fewer Brazilian matches than this, and S-tier ones join them
const MINE_MAX = 300;
const LOST_MAX = 3;

const timeOf = (match) => Date.parse(match.begin_at || match.scheduled_at || 0) || 0;

function nextMatches() {
  const open = getList("upcoming").filter((match) => isOpenForPicks(match));
  const picked = open.filter((m) => m.brazilian).slice(0, OPEN_MAX);
  if (picked.length < OPEN_MIN) picked.push(...open.filter((m) => !m.brazilian && m.tournament?.tier === "s").slice(0, OPEN_MIN - picked.length));
  return picked.sort((a, b) => timeOf(a) - timeOf(b));
}

export default defineEventHandler((event) => {
  const db = openChatDb(useRuntimeConfig(event).chatDbPath);
  const voter = voterOf(getHeader(event, "x-prediction-key"));
  setHeader(event, "cache-control", "no-store");

  const mine = [];
  const lost = [];
  for (const { matchId, side } of voter ? listPicks(db, voter, MINE_MAX) : []) {
    const match = getMatch(matchId) || getArchivedMatch(matchId);
    if (!match) lost.push(matchId);
    else mine.push({ match: slim(match), side, outcome: outcomeOf(match, side), picks: viewPicks(db, matchId, voter, isOpenForPicks(match)) });
  }
  for (const id of lost.slice(0, LOST_MAX)) findMatch(id).catch(() => {});
  mine.sort((a, b) => timeOf(b.match) - timeOf(a.match));

  return {
    open: nextMatches().map((match) => ({ match: slim(match), picks: viewPicks(db, match.id, voter, true) })),
    mine,
    record: recordOf(mine.map((item) => item.outcome)),
  };
});
