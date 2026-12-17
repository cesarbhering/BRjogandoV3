// Streams the admin adds in /admin to one match or to every match of a league: many Brazilian ones aren't official, so
// PandaScore doesn't have them. They join the match's own list when it's served, so they show wherever a stream does (the
// modal, the "watch" buttons, the match page) and their viewers are counted too. Table custom_streams (server/chat/db.js).
import { streamKey } from "#shared/utils/streams";
import { openChatDb } from "../chat/db";

export const STREAM_LANGUAGES = ["pt", "en", "es"];

const db = () => openChatDb(useRuntimeConfig().chatDbPath);
let byTarget = null; // "match:<id>" | "league:<id>" -> [stream]; read once, and again after a change
let version = 0;

const toStream = (row) => ({ id: row.id, scope: row.scope, targetId: row.target_id, url: row.url, language: row.language });

function load() {
  if (byTarget) return byTarget;
  byTarget = new Map();
  for (const row of db().prepare("SELECT * FROM custom_streams ORDER BY id").all()) {
    const key = `${row.scope}:${row.target_id}`;
    byTarget.set(key, [...(byTarget.get(key) || []), toStream(row)]);
  }
  return byTarget;
}

function changed() {
  byTarget = null;
  version++;
}

/** Grows with every change; added to the match lists' versions, so open pages get the new stream. */
export const streamsVersion = () => version;

/** The admin's streams of these matches and leagues. */
export const customStreams = (matchIds, leagueIds) => [...matchIds.map((id) => `match:${id}`), ...leagueIds.map((id) => `league:${id}`)].flatMap((key) => load().get(key) || []);

export function addStream({ scope, targetId, url, language }) {
  const { lastInsertRowid } = db().prepare("INSERT INTO custom_streams (scope, target_id, url, language, created_at) VALUES (?, ?, ?, ?, ?)").run(scope, targetId, url, language, Date.now());
  changed();
  return { id: Number(lastInsertRowid), scope, targetId, url, language };
}

export function deleteStream(id) {
  const done = db().prepare("DELETE FROM custom_streams WHERE id = ?").run(id).changes > 0;
  if (done) changed();
  return done;
}

const sameStream = (a, b) => a === b || (!!streamKey(a) && streamKey(a) === streamKey(b));

/** The match with the admin's streams after its own; one it already has isn't repeated. */
export function withStreams(match) {
  const added = customStreams([match.id], match.league?.id ? [match.league.id] : []);
  if (!added.length) return match;
  const streams = [...(match.streams_list || [])];
  for (const { url, language } of added)
    if (!streams.some((stream) => stream.raw_url && sameStream(stream.raw_url, url))) streams.push({ raw_url: url, embed_url: null, language, official: false, main: false });
  return { ...match, streams_list: streams };
}
