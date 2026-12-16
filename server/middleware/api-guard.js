// /api only for our pages and the phone app (the rules, and their limits: server/security/apiAccess.js).
// Named to run before app-cors.js, which answers the app's preflights.
import { isApiPath, mayCallApi } from "../security/apiAccess";

export default defineEventHandler((event) => {
  if (!isApiPath(event.path)) return;
  const { req } = event.node;
  const { siteUrl } = useRuntimeConfig(event).public;
  const allowed = mayCallApi({
    method: event.method,
    url: event.path,
    headers: req.headers,
    remoteAddress: req.socket?.remoteAddress,
    // $fetch on the server doesn't go through the network: its socket is Nitro's stand-in, which no request from
    // outside can have (headers can be forged, the socket can't).
    internal: !!req.socket?.__unenv__,
    siteHost: siteUrl && URL.canParse(siteUrl) ? new URL(siteUrl).host : null,
  });
  if (allowed) return;
  setResponseStatus(event, 403);
  setResponseHeader(event, "cache-control", "no-store");
  return { error: "Forbidden" };
});
