// A stream's key for viewer counts ("twitch:esl_csgo", "kick:gaules", "youtube:v:<video id>",
// "youtube:@MLBBeSports"), from its URL; null for platforms and links we don't count. Shared by the server (server/live/viewers.js, which asks the platforms) and the app
// (useViewers, which matches counts to the modal's stream chips).
export function streamKey(url) {
  try {
    const { hostname, pathname, searchParams } = new URL(url);
    const first = pathname.split("/").filter(Boolean)[0];
    // twitch.tv/<login>; logins are 4-25 letters, digits and underscores, case-insensitive.
    if (/(^|\.)twitch\.tv$/.test(hostname) && /^[a-zA-Z0-9_]{3,25}$/.test(first || "")) return `twitch:${first.toLowerCase()}`;
    // kick.com/<slug>; slugs are letters, digits, underscores and hyphens.
    if (/(^|\.)kick\.com$/.test(hostname) && /^[a-zA-Z0-9_-]{2,40}$/.test(first || "")) return `kick:${first.toLowerCase()}`;
    if (/(^|\.)(youtube\.com|youtu\.be)$/.test(hostname)) return youtubeKey(hostname, pathname, searchParams);
    return null;
  } catch {
    return null;
  }
}

// YouTube: a video ("youtube:v:<id>": watch?v=, youtu.be/, /live/<id>) or a channel whose live video
// the server looks up ("youtube:@handle", "youtube:ch:<UC… id>", "youtube:u:<legacy name>").
const VIDEO_ID = /^[a-zA-Z0-9_-]{11}$/;
function youtubeKey(hostname, pathname, searchParams) {
  const parts = pathname.split("/").filter(Boolean);
  if (/youtu\.be$/.test(hostname)) return VIDEO_ID.test(parts[0] || "") ? `youtube:v:${parts[0]}` : null;
  if (parts[0] === "watch") return VIDEO_ID.test(searchParams.get("v") || "") ? `youtube:v:${searchParams.get("v")}` : null;
  if (parts[0] === "live" && VIDEO_ID.test(parts[1] || "")) return `youtube:v:${parts[1]}`;
  if (!parts[0] || ["embed", "shorts", "playlist", "results"].includes(parts[0])) return null;
  if (parts[0].startsWith("@")) return `youtube:${decodeURIComponent(parts[0]).toLowerCase()}`;
  if (parts[0] === "channel" && /^UC[a-zA-Z0-9_-]{22}$/.test(parts[1] || "")) return `youtube:ch:${parts[1]}`;
  const name = ["c", "user"].includes(parts[0]) ? parts[1] : parts[0];
  return name && /^[a-zA-Z0-9_.-]{2,60}$/.test(name) ? `youtube:u:${name.toLowerCase()}` : null;
}
