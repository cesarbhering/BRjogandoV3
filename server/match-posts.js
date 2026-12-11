// X (Twitter) posts attached to a match, stored in the chat's SQLite file (table match_posts, see
// server/chat/db.js). The admin (app/pages/admin.vue) can add any post; visitors can add posts from
// verified accounts in the modal (app/components/modals/MatchPosts.vue). The modal shows them as
// compact cards, so each post's author and text are read once from X's oEmbed API and stored.
import { openChatDb } from "./chat/db";

const db = () => openChatDb(useRuntimeConfig().chatDbPath);

const COLUMNS =
  "id, match_id, tweet_id, url, created_at, author_name, author_handle, text, posted_label, has_media, verified, added_by, " +
  "ip, user_agent, browser, os, device, chat_user_id, nickname";

// Accepts x.com and twitter.com links (with www./mobile.) to one post:
// https://x.com/<user>/status/<id>, with or without query string or trailing path.
// Returns { tweetId, url } with the link normalised to x.com, or null.
export function parsePostUrl(input) {
  if (typeof input !== "string") return null;
  let url;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^(www\.|mobile\.)/, "");
  if (!["x.com", "twitter.com"].includes(host)) return null;
  const match = url.pathname.match(/^\/([A-Za-z0-9_]{1,15})\/status(?:es)?\/(\d{1,25})(?:\/|$)/);
  if (!match) return null;
  return { tweetId: match[2], url: `https://x.com/${match[1]}/status/${match[2]}` };
}

export async function listPosts(matchId) {
  const rows = db().prepare(`SELECT ${COLUMNS} FROM match_posts WHERE match_id = ? ORDER BY id`).all(matchId);
  await fillMissingDetails(rows);
  return rows.map(toPost);
}

// Every post, grouped by match id: { [matchId]: [post, ...] }.
export function listPostsByMatch(matchIds) {
  const rows = matchIds.length
    ? db()
        .prepare(
          `SELECT ${COLUMNS} FROM match_posts
           WHERE match_id IN (${matchIds.map(() => "?").join(",")}) ORDER BY id`
        )
        .all(...matchIds)
    : [];
  const grouped = {};
  for (const row of rows) (grouped[row.match_id] ||= []).push(toPost(row, { withSender: true }));
  return grouped;
}

// Returns the new post, or null when that post is already on the match.
// addedBy is "admin" or "visitor"; verified is true/false when already checked, null otherwise.
// client is the sender's { ip, userAgent, browser, os, device } (server/chat/client-info.js) and
// chatUser their chat account { id, nickname }, when they have one.
export async function addPost(matchId, { tweetId, url }, { addedBy = "admin", verified = null, client = {}, chatUser = null } = {}) {
  const { changes, lastInsertRowid } = db()
    .prepare(
      `INSERT OR IGNORE INTO match_posts (match_id, tweet_id, url, created_at, added_by, verified,
                                          ip, user_agent, browser, os, device, chat_user_id, nickname)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      matchId,
      tweetId,
      url,
      Date.now(),
      addedBy,
      verified == null ? null : verified ? 1 : 0,
      client.ip ?? null,
      client.userAgent ?? null,
      client.browser ?? null,
      client.os ?? null,
      client.device ?? null,
      chatUser?.id ?? null,
      chatUser?.nickname ?? (addedBy === "admin" ? "admin" : null)
    );
  if (!changes) return null;
  const row = db().prepare(`SELECT ${COLUMNS} FROM match_posts WHERE id = ?`).get(Number(lastInsertRowid));
  await fillMissingDetails([row]);
  return toPost(row, { withSender: addedBy === "admin" });
}

export function hasPost(matchId, tweetId) {
  return !!db().prepare("SELECT 1 FROM match_posts WHERE match_id = ? AND tweet_id = ?").get(matchId, tweetId);
}

export function countVisitorPosts(matchId) {
  return db().prepare("SELECT COUNT(*) AS n FROM match_posts WHERE match_id = ? AND added_by = 'visitor'").get(matchId).n;
}

export function deletePost(id) {
  return db().prepare("DELETE FROM match_posts WHERE id = ?").run(id).changes > 0;
}

// withSender adds who sent the post (IP, browser…); only the admin API asks for it.
function toPost(row, { withSender = false } = {}) {
  const post = {
    id: row.id,
    matchId: row.match_id,
    tweetId: row.tweet_id,
    url: row.url,
    createdAt: row.created_at,
    author: row.author_name ? { name: row.author_name, handle: row.author_handle } : null,
    text: row.text,
    postedLabel: row.posted_label,
    hasMedia: !!row.has_media,
    verified: row.verified == null ? null : !!row.verified,
    addedBy: row.added_by,
  };
  if (withSender) {
    post.sender = {
      nickname: row.nickname,
      chatUserId: row.chat_user_id,
      ip: row.ip,
      userAgent: row.user_agent,
      browser: row.browser,
      os: row.os,
      device: row.device,
    };
  }
  return post;
}

// Positive integer from a route param or body field, or null.
export function parseId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

// ---- Post details from X's oEmbed API ------------------------------------------
// https://developer.x.com/en/docs/x-for-websites/oembed-api — public, no key. A post that
// couldn't be read (deleted, private, X down) keeps only its link and is retried at most
// every RETRY_MS while the modal asks for it.

const RETRY_MS = 10 * 60 * 1000;
const lastTry = new Map(); // post id -> time of the last failed read
const lastVerifiedTry = new Map(); // same, for the verified check

async function fillMissingDetails(rows) {
  const canRetry = (tries, row) => Date.now() - (tries.get(row.id) || 0) > RETRY_MS;
  const missing = rows.filter((row) => row.author_name == null && canRetry(lastTry, row));
  const unchecked = rows.filter((row) => row.verified == null && canRetry(lastVerifiedTry, row));
  const checks = unchecked.map(async (row) => {
    const verified = await checkVerified(row.tweet_id);
    if (verified == null) return lastVerifiedTry.set(row.id, Date.now());
    lastVerifiedTry.delete(row.id);
    db().prepare("UPDATE match_posts SET verified = ? WHERE id = ?").run(verified ? 1 : 0, row.id);
    row.verified = verified ? 1 : 0;
  });
  await Promise.all([
    ...checks,
    ...missing.map(async (row) => {
      const details = await fetchPostDetails(row.url);
      if (!details) {
        lastTry.set(row.id, Date.now());
        return;
      }
      lastTry.delete(row.id);
      db()
        .prepare(
          `UPDATE match_posts SET author_name = ?, author_handle = ?, text = ?, posted_label = ?, has_media = ?
           WHERE id = ?`
        )
        .run(details.authorName, details.authorHandle, details.text, details.postedLabel, details.hasMedia ? 1 : 0, row.id);
      Object.assign(row, {
        author_name: details.authorName,
        author_handle: details.authorHandle,
        text: details.text,
        posted_label: details.postedLabel,
        has_media: details.hasMedia ? 1 : 0,
      });
    }),
  ]);
}

// ---- Verified accounts ---------------------------------------------------------
// X's oEmbed has no verification data, so this reads the post from the endpoint X's own embeds
// use (cdn.syndication.twimg.com, no key; the token is derived from the id the same way X's
// embed script does it). It is not a documented API and may change.
// A checkmark of any kind counts: paid/X Premium (is_blue_verified), legacy (verified), or an
// organisation (verified_type "Business" / "Government").
// Returns true or false, or null when the post can't be read (deleted, private, X down).
export async function checkVerified(tweetId) {
  const token = ((Number(tweetId) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, "");
  try {
    const response = await fetch(
      `https://cdn.syndication.twimg.com/tweet-result?id=${encodeURIComponent(tweetId)}&lang=en&token=${token}`,
      { signal: AbortSignal.timeout(6000) }
    );
    if (!response.ok) return null;
    const user = (await response.json())?.user;
    if (!user) return null;
    return !!(user.is_blue_verified || user.verified || user.verified_type);
  } catch {
    return null;
  }
}

async function fetchPostDetails(url) {
  try {
    const response = await fetch(
      `https://publish.x.com/oembed?omit_script=true&dnt=true&url=${encodeURIComponent(url)}`,
      { signal: AbortSignal.timeout(6000) }
    );
    if (!response.ok) return null;
    return parseOembed(await response.json());
  } catch {
    return null;
  }
}

// The oEmbed html is
//   <blockquote class="twitter-tweet"><p lang dir>TEXT</p>&mdash; Name (@handle) <a href>Dec 10, 2026</a></blockquote>
// TEXT keeps the post's links as <a>; photos and videos appear as a pic.twitter.com link.
export function parseOembed(data) {
  const html = String(data?.html || "");
  const body = html.match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1];
  if (body == null) return null;
  const hasMedia = /pic\.(twitter|x)\.com\//.test(body);
  const text = decode(
    body
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<a[^>]*>\s*pic\.(twitter|x)\.com\/[^<]*<\/a>/gi, "")
      .replace(/<[^>]+>/g, "")
  ).trim();
  const byline = html.match(/<\/p>\s*&mdash;\s*([\s\S]*?)\(@([A-Za-z0-9_]{1,15})\)\s*<a[^>]*>([^<]*)<\/a>/);
  return {
    authorName: decode(byline?.[1] || data.author_name || "").trim() || null,
    authorHandle: byline?.[2] || String(data.author_url || "").split("/").pop() || null,
    text: text || (hasMedia ? "" : null),
    postedLabel: byline?.[3]?.trim() || null,
    hasMedia,
  };
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decode(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code) => {
    if (code[0] === "#") {
      const point = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(point) ? String.fromCodePoint(point) : whole;
    }
    return ENTITIES[code.toLowerCase()] ?? whole;
  });
}
