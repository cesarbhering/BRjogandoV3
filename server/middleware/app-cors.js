// Lets the phone app use our API: its pages live on the phone, at these two addresses (iPhone and
// Android), so for the browser inside it every request is to another site. Reading, and registering its
// device for notifications (/api/push/); never /api/admin.
const APP_ORIGINS = new Set(["capacitor://localhost", "https://localhost"]);

export default defineEventHandler((event) => {
  if (!event.path.startsWith("/api/") || event.path.startsWith("/api/admin")) return;
  const origin = getRequestHeader(event, "origin");
  appendResponseHeader(event, "vary", "Origin");
  if (!APP_ORIGINS.has(origin)) return;
  setResponseHeader(event, "access-control-allow-origin", origin);
  if (event.method !== "OPTIONS") return;
  const isPush = event.path.startsWith("/api/push/");
  setResponseHeaders(event, {
    "access-control-allow-methods": isPush ? "PUT, DELETE" : "GET",
    ...(isPush ? { "access-control-allow-headers": "content-type" } : {}),
    "access-control-max-age": "86400",
  });
  return sendNoContent(event);
});
