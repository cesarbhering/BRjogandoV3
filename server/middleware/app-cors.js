// Lets the phone app read our API: its pages live on the phone, at these two addresses (iPhone and
// Android), so for the browser inside it every request is to another site. Reading only, and never /api/admin.
const APP_ORIGINS = new Set(["capacitor://localhost", "https://localhost"]);

export default defineEventHandler((event) => {
  if (!event.path.startsWith("/api/") || event.path.startsWith("/api/admin")) return;
  const origin = getRequestHeader(event, "origin");
  appendResponseHeader(event, "vary", "Origin");
  if (!APP_ORIGINS.has(origin)) return;
  setResponseHeaders(event, { "access-control-allow-origin": origin, "access-control-allow-methods": "GET" });
  if (event.method === "OPTIONS") return sendNoContent(event);
});
