// Input rules for everything a chat client sends. Anything that fails returns null.
import { surfRoomKey } from "../../shared/utils/surf.js";

export const MAX_BODY_LENGTH = 500;
const MAX_MENTIONS = 5;
const MATCH_PHASES = new Set(["not_started", "running", "finished"]);
const NICKNAME_PATTERN = /^[\p{L}\p{N}_.\- ]{2,20}$/u;
const SLUG_PATTERN = /^[a-z0-9_]{3,60}$/;

// "global", "match:<PandaScore match id>", "player:<PandaScore player id>", "ufc:<event id>" or "surf:<event key>". A room
// is only a label on its messages: nothing is stored for it until someone sends the first message.
export function parseRoom(room) {
  if (room === "global") return room;
  if (typeof room === "string" && /^(match|player|ufc):\d{1,12}$/.test(room)) return room;
  if (surfRoomKey(room)) return room;
  return null;
}

export function parseNickname(value) {
  if (typeof value !== "string") return null;
  const nickname = value.trim().replace(/\s+/g, " ");
  return NICKNAME_PATTERN.test(nickname) ? nickname : null;
}

// Two nicknames with the same key count as the same name. The key ignores case, accents,
// spaces, dots, dashes and underscores, and folds look-alikes (0/o, 1/i/l), so "Cesar",
// "César" and "c_e_s_a_r" clash, and so do "s1mple" and "simple".
export function nicknameKey(nickname) {
  return nickname
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[\s._-]/g, "")
    .replace(/0/g, "o")
    .replace(/[1i]/g, "l");
}

// Names nobody can take, so no one poses as the site.
const RESERVED_KEYS = new Set(
  ["admin", "administrator", "administrador", "moderator", "moderador", "mod", "staff",
   "support", "suporte", "system", "sistema", "brjogando", "official", "oficial"].map(nicknameKey)
);

export const isReservedNickname = (nickname) => RESERVED_KEYS.has(nicknameKey(nickname));

export function parseReplyTo(value) {
  if (value == null) return { ok: true, id: null };
  return Number.isSafeInteger(value) && value > 0 ? { ok: true, id: value } : { ok: false };
}

export function parseBody(value) {
  if (typeof value !== "string") return null;
  const body = value.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  return body && body.length <= MAX_BODY_LENGTH ? body : null;
}

export function parseMatchPhase(room, value) {
  return room.startsWith("match:") && MATCH_PHASES.has(value) ? value : null;
}

const shortText = (value, max) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

// A mention is a snapshot of the match taken when the message was sent, so it still
// renders after the match drops out of the PandaScore lists. Only mentions whose
// @slug actually appears in the body are kept.
export function parseMentions(value, body) {
  if (!Array.isArray(value)) return [];
  const usedSlugs = new Set([...body.matchAll(/@([a-z0-9_]+)/g)].map((m) => m[1]));
  const mentions = [];
  for (const item of value.slice(0, MAX_MENTIONS)) {
    if (!item || typeof item !== "object") continue;
    const { slug, matchId } = item;
    if (!SLUG_PATTERN.test(slug) || !usedSlugs.has(slug)) continue;
    if (!Number.isSafeInteger(matchId) || matchId <= 0) continue;
    if (mentions.some((m) => m.slug === slug)) continue;
    const teams = Array.isArray(item.teams) ? item.teams.slice(0, 2).map((t) => shortText(t, 40)) : [];
    mentions.push({
      slug,
      matchId,
      teams,
      game: shortText(item.game, 40),
      league: shortText(item.league, 80),
    });
  }
  return mentions;
}
