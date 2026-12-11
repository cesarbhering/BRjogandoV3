// Who sent something (a chat message, an X post), kept so bad actors can be traced:
// IP address, the raw User-Agent, and the browser, operating system and device type read from it.
// Stored with the record, never sent back to visitors (only the admin API returns it).
import { clientIp } from "./geo";

const MAX_USER_AGENT = 512;

// From a Socket.IO handshake.
export function socketClientInfo(handshake, clientIpHeader) {
  const address = handshake.address || devForwardedFor(handshake.headers);
  return describe(clientIp({ headers: handshake.headers, address }, clientIpHeader), handshake.headers["user-agent"]);
}

// From an h3 request (API routes).
export function requestClientInfo(event, clientIpHeader) {
  const { req } = event.node;
  // In development, Nuxt hands requests to a worker without the socket; its own proxy puts the
  // address in X-Forwarded-For. A production Node server always has the socket address, so the
  // (forgeable) header is never trusted there unless clientIpHeader says so.
  const address = req.socket?.remoteAddress || devForwardedFor(req.headers);
  return describe(clientIp({ headers: req.headers, address }, clientIpHeader), req.headers["user-agent"]);
}

// Development only: the address Nuxt's dev proxy forwards (last X-Forwarded-For entry).
function devForwardedFor(headers) {
  if (!import.meta.dev) return null;
  return String(headers["x-forwarded-for"] || "").split(",").pop().trim() || null;
}

function describe(ip, userAgent) {
  const ua = typeof userAgent === "string" ? userAgent.slice(0, MAX_USER_AGENT) : "";
  return { ip: ip || null, userAgent: ua || null, ...parseUserAgent(ua) };
}

// A rough reading, good enough to tell visitors apart; the raw User-Agent is stored as well.
// Order matters: Edge, Opera and Samsung Internet also say "Chrome", and Chrome also says "Safari".
export function parseUserAgent(ua = "") {
  const pick = (rules) => rules.find(([pattern]) => pattern.test(ua))?.[1] ?? null;

  const browser = pick([
    [/bot|crawler|spider|curl|wget|python|node-fetch|axios|postman/i, "Bot/script"],
    [/Edg(e|A|iOS)?\//, "Edge"],
    [/OPR\/|Opera/, "Opera"],
    [/SamsungBrowser\//, "Samsung Internet"],
    [/FxiOS\/|Firefox\//, "Firefox"],
    [/CriOS\/|Chrome\//, "Chrome"],
    [/Safari\//, "Safari"],
  ]);

  const os = pick([
    [/Windows NT/, "Windows"],
    [/iPad/, "iPadOS"],
    [/iPhone|iPod/, "iOS"],
    [/Android/, "Android"],
    [/CrOS/, "ChromeOS"],
    [/Mac OS X|Macintosh/, "macOS"],
    [/Linux/, "Linux"],
  ]);

  let device = "desktop";
  if (browser === "Bot/script") device = "bot";
  else if (/iPad|Tablet|Android(?!.*Mobile)/.test(ua)) device = "tablet";
  else if (/Mobi|iPhone|iPod|Android/.test(ua)) device = "mobile";
  if (!ua) device = null;

  return { browser, os, device };
}
