// How many people watch each stream of the live matches, kept in memory and served by /api/viewers.
// Visitors never cause a request to the platforms; this job does, once a minute while something is live.
//
// Twitch: the Helix API (GET /helix/streams, up to 100 channels per request) with an app token from
// the client credentials flow. TWITCH_API_KEY holds "<client id>:<client secret>" (a Confidential app
// at dev.twitch.tv).
//
// Kick: the official public API (GET /public/v1/channels?slug=…, which carries is_live and
// viewer_count) with an app token from id.kick.com. KICK_API_KEY holds "<client id>:<client secret>"
// (an app in Kick's Settings → Developer; its only scope is "Read channel information", unused here).
// Never Kick's unofficial endpoints: they sit behind Cloudflare's bot protection.
//
// YouTube: the Data API v3 with YOUTUBE_API_KEY (a plain API key). The free quota is 10,000 units a
// day. A link to a video costs 1 unit per 50 videos (videos.list, concurrentViewers). A link to a
// channel needs its live video found first: the channel id (channels.list, 1 unit, kept) and then a
// search (search.list, 100 units). The video found is kept while it stays live; a channel is searched
// again at most every SEARCH_EVERY_MS, and searches stop for the day past SEARCH_BUDGET units.
//
// Each platform works without the other. Only counts of channels that are live are kept; a stream
// that ended drops out at the next update.
import { streamKey } from "#shared/utils/streams";
import { getList } from "./matches";

const EVERY_MS = 60 * 1000;
const TIMEOUT_MS = 10_000;
const TWITCH_BATCH = 100;
const KICK_BATCH = 50;
const YOUTUBE_BATCH = 50;
const SEARCH_EVERY_MS = 30 * 60 * 1000;
const SEARCH_BUDGET = 6000; // of the 10,000 daily units; videos.list needs ~1,500 a day at most
const YOUTUBE_API = "https://www.googleapis.com/youtube/v3";

let counts = {}; // streamKey -> viewers
let updatedAt = 0;
let timer = null;
const tokens = {}; // platform -> { value, expiresAt }

export function getViewers() {
  return { counts, updatedAt };
}

// "<client id>:<client secret>" from an environment variable, or null when it isn't set.
function credentials(variable) {
  const [clientId, clientSecret] = String(process.env[variable] || "").split(":");
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

const PLATFORMS = {
  twitch: { variable: "TWITCH_API_KEY", tokenUrl: "https://id.twitch.tv/oauth2/token" },
  kick: { variable: "KICK_API_KEY", tokenUrl: "https://id.kick.com/oauth/token" },
  youtube: { variable: "YOUTUBE_API_KEY" },
};
const isSet = (platform) => (platform === "youtube" ? !!process.env.YOUTUBE_API_KEY : !!credentials(PLATFORMS[platform].variable));

// App tokens (client credentials flow) last weeks or months; a new one is asked for a day before
// it expires (or half-way, for short ones), or after a 401.
async function getToken(platform, { clientId, clientSecret }, renew = false) {
  const cached = tokens[platform];
  if (!renew && cached && Date.now() < cached.expiresAt) return cached.value;
  const body = new URLSearchParams({ client_id: clientId, client_secret: clientSecret, grant_type: "client_credentials" });
  const res = await fetch(PLATFORMS[platform].tokenUrl, { method: "POST", body, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`${platform} token: HTTP ${res.status}`);
  const { access_token: value, expires_in: seconds } = await res.json();
  const early = Math.min(24 * 60 * 60, seconds / 2);
  tokens[platform] = { value, expiresAt: Date.now() + (seconds - early) * 1000 };
  return value;
}

// GET with the platform's app token, asking for a new token once if it was refused.
async function authorizedGet(platform, creds, url, headers = {}) {
  const ask = async (renew) =>
    fetch(url, {
      headers: { ...headers, Authorization: `Bearer ${await getToken(platform, creds, renew)}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  let res = await ask(false);
  if (res.status === 401) res = await ask(true); // token revoked or expired early
  if (!res.ok) throw new Error(`${platform}: HTTP ${res.status}`);
  return res.json();
}

const batches = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

async function twitchCounts(logins) {
  const creds = credentials(PLATFORMS.twitch.variable);
  if (!creds || !logins.length) return {};
  const result = {};
  for (const batch of batches(logins, TWITCH_BATCH)) {
    const query = batch.map((login) => `user_login=${encodeURIComponent(login)}`).join("&");
    const { data } = await authorizedGet("twitch", creds, `https://api.twitch.tv/helix/streams?first=100&${query}`, { "Client-Id": creds.clientId });
    for (const stream of data || []) result[`twitch:${stream.user_login.toLowerCase()}`] = stream.viewer_count;
  }
  return result;
}

async function kickCounts(slugs) {
  const creds = credentials(PLATFORMS.kick.variable);
  if (!creds || !slugs.length) return {};
  const result = {};
  for (const batch of batches(slugs, KICK_BATCH)) {
    const query = batch.map((slug) => `slug=${encodeURIComponent(slug)}`).join("&");
    const { data } = await authorizedGet("kick", creds, `https://api.kick.com/public/v1/channels?${query}`);
    for (const channel of data || []) {
      if (channel.stream?.is_live) result[`kick:${String(channel.slug).toLowerCase()}`] = channel.stream.viewer_count;
    }
  }
  return result;
}

// ---- YouTube ----------------------------------------------------------------------------

const channelIds = new Map(); // "youtube:@handle" | "youtube:u:name" -> UC… id (or null: not found)
const liveVideos = new Map(); // channel key -> { videoId (or null), searchedAt }
const quota = { day: "", units: 0 }; // units spent today (YouTube's day starts at midnight Pacific)

function spend(units) {
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  if (quota.day !== day) Object.assign(quota, { day, units: 0 });
  quota.units += units;
}
const searchesLeft = () => quota.day !== new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }) || quota.units < SEARCH_BUDGET;

async function youtubeGet(path, params, units) {
  spend(units);
  const query = new URLSearchParams({ ...params, key: process.env.YOUTUBE_API_KEY });
  const res = await fetch(`${YOUTUBE_API}/${path}?${query}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`youtube ${path}: HTTP ${res.status}`);
  return res.json();
}

// The UC… id of a channel link: by handle, then (old /name links) as a handle or a legacy username.
async function channelIdOf(key) {
  if (key.startsWith("youtube:ch:")) return key.slice(11);
  if (channelIds.has(key)) return channelIds.get(key);
  const name = key.startsWith("youtube:@") ? key.slice(8) : key.slice(10);
  const attempts = key.startsWith("youtube:@") ? [{ forHandle: name }] : [{ forHandle: `@${name}` }, { forUsername: name }];
  let id = null;
  for (const attempt of attempts) {
    const { items } = await youtubeGet("channels", { part: "id", ...attempt }, 1);
    if ((id = items?.[0]?.id || null)) break;
  }
  channelIds.set(key, id);
  return id;
}

// The live video of a channel link: the one found before, or a new search (rate-limited, see above).
async function liveVideoOf(key) {
  const known = liveVideos.get(key);
  if (known?.videoId) return known.videoId;
  if (known && Date.now() - known.searchedAt < SEARCH_EVERY_MS) return null;
  if (!searchesLeft()) return null;
  const channelId = await channelIdOf(key);
  let videoId = null;
  if (channelId) {
    const { items } = await youtubeGet("search", { part: "id", channelId, eventType: "live", type: "video", maxResults: "1" }, 100);
    videoId = items?.[0]?.id?.videoId || null;
  }
  liveVideos.set(key, { videoId, searchedAt: Date.now() });
  return videoId;
}

async function youtubeCounts(keys) {
  if (!isSet("youtube") || !keys.length) return {};
  const videoOf = new Map(); // stream key -> video id
  for (const key of keys) {
    if (key.startsWith("youtube:v:")) videoOf.set(key, key.slice(10));
    else {
      const videoId = await liveVideoOf(key).catch((error) => (console.warn(`[viewers] ${key}: ${error.message}`), null));
      if (videoId) videoOf.set(key, videoId);
    }
  }
  const viewersOf = new Map(); // video id -> concurrent viewers (live videos only)
  for (const batch of batches([...new Set(videoOf.values())], YOUTUBE_BATCH)) {
    const { items } = await youtubeGet("videos", { part: "liveStreamingDetails", id: batch.join(",") }, 1);
    for (const video of items || []) {
      const live = video.liveStreamingDetails;
      if (live?.concurrentViewers != null && !live.actualEndTime) viewersOf.set(video.id, Number(live.concurrentViewers));
    }
  }
  const result = {};
  for (const [key, videoId] of videoOf) {
    if (viewersOf.has(videoId)) result[key] = viewersOf.get(videoId);
    else if (!key.startsWith("youtube:v:")) liveVideos.set(key, { videoId: null, searchedAt: Date.now() }); // that live ended
  }
  return result;
}

export async function updateViewers() {
  const keys = new Set();
  for (const match of getList("running")) {
    for (const stream of match.streams_list || []) {
      const key = stream.raw_url && streamKey(stream.raw_url);
      if (key) keys.add(key);
    }
  }
  const names = (platform) => [...keys].filter((key) => key.startsWith(`${platform}:`)).map((key) => key.slice(platform.length + 1));
  // Each platform on its own: one failing keeps its last counts and doesn't hide the other's.
  const youtubeKeys = [...keys].filter((key) => key.startsWith("youtube:"));
  const outcomes = await Promise.allSettled([twitchCounts(names("twitch")), kickCounts(names("kick")), youtubeCounts(youtubeKeys)]);
  const next = {};
  for (const [platform, outcome] of [["twitch", outcomes[0]], ["kick", outcomes[1]], ["youtube", outcomes[2]]]) {
    if (outcome.status === "fulfilled") Object.assign(next, outcome.value);
    else {
      console.warn(`[viewers] ${outcome.reason?.message}`);
      for (const [key, value] of Object.entries(counts)) if (key.startsWith(`${platform}:`)) next[key] = value;
    }
  }
  counts = next;
  updatedAt = Date.now();
}

export function startViewerJob() {
  stopViewerJob();
  const missing = Object.keys(PLATFORMS).filter((platform) => !isSet(platform)).map((platform) => PLATFORMS[platform].variable);
  if (missing.length) console.info(`[viewers] not set: ${missing.join(", ")} (no counts for those platforms)`);
  if (missing.length === Object.keys(PLATFORMS).length) return;
  updateViewers();
  timer = setInterval(updateViewers, EVERY_MS);
  timer.unref?.();
}

export function stopViewerJob() {
  clearInterval(timer);
  timer = null;
}
