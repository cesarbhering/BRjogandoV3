// Times that render the same on the server and in the browser's first render (hydration), then
// follow the visitor.
//
// The server can't know the visitor's time zone or the exact moment the browser will hydrate. So
// until the page has hydrated, times are shown in Brasília time and "now" is the moment the server
// rendered (sent in the payload); then useHydrated turns true and every time
// re-renders in the visitor's own zone and clock. Brazilian visitors see no change; others see their
// own times a moment after load, without a hydration mismatch.
export const BRT = "America/Sao_Paulo";

export function useClientTime() {
  const ready = useHydrated();
  const renderedAt = useState("client-time-rendered-at", () => Date.now());
  // undefined = the browser's own time zone (Intl's default).
  const timeZone = computed(() => (ready.value ? undefined : BRT));
  // A starting value for clocks; components that tick replace it once mounted.
  const initialNow = () => (ready.value ? Date.now() : renderedAt.value);
  return { ready, timeZone, initialNow };
}

// Calendar day of a date in a time zone, as "YYYY-MM-DD" (en-CA formats that way).
export const dayKeyIn = (date, timeZone) =>
  new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
