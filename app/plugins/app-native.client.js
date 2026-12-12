// Phone app only: Android's back button, and links and notifications that open a match.
export default defineNuxtPlugin(async () => {
  if (!__BRJ_APP__) return; // not isApp: the constant itself keeps the imports below out of the site's build
  const { Capacitor } = await import("@capacitor/core");
  if (!Capacitor.isNativePlatform()) return; // the app running in a desktop browser
  const { App } = await import("@capacitor/app");
  const router = useRouter();

  // Back closes what is on top (the match is in the address, ?match=), then returns to the first tab, then leaves
  // the app. Decided by the router's own history: Android's "canGoBack" ignores pages opened without a tap in
  // the app, such as a match opened by a notification, and Back would leave the app.
  App.addListener("backButton", () => {
    const { path, query } = router.currentRoute.value;
    if (window.history.state?.back) router.back();
    else if (path !== "/" || query.match) router.replace("/");
    else App.exitApp();
  });

  // https://brjogando.com.br/partida/123 (or /en/…, or ?match=123).
  const openMatch = (value) => {
    const id = Number(value);
    if (Number.isSafeInteger(id) && id > 0) router.push({ path: "/", query: { match: String(id) } });
  };
  App.addListener("appUrlOpen", ({ url }) => {
    const { pathname, searchParams } = new URL(url);
    openMatch(pathname.match(/\/partida\/(\d+)/)?.[1] || searchParams.get("match"));
  });

  // A tap on a notification (server/push/message.js says which match). Also when the tap started the app: the
  // plugin keeps it until someone listens.
  const { FirebaseMessaging } = await import("~/mobile/messaging");
  FirebaseMessaging.addListener("notificationActionPerformed", ({ notification }) => openMatch(notification.data?.match));
});
