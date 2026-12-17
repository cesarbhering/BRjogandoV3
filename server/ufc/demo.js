// Development only: the strip and the modal outside fight week. On the home page add ?ufc-demo=upcoming, live or over,
// and :<key> for a given event (?ufc-demo=live:ufc-336). The results it makes up are marked as such on screen.
import { hasBrazilian } from "#shared/utils/ufc";

export function demoEvent(events, demo) {
  if (!import.meta.dev) return null;
  const [state, key] = String(demo).split(":");
  if (!["upcoming", "live", "over"].includes(state)) return null;
  const event = (key && events.find((e) => e.key === key)) || events.find((e) => e.state !== "over") || events[0];
  if (!event) return null;
  const bouts = event.bouts.map((bout, i) => {
    const fought = state === "over" || (state === "live" && i >= 2);
    return { ...bout, winner: fought ? (i % 3 === 1 ? 1 : 0) : null, method: fought ? "Decision (demo)" : null, round: null, time: null };
  });
  return { ...event, state, bouts, brazilian: bouts.filter(hasBrazilian), demo: true };
}
