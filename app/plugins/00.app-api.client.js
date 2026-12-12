// Phone app only: its pages are files on the phone, so "/api/…" has to become the site's address. Covers
// $fetch, useFetch and plain fetch, so the shared code doesn't know the difference.
// The site allows the app's origins in server/middleware/app-cors.js.
export default defineNuxtPlugin(() => {
  if (!isApp) return;
  const { apiBase } = useRuntimeConfig().public;
  if (!apiBase) return; // development: the dev server forwards /api
  const absolute = (url) => (typeof url === "string" && url.startsWith("/api/") ? apiBase + url : url);

  const original = window.fetch.bind(window);
  window.fetch = (url, options) => original(absolute(url), options);
  globalThis.$fetch = globalThis.$fetch.create({
    onRequest(context) {
      context.request = absolute(context.request);
    },
  });
});
