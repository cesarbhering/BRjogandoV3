// SQLite storage for the chat, using Node's built-in driver (no native build step).
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { nicknameKey } from "./validate.js";

const HISTORY_PAGE_SIZE = 50;
const REPLY_PREVIEW_LENGTH = 140;

let db = null;

export class NicknameTakenError extends Error {}

// Each entry runs once, in order, inside a transaction. user_version tracks the last one applied.
const MIGRATIONS = [
  // 1: users and messages
  `
  CREATE TABLE users (
    id          TEXT PRIMARY KEY,
    token_hash  TEXT NOT NULL UNIQUE,
    nickname    TEXT NOT NULL,
    created_at  INTEGER NOT NULL
  );

  -- room is "global" or "match:<PandaScore match id>". The match id never changes,
  -- so a match room keeps its history from upcoming to live to finished.
  CREATE TABLE messages (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    room        TEXT NOT NULL,
    user_id     TEXT NOT NULL REFERENCES users(id),
    body        TEXT NOT NULL,
    mentions    TEXT,             -- JSON array of match mentions, see server/chat/validate.js
    match_phase TEXT,             -- not_started | running | finished, when sent in a match room
    created_at  INTEGER NOT NULL
  );

  CREATE INDEX messages_room_id ON messages (room, id);
  `,
  // 2: flag shown after the nickname (ISO 3166-1 alpha-2, from the visitor's IP)
  `ALTER TABLE users ADD COLUMN country TEXT;`,
  // 3: one nickname per person, and replies
  (database) => {
    database.exec(`
      ALTER TABLE users ADD COLUMN nickname_key TEXT;
      ALTER TABLE messages ADD COLUMN reply_to_id INTEGER REFERENCES messages(id);
    `);
    // Existing look-alike nicknames get a number, oldest first, so the unique index can be built.
    const taken = new Set();
    const users = database.prepare("SELECT id, nickname FROM users ORDER BY created_at").all();
    const update = database.prepare("UPDATE users SET nickname = ?, nickname_key = ? WHERE id = ?");
    for (const { id, nickname } of users) {
      let name = nickname;
      for (let n = 2; taken.has(nicknameKey(name)); n++) name = `${nickname.slice(0, 18)}${n}`;
      taken.add(nicknameKey(name));
      update.run(name, nicknameKey(name), id);
    }
    database.exec("CREATE UNIQUE INDEX users_nickname_key ON users (nickname_key);");
  },
  // 4: X (Twitter) posts the admin attaches to a match, shown in its modal (server/match-posts.js)
  `
  CREATE TABLE match_posts (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    match_id    INTEGER NOT NULL,   -- PandaScore match id
    tweet_id    TEXT NOT NULL,
    url         TEXT NOT NULL,      -- https://x.com/<user>/status/<tweet id>
    created_at  INTEGER NOT NULL,
    UNIQUE (match_id, tweet_id)
  );
  `,
  // 5: the post's author and text, read from X's oEmbed API when it is added, for the compact cards
  `
  ALTER TABLE match_posts ADD COLUMN author_name TEXT;
  ALTER TABLE match_posts ADD COLUMN author_handle TEXT;
  ALTER TABLE match_posts ADD COLUMN text TEXT;
  ALTER TABLE match_posts ADD COLUMN posted_label TEXT;  -- the date as X writes it, e.g. "Dec 10, 2026"
  ALTER TABLE match_posts ADD COLUMN has_media INTEGER NOT NULL DEFAULT 0;
  `,
  // 6: visitors can add posts from verified accounts in the modal; the admin can add any post
  `
  ALTER TABLE match_posts ADD COLUMN verified INTEGER;              -- 1/0, NULL until checked
  ALTER TABLE match_posts ADD COLUMN added_by TEXT NOT NULL DEFAULT 'admin';  -- admin | visitor
  `,
  // 7: who sent each chat message and X post, to trace bad actors (server/chat/client-info.js).
  // Never returned to visitors.
  `
  ALTER TABLE messages ADD COLUMN ip TEXT;
  ALTER TABLE messages ADD COLUMN user_agent TEXT;
  ALTER TABLE messages ADD COLUMN browser TEXT;
  ALTER TABLE messages ADD COLUMN os TEXT;
  ALTER TABLE messages ADD COLUMN device TEXT;        -- desktop | mobile | tablet | bot
  CREATE INDEX messages_ip ON messages (ip);

  ALTER TABLE match_posts ADD COLUMN ip TEXT;
  ALTER TABLE match_posts ADD COLUMN user_agent TEXT;
  ALTER TABLE match_posts ADD COLUMN browser TEXT;
  ALTER TABLE match_posts ADD COLUMN os TEXT;
  ALTER TABLE match_posts ADD COLUMN device TEXT;
  ALTER TABLE match_posts ADD COLUMN chat_user_id TEXT;  -- the visitor's chat account, when they have one
  ALTER TABLE match_posts ADD COLUMN nickname TEXT;      -- their chat nickname then, or "admin"
  CREATE INDEX match_posts_ip ON match_posts (ip);
  `,
  // 8: links the admin adds to a match's (or a whole league's) "Relevant links" (server/match-links.js)
  `
  CREATE TABLE custom_links (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    scope       TEXT NOT NULL,      -- match | league
    target_id   INTEGER NOT NULL,   -- PandaScore match id or league id
    label       TEXT NOT NULL,
    url         TEXT NOT NULL,
    created_at  INTEGER NOT NULL
  );
  CREATE INDEX custom_links_target ON custom_links (scope, target_id);
  `,
  // 9: the match archive (server/live/archive.js): every match that ended, as PandaScore last sent
  // it, so its page lives on without asking PandaScore again. No visitor data in here.
  `
  CREATE TABLE match_snapshots (
    match_id     INTEGER PRIMARY KEY,  -- PandaScore match id
    status       TEXT NOT NULL,        -- finished | canceled
    begin_at     INTEGER,              -- ms, for the sitemap and future hub pages
    videogame    TEXT,                 -- PandaScore slug (cs-go, valorant, …)
    brazilian    INTEGER NOT NULL DEFAULT 0,
    has_lineups  INTEGER NOT NULL DEFAULT 0,
    modified_at  TEXT,                 -- PandaScore's, to skip rewriting an unchanged match
    data         BLOB NOT NULL,        -- deflated JSON: { match, lineups }
    saved_at     INTEGER NOT NULL
  );
  CREATE INDEX match_snapshots_begin ON match_snapshots (begin_at);
  `,
  // 10: the phone app's notifications (server/push/store.js). push_devices: one row per phone that turned
  // them on. push_targets: what it saved. push_events: what was already sent, so nothing goes out twice.
  `
  CREATE TABLE push_devices (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    address     TEXT NOT NULL UNIQUE,  -- the device's address at Firebase
    platform    TEXT NOT NULL,         -- android | ios
    locale      TEXT NOT NULL,         -- pt-BR | en
    soon        INTEGER NOT NULL,      -- the three switches: starts in 10 minutes,
    live        INTEGER NOT NULL,      -- it's live,
    result      INTEGER NOT NULL,      -- the final result
    created_at  INTEGER NOT NULL,
    seen_at     INTEGER NOT NULL       -- last time the app sent its state
  );
  CREATE INDEX push_devices_seen ON push_devices (seen_at);
  CREATE TABLE push_targets (
    device_id   INTEGER NOT NULL REFERENCES push_devices (id) ON DELETE CASCADE,
    kind        TEXT NOT NULL,         -- team | player | match | except (a followed team's match left out)
    target_id   INTEGER NOT NULL,      -- PandaScore id
    PRIMARY KEY (device_id, kind, target_id)
  ) WITHOUT ROWID;
  CREATE TABLE push_events (
    match_id    INTEGER NOT NULL,
    event       TEXT NOT NULL,         -- soon | live | result
    begin_at    INTEGER NOT NULL,      -- the match's start then: one moved much later is announced again
    sent_at     INTEGER NOT NULL,
    PRIMARY KEY (match_id, event)
  ) WITHOUT ROWID;
  `,
  // 11: the teams seen in matches, for their pages (server/live/teams.js). No visitor data in here.
  // team_slugs keeps every address a team has had, so old links still find it.
  `
  CREATE TABLE teams (
    team_id       INTEGER PRIMARY KEY,         -- PandaScore team id (one per organisation and game)
    slug          TEXT NOT NULL,               -- its page: /times/<slug>
    name          TEXT NOT NULL,
    acronym       TEXT,
    image         TEXT,
    country       TEXT,
    videogame_id  INTEGER,
    videogame     TEXT,                        -- PandaScore slug (cs-go, valorant, …)
    videogame_name TEXT,
    last_match_at INTEGER NOT NULL DEFAULT 0,  -- ms, the latest match it was seen in
    players       TEXT,                        -- JSON, the squad; NULL until its page was asked for
    result_ids    TEXT,                        -- JSON, its latest finished matches (in match_snapshots)
    loaded_at     INTEGER NOT NULL DEFAULT 0   -- ms, when players and result_ids were read
  );
  CREATE INDEX teams_last_match ON teams (last_match_at);
  CREATE TABLE team_slugs (
    slug     TEXT PRIMARY KEY,
    team_id  INTEGER NOT NULL
  ) WITHOUT ROWID;
  `,
  // 12: predictions (server/predictions/store.js): one pick per visitor and match. voter is the hash of a random
  // key only their browser has; no name or IP.
  `
  CREATE TABLE predictions (
    match_id    INTEGER NOT NULL,  -- PandaScore match id
    voter       TEXT NOT NULL,
    side        INTEGER NOT NULL,  -- the opponent picked: a team id, or a player id in one-on-one games
    created_at  INTEGER NOT NULL,
    PRIMARY KEY (match_id, voter)
  ) WITHOUT ROWID;
  CREATE INDEX predictions_voter ON predictions (voter, created_at);
  CREATE INDEX predictions_created ON predictions (created_at);
  `,
  // 13: in a match's chat, the side the writer had predicted when they wrote (an opponent id), shown beside the nickname
  `ALTER TABLE messages ADD COLUMN pick INTEGER;`,
  // 14: games of a match in detail (server/live/gameDetails.js). data is NULL while the game wasn't found. No visitor data in here.
  `
  CREATE TABLE game_details (
    match_id    INTEGER NOT NULL,            -- PandaScore match id
    position    INTEGER NOT NULL,            -- which game of the series, from 1
    data        BLOB,                        -- deflated JSON (toDetails in dotaMatch.js, toLolDetails in lolMatch.js)
    complete    INTEGER NOT NULL DEFAULT 0,  -- 1: nothing more to look for
    tries       INTEGER NOT NULL DEFAULT 0,
    checked_at  INTEGER NOT NULL,
    PRIMARY KEY (match_id, position)
  ) WITHOUT ROWID;
  `,
  // 15: streams the admin adds to a match or a whole league (server/live/streams.js)
  `
  CREATE TABLE custom_streams (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    scope       TEXT NOT NULL,      -- match | league
    target_id   INTEGER NOT NULL,   -- match id or league id
    url         TEXT NOT NULL,
    language    TEXT NOT NULL,      -- pt | en | es
    created_at  INTEGER NOT NULL
  );
  `,
];

export function openChatDb(path) {
  if (db) return db;
  const file = resolve(path);
  mkdirSync(dirname(file), { recursive: true });
  db = new DatabaseSync(file);
  // busy_timeout: waits for another writer (a backup, a script) instead of failing at once.
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  migrate(db);
  return db;
}

function migrate(database) {
  const { user_version: current } = database.prepare("PRAGMA user_version").get();
  for (let version = current; version < MIGRATIONS.length; version++) {
    const migration = MIGRATIONS[version];
    database.exec("BEGIN");
    try {
      if (typeof migration === "function") migration(database);
      else database.exec(migration);
      database.exec(`PRAGMA user_version = ${version + 1}`);
      database.exec("COMMIT");
    } catch (error) {
      database.exec("ROLLBACK");
      throw error;
    }
  }
}

const hashToken = (token) => createHash("sha256").update(token).digest("hex");

// Runs a write that sets nickname_key, turning a unique-index clash into NicknameTakenError.
function writeNickname(statement, ...params) {
  try {
    statement.run(...params);
  } catch (error) {
    if (String(error.message).includes("users.nickname_key")) throw new NicknameTakenError();
    throw error;
  }
}

export function createUser(nickname, country) {
  const user = { id: randomUUID(), nickname, country };
  const token = randomBytes(32).toString("base64url");
  writeNickname(
    db.prepare(
      `INSERT INTO users (id, token_hash, nickname, nickname_key, country, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ),
    user.id,
    hashToken(token),
    nickname,
    nicknameKey(nickname),
    country,
    Date.now()
  );
  return { user, token };
}

export function findUserByToken(token) {
  if (typeof token !== "string" || !token) return null;
  const row = db
    .prepare("SELECT id, nickname, country FROM users WHERE token_hash = ?")
    .get(hashToken(token));
  return row ? { id: row.id, nickname: row.nickname, country: row.country } : null;
}

// Only fills a missing flag; a flag that was set is never changed.
export function setMissingCountry(userId, country) {
  db.prepare("UPDATE users SET country = ? WHERE id = ? AND country IS NULL").run(country, userId);
}

// The message a reply quotes, when it exists in the same room.
export function getReplyTarget(id, room) {
  const row = db.prepare("SELECT user_id FROM messages WHERE id = ? AND room = ?").get(id, room);
  return row ? { userId: row.user_id } : null;
}

// client is the sender's { ip, userAgent, browser, os, device } (server/chat/client-info.js).
export function insertMessage({ room, userId, body, mentions, matchPhase, replyToId, pick = null, client = {} }) {
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO messages (room, user_id, body, mentions, match_phase, reply_to_id, pick, created_at,
                             ip, user_agent, browser, os, device)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      room,
      userId,
      body,
      mentions.length ? JSON.stringify(mentions) : null,
      matchPhase,
      replyToId,
      pick,
      Date.now(),
      client.ip ?? null,
      client.userAgent ?? null,
      client.browser ?? null,
      client.os ?? null,
      client.device ?? null
    );
  return getMessage(Number(lastInsertRowid));
}

const MESSAGE_SELECT = `
  SELECT m.id, m.room, m.body, m.mentions, m.match_phase, m.pick, m.created_at,
         u.id AS user_id, u.nickname, u.country,
         r.id AS reply_id, substr(r.body, 1, ${REPLY_PREVIEW_LENGTH + 1}) AS reply_body,
         ru.id AS reply_user_id, ru.nickname AS reply_nickname, ru.country AS reply_country
  FROM messages m
  JOIN users u ON u.id = m.user_id
  LEFT JOIN messages r ON r.id = m.reply_to_id
  LEFT JOIN users ru ON ru.id = r.user_id
`;

function getMessage(id) {
  const row = db.prepare(`${MESSAGE_SELECT} WHERE m.id = ?`).get(id);
  return row && toMessage(row);
}

// Returns up to one page of messages older than beforeId, oldest first.
export function listMessages(room, beforeId = null) {
  const rows = db
    .prepare(
      `${MESSAGE_SELECT}
       WHERE m.room = ? AND (? IS NULL OR m.id < ?)
       ORDER BY m.id DESC
       LIMIT ?`
    )
    .all(room, beforeId, beforeId, HISTORY_PAGE_SIZE + 1);
  const hasMore = rows.length > HISTORY_PAGE_SIZE;
  return {
    messages: rows.slice(0, HISTORY_PAGE_SIZE).reverse().map(toMessage),
    hasMore,
  };
}

function toMessage(row) {
  return {
    id: row.id,
    room: row.room,
    body: row.body,
    mentions: row.mentions ? JSON.parse(row.mentions) : [],
    matchPhase: row.match_phase,
    pick: row.pick,
    createdAt: row.created_at,
    user: { id: row.user_id, nickname: row.nickname, country: row.country },
    replyTo: row.reply_id
      ? {
          id: row.reply_id,
          // A short preview of the original message, cut with an ellipsis.
          body:
            row.reply_body.length > REPLY_PREVIEW_LENGTH
              ? `${row.reply_body.slice(0, REPLY_PREVIEW_LENGTH)}…`
              : row.reply_body,
          user: { id: row.reply_user_id, nickname: row.reply_nickname, country: row.reply_country },
        }
      : null,
  };
}
