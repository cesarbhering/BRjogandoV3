// UFC on the home page and /ufc (/api/ufc: server/ufc/ufc.js). Rendered on the server with the page; while the strip
// shows, asked again every minute after hydration, like surf (in the phone app, always while on screen).
import { UFC_WATCH, splitName, ufcPlace, ufcTitle, ufcWatchUrl, ufcWeight } from "#shared/utils/ufc";

const EMPTY = { strip: null, upcoming: [], recent: [] };
const AGAIN_MS = 60_000;

/** Development only: ?ufc-demo=live on the page is passed on (server/ufc/demo.js). */
export function useUfcDemo() {
  const route = useRoute();
  return () => (import.meta.dev && route.query["ufc-demo"] ? { demo: String(route.query["ufc-demo"]) } : {});
}

export function useUfc() {
  const demo = useUfcDemo();
  const answer = useAsyncData("ufc", () => $fetch("/api/ufc", { query: demo() }).catch(() => (isApp && answer.data.value) || EMPTY), { default: () => EMPTY });
  let timer = null;
  onMounted(() => {
    timer = setInterval(() => (isApp || answer.data.value.strip) && !document.hidden && answer.refresh(), AGAIN_MS);
  });
  onBeforeUnmount(() => clearInterval(timer));
  return answer;
}

/** How an event reads: title, place, day, times (Brasília's until hydrated, then the visitor's), results. */
export function useUfcText() {
  const { t, locale } = useI18n();
  const { timeZone } = useClientTime();

  const format = (iso, options, zone = timeZone.value) => new Date(iso).toLocaleString(locale.value, { timeZone: zone, ...options });
  const time = (iso) => format(iso, { hour: "2-digit", minute: "2-digit", hour12: false });
  // Without a time, the venue's date as written.
  const day = (event, options = { weekday: "short", day: "numeric", month: "short" }) => {
    const at = event.mainAt || event.startsAt;
    const text = at ? format(event.startsAt || at, options) : format(`${event.date}T12:00:00Z`, options, "UTC");
    return text.replace(/\.(?=,|\s|$)/g, "");
  };
  /** [{ key, text, iso }]: "First fights" only when it isn't when the prelims start. */
  const times = (event) => {
    const list = [];
    if (event.startsAt && event.startsAt !== event.prelimsAt && event.startsAt !== event.mainAt) list.push(["start", event.startsAt]);
    if (event.prelimsAt) list.push(["prelims", event.prelimsAt]);
    if (event.mainAt) list.push(["main", event.mainAt]);
    return list.map(([key, iso]) => ({ key, iso, label: t(`ufc.times.${key}`), time: time(iso) }));
  };
  const result = (bout) => {
    if (bout.winner === "draw" || bout.winner === "nc") return t(`ufc.result.${bout.winner}`);
    if (bout.winner == null) return null;
    return t("ufc.result.won", { name: splitName(bout.sides[bout.winner].name).last });
  };
  /** What a bout is: a belt, the main event, or its weight. */
  const label = (event, bout) => (bout.title ? t(`ufc.belt.${bout.title}`) : bout.id === event.mainId ? t("ufc.mainEvent") : ufcWeight(bout.weight, locale.value));
  const names = (event) => event.brazilian.flatMap((bout) => bout.sides.filter((side) => side.country === "BR").map((side) => side.name));
  const title = (event) => ufcTitle(event.title, locale.value);
  const place = (event) => ufcPlace(event, locale.value);
  const weight = (bout) => ufcWeight(bout.weight, locale.value);
  const watch = computed(() => ({ name: UFC_WATCH.name, url: ufcWatchUrl(locale.value) }));

  /** The sentence that answers "when is it and which Brazilians fight": the page's lead and its description. */
  const answer = (event) => {
    const values = { title: title(event), day: day(event, { day: "numeric", month: "long", year: "numeric" }), place: place(event), names: names(event).join(", ") };
    return t(event.state === "over" ? "ufc.answerOver" : "ufc.answer", values);
  };

  return { time, day, times, result, label, names, title, place, weight, watch, answer };
}
