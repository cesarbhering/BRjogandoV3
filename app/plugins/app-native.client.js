// Phone app only: Android's back button and links to matches that open the app.
export default defineNuxtPlugin(async () => {
  if (!__BRJ_APP__) return; // not isApp: the constant itself keeps the imports below out of the site's build
  const { Capacitor } = await import("@capacitor/core");
  if (!Capacitor.isNativePlatform()) return; // the app running in a desktop browser
  const { App } = await import("@capacitor/app");
  const router = useRouter();

  // Back closes the match modal (it's in the address, ?match=) or returns to the previous tab; with
  // nothing to go back to, it leaves the app.
  App.addListener("backButton", ({ canGoBack }) => (canGoBack ? router.back() : App.exitApp()));

  // https://brjogando.com.br/partida/123 (or /en/…, or ?match=123).
  App.addListener("appUrlOpen", ({ url }) => {
    const { pathname, searchParams } = new URL(url);
    const id = Number(pathname.match(/\/partida\/(\d+)/)?.[1] || searchParams.get("match"));
    if (Number.isSafeInteger(id) && id > 0) router.push({ path: "/", query: { match: String(id) } });
  });
});
