// Links the admin adds in /admin to the "Relevant links" of one match or of every match in a
// league (an official bracket, a Discord…). Stored in the chat's SQLite file (table custom_links).
import { openChatDb } from "./chat/db";

const db = () => openChatDb(useRuntimeConfig().chatDbPath);
export const SCOPES = ["match", "league"];
const MAX_LABEL = 80;

// http(s) URLs only, so a link can never run script (javascript:) in the visitor's browser.
export function parseLinkUrl(input) {
  if (typeof input !== "string" || input.length > 2000) return null;
  try {
    const url = new URL(input.trim());
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export function parseLabel(input) {
  const label = typeof input === "string" ? input.replace(/\s+/g, " ").trim() : "";
  return label && label.length <= MAX_LABEL ? label : null;
}

// Links for one match: its own plus its league's, league links first.
export function linksForMatch(matchId, leagueId) {
  return db()
    .prepare(
      `SELECT id, scope, target_id, label, url FROM custom_links
       WHERE (scope = 'match' AND target_id = ?) OR (scope = 'league' AND target_id = ?)
       ORDER BY scope = 'match', id`
    )
    .all(matchId, leagueId ?? -1)
    .map(toLink);
}

// For the admin panel: every link on these matches and leagues.
export function linksFor(matchIds, leagueIds) {
  const select = (scope, ids) =>
    ids.length
      ? db()
          .prepare(
            `SELECT id, scope, target_id, label, url FROM custom_links
             WHERE scope = ? AND target_id IN (${ids.map(() => "?").join(",")}) ORDER BY id`
          )
          .all(scope, ...ids)
          .map(toLink)
      : [];
  return [...select("match", matchIds), ...select("league", leagueIds)];
}

export function addLink({ scope, targetId, label, url }) {
  const { lastInsertRowid } = db()
    .prepare("INSERT INTO custom_links (scope, target_id, label, url, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(scope, targetId, label, url, Date.now());
  return toLink(db().prepare("SELECT id, scope, target_id, label, url FROM custom_links WHERE id = ?").get(Number(lastInsertRowid)));
}

export function deleteLink(id) {
  return db().prepare("DELETE FROM custom_links WHERE id = ?").run(id).changes > 0;
}

function toLink(row) {
  return { id: row.id, scope: row.scope, targetId: row.target_id, label: row.label, url: row.url };
}
