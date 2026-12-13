// A visitor picks who wins, or changes the pick: PUT /api/predictions/<match id> { side: <opponent id> }
// x-prediction-key: the browser's key (required). Only for matches in the upcoming list, until their scheduled start.
//
// There is no account, so someone could make keys to pile up votes: the limits per address slow that down
// (in memory only, no IP is stored). Loose, because mobile carriers put many phones behind one address.
// There is nothing to win, which is the better protection.
import { isOpenForPicks } from "#shared/utils/predictions";
import { requestClientInfo } from "../../chat/client-info";
import { openChatDb } from "../../chat/db";
import { getMatch } from "../../live/matches";
import { parseId } from "../../match-posts";
import { getPick, savePick, viewPicks, voterOf } from "../../predictions/store.js";

const allowVisitor = createRateLimit(40, 60 * 1000);
const allowIp = createRateLimit(300, 10 * 60 * 1000);
const allowNewOnMatch = createRateLimit(30, 60 * 60 * 1000);

// Errors carry a code the page turns into a message (i18n predictions.errors.<code>).
const fail = (statusCode, code) => createError({ statusCode, statusMessage: code, data: { code } });

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event);
  const id = parseId(getRouterParam(event, "id"));
  const voter = voterOf(getHeader(event, "x-prediction-key"));
  const side = parseId((await readBody(event).catch(() => null))?.side);
  if (!id || !voter || !side) throw fail(400, "invalid");

  const match = getMatch(id);
  if (!isOpenForPicks(match)) throw fail(409, "closed");
  if (!match.opponents.some((o) => o.opponent.id === side)) throw fail(400, "invalid");

  const db = openChatDb(config.chatDbPath);
  const ip = requestClientInfo(event, config.chatClientIpHeader).ip || "unknown";
  if (!allowVisitor(voter) || !allowIp(ip)) throw fail(429, "rateLimited");
  if (!getPick(db, id, voter) && !allowNewOnMatch(`${ip}:${id}`)) throw fail(429, "rateLimited");

  savePick(db, { matchId: id, voter, side });
  setHeader(event, "cache-control", "no-store");
  return viewPicks(db, id, voter, true);
});
