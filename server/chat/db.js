// SQLite storage for the chat, using Node's built-in driver (no native build step).
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { nicknameKey } from "./validate";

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
];

export function openChatDb(path) {
  if (db) return db;
  const file = resolve(path);
  mkdirSync(dirname(file), { recursive: true });
  db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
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

export function insertMessage({ room, userId, body, mentions, matchPhase, replyToId }) {
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO messages (room, user_id, body, mentions, match_phase, reply_to_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      room,
      userId,
      body,
      mentions.length ? JSON.stringify(mentions) : null,
      matchPhase,
      replyToId,
      Date.now()
    );
  return getMessage(Number(lastInsertRowid));
}

const MESSAGE_SELECT = `
  SELECT m.id, m.room, m.body, m.mentions, m.match_phase, m.created_at,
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
