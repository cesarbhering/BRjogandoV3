// What a stream link is (platform, icon, channel) and which of a match's streams to highlight.
// Shared by the match modal (useMatchDetails) and the home page's live matches (utils/liveMatch.js).

const STREAM_PLATFORMS = [
  [/twitch\.tv/, "Twitch", "fab fa-twitch"],
  [/youtube\.com|youtu\.be/, "YouTube", "fab fa-youtube"],
  [/kick\.com/, "Kick", "fas fa-play"],
  [/sooplive\.com|afreecatv\.com/, "SOOP", "fas fa-play"],
  [/bilibili\.com/, "Bilibili", "fas fa-play"],
  [/huya\.com/, "Huya", "fas fa-play"],
  [/facebook\.com/, "Facebook", "fab fa-facebook"],
  [/tiktok\.com/, "TikTok", "fab fa-tiktok"],
];

/** { platform, icon } of a stream URL: "Twitch" and its icon, or "Stream" for an unknown host. */
export function streamPlatform(url) {
  const [, platform, icon] = STREAM_PLATFORMS.find(([pattern]) => pattern.test(url)) || [null, "Stream", "fas fa-play"];
  return { platform, icon };
}

// The channel in a stream URL: twitch.tv/esl_csgo -> "esl_csgo", youtube.com/@MLBBeSports/live ->
// "@MLBBeSports", sooplive.com/station/zodiactv -> "zodiactv". A video link (youtube.com/watch?v=…,
// youtu.be/…) names no channel: null, and the modal shows the stream's language instead.
export function streamChannel(url) {
  try {
    const { hostname, pathname } = new URL(url);
    const parts = pathname.split("/").filter(Boolean);
    if (/youtu\.be$/.test(hostname) || ["watch", "live", "embed", "shorts"].includes(parts[0])) return null;
    const index = ["station", "channel", "c", "user"].includes(parts[0]) ? 1 : 0;
    const channel = parts[index] ? decodeURIComponent(parts[index]) : null;
    return /^UC[\w-]{22}$/.test(channel || "") ? null : channel; // YouTube's code for a channel, not a name
  } catch {
    return null;
  }
}

/**
 * The stream to highlight: for a Portuguese visitor, a Portuguese stream when there is one;
 * otherwise the official one (PandaScore's "main" breaks ties), else the first.
 * Works on PandaScore's streams_list entries and on the modal's shaped streams (both have
 * official, main and language).
 */
export function pickPrimaryStream(streams, locale) {
  const best = (candidates) =>
    candidates.find((s) => s.official && s.main) || candidates.find((s) => s.official) || candidates.find((s) => s.main) || candidates[0] || null;
  if (String(locale).startsWith("pt")) {
    const portuguese = best(streams.filter((s) => String(s.language || "").toLowerCase().startsWith("pt")));
    if (portuguese) return portuguese;
  }
  return best(streams);
}
