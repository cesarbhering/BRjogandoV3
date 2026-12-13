// Tells a returning visitor how their predictions went: "You got 2 of 3 right", once per result. Only asks our
// server when this browser has made a prediction. Not in the phone app, which has no predictions yet.
export default defineNuxtPlugin((nuxtApp) => {
  if (isApp) return;
  const { hasKey, loadAll } = usePredictions();
  const { show } = useToast();
  const localePath = useLocalePath();
  const router = useRouter();

  onNuxtReady(async () => {
    if (!hasKey()) return;
    try {
      const { mine } = await loadAll();
      const settled = mine.filter((item) => item.outcome === "hit" || item.outcome === "miss");
      const seen = new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || "[]"));
      const fresh = settled.filter((item) => !seen.has(item.match.id));
      if (!fresh.length) return;
      localStorage.setItem(SEEN_KEY, JSON.stringify(settled.map((item) => item.match.id)));
      const path = localePath("/palpites");
      if (router.currentRoute.value.path === path) return; // they're looking at it
      const { t } = nuxtApp.$i18n;
      const hits = fresh.filter((item) => item.outcome === "hit").length;
      show(t("predictions.news", { hits, n: fresh.length }, fresh.length), {
        icon: hits ? "mdi-check-decagram" : "mdi-crystal-ball",
        action: { label: t("predictions.see"), run: () => router.push(path) },
      });
    } catch {
      // Told at the next visit.
    }
  });
});
