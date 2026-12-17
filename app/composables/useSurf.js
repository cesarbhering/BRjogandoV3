// Surf on the home page (/api/surf: server/surf/surf.js): the events on now and the next ones. Rendered on the server
// with the page; while an event is on, asked again every minute after hydration, like the viewer counts.
// Web only for now: the phone app doesn't show surf yet (MOBILE.md).
const EMPTY = { live: [], upcoming: [] };
const AGAIN_MS = 60_000;

export function useSurf() {
  const { data, refresh } = useAsyncData("surf", () => $fetch("/api/surf").catch(() => EMPTY), { default: () => EMPTY });
  let timer = null;
  onMounted(() => {
    timer = setInterval(() => data.value.live.length && !document.hidden && refresh(), AGAIN_MS);
  });
  onBeforeUnmount(() => clearInterval(timer));
  return data;
}

/** "8–20 dez" / "Mar 25 – Apr 4": an event's window. Plain days, so the same on the server and in the browser. */
export function useSurfDates() {
  const { locale } = useI18n();
  const at = (day) => new Date(`${day}T12:00:00Z`);
  const format = (day, options) => at(day).toLocaleDateString(locale.value, { timeZone: "UTC", ...options });
  const range = (start, end) => {
    const sameMonth = start.slice(0, 7) === end.slice(0, 7);
    return sameMonth
      ? `${format(start, { day: "numeric" })}–${format(end, { day: "numeric", month: "short" })}`
      : `${format(start, { day: "numeric", month: "short" })} – ${format(end, { day: "numeric", month: "short" })}`;
  };
  const long = (day) => format(day, { day: "numeric", month: "long" });
  return { range, long, at };
}

/** The sentence that answers "how is this event going for the Brazilians": the page's lead and its description. */
export function useSurfAnswer() {
  const { t } = useI18n();
  const { long } = useSurfDates();
  return (e) => {
    const values = { name: e.name, place: e.location || "", start: long(e.start), end: long(e.end), stop: e.stop || "", names: e.brazilians.join(", ") };
    if (e.state === "live" && e.brazilians.length) return t("surf.answerLive", values);
    return t(e.state === "over" ? "surf.answerOver" : "surf.answerUpcoming", values);
  };
}
