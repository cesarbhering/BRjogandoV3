// The match lists for the home page, the chat window and the admin panel:
// GET /api/matches?occurrence=running|upcoming|past[&v=<version>]
//
// Answered from memory (server/live/matches.js), never from PandaScore. Each list has a version
// that changes whenever the list does; a client that sends the version it has gets
// { unchanged: true } instead of the whole list, so polling every 30 s costs almost nothing.
import { getList, getVersion } from "../../live/matches";

const OCCURRENCES = ["running", "upcoming", "past"];

export default defineEventHandler((event) => {
  const { occurrence, v } = getQuery(event);
  if (!OCCURRENCES.includes(occurrence)) throw createError({ statusCode: 400, statusMessage: "Unknown occurrence" });
  const version = getVersion(occurrence);
  setHeader(event, "cache-control", "no-store");
  if (Number(v) === version) return { version, unchanged: true };
  return { version, data: getList(occurrence) };
});
