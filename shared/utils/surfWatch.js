// Where the WSL's Championship Tour is streamed, as checked on 2026-12-16 (articles, and each 2026 broadcast's country
// limits in YouTube's API). Links only: nothing is embedded or fetched. Check again when a season starts.
//
//   - ge tv (Globo, YouTube): free, Portuguese, plays only in Brazil, and has only some events;
//   - WSL's YouTube: free, with a Portuguese broadcast at most events, but some of 2026's last days (quarterfinals,
//     finals) were blocked in Brazil, where Globo has the rights: Fiji, Trestles, Portugal, among others;
//   - sportv 3, also on Globoplay: paid, Brazil;
//   - the event's page on worldsurfleague.com.
//
// Channels link to their streams tab: "/live" opens whatever is on, which can be football or a re-run.
const GE_TV = "https://www.youtube.com/@getv/streams";
const WSL_YOUTUBE = "https://www.youtube.com/@wsl/streams";
const GLOBOPLAY = "https://globoplay.globo.com/";

// The events ge tv is known to stream. Add one once it shows on ge tv's streams tab: until then its link says
// "some events" and isn't the "watch" button.
const ON_GE_TV = new Set(["lexus-pipe-masters-2026"]);

/**
 * An event's ways to watch, the visitor's best first: [{ id, name, url, note, primary }]; [] once it's over.
 * note: a key under surf.watch.notes. primary: the one for a "watch" button; for Portuguese visitors there's none
 * unless ge tv has the event, because WSL's own stream may not play in Brazil.
 */
export function surfWatch(event, locale) {
  if (!event || event.state === "over") return [];
  const pt = String(locale).startsWith("pt");
  const onGeTv = ON_GE_TV.has(event.key);
  const geTv = { id: "getv", name: "ge tv (YouTube)", url: GE_TV, note: onGeTv ? "getv" : "getvSome", primary: pt && onGeTv };
  const wsl = { id: "wsl", name: "World Surf League (YouTube)", url: WSL_YOUTUBE, note: "wsl", primary: !pt };
  const globo = { id: "globo", name: "sportv 3 / Globoplay", url: GLOBOPLAY, note: "globo", primary: false };
  const site = event.source ? [{ id: "site", name: "worldsurfleague.com", url: event.source, note: "site", primary: false }] : [];
  return pt ? [geTv, wsl, globo, ...site] : [wsl, ...site, geTv, globo];
}
