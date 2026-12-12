// Decides what to send. Every few seconds it looks at the match lists we already keep (server/live/matches.js,
// so no PandaScore request) and sends, once each: "starts in 10 minutes", "it's live" and the final result.
import { buildMessage } from "./message.js";
import { claimEvent, deleteDevice, recipients } from "./store.js";

const SOON_MS = 10 * 60 * 1000;
// Older than this it's no longer news: after the server was down, or the first time it runs.
const LIVE_MAX_AGE_MS = 15 * 60 * 1000;
const RESULT_MAX_AGE_MS = 30 * 60 * 1000;
const AT_ONCE = 50;

const timeOf = (match) => Date.parse(match.begin_at || match.scheduled_at || "") || 0;
const isDecided = (match) => match.opponents?.length === 2 && match.opponents.every((entry) => entry?.opponent?.id);

/** The events due now: [{ match, event }]. lists: { upcoming, running, ended }. */
export function dueEvents({ upcoming, running, ended }, now) {
  const due = [];
  const add = (matches, event, isDue) => {
    for (const match of matches) if (isDecided(match) && isDue(match)) due.push({ match, event });
  };
  add(upcoming, "soon", (m) => timeOf(m) > now && timeOf(m) - now <= SOON_MS);
  add(running, "live", (m) => now - timeOf(m) <= LIVE_MAX_AGE_MS);
  add(ended, "result", (m) => m.status === "finished" && now - (Date.parse(m.end_at || "") || 0) <= RESULT_MAX_AGE_MS);
  return due;
}

export function createDispatcher({ db, send, lists, log = console, clock = Date.now }) {
  let running = false;

  async function deliver(match, event) {
    const devices = recipients(db, match, event);
    const messages = {}; // one per language
    const counts = {};
    let next = 0;
    const worker = async () => {
      while (next < devices.length) {
        const { address, locale } = devices[next++];
        const outcome = await send(address, (messages[locale] ||= buildMessage(match, event, locale, clock())));
        if (outcome === "gone") deleteDevice(db, address);
        counts[outcome] = (counts[outcome] || 0) + 1;
      }
    };
    await Promise.all(Array.from({ length: Math.min(AT_ONCE, devices.length) }, worker));
    if (devices.length) log.info(`[push] ${event} of match ${match.id}: ${Object.entries(counts).map(([k, n]) => `${n} ${k}`).join(", ")}`);
  }

  /** One look at the lists. A tick that starts while the last one is still sending does nothing. */
  return async function tick() {
    if (running) return;
    running = true;
    try {
      for (const { match, event } of dueEvents(lists(), clock())) {
        // Taken even when nobody is to be told: who follows a team minutes later shouldn't hear "it's live".
        if (claimEvent(db, match.id, event, timeOf(match), clock())) await deliver(match, event);
      }
    } catch (error) {
      log.error("[push] failed", error);
    } finally {
      running = false;
    }
  };
}
