// The text of /llms.txt (server/routes/llms.txt.js): a Markdown map of the site for AI assistants, with the Brazilian
// matches of now and the next 72 hours. No imports from Nitro, so tests/llms.test.mjs runs it alone.
//
// What it must keep:
//   - PandaScore's terms let us show its data on our own site, credited ("Source: PandaScore"), and forbid handing
//     it on as raw data or giving access to it through an API. So: a few facts per match, each linking to its page
//     here, and never our /api addresses. This is also why there's no JSON endpoint for agents.
//   - start.gg's terms are reported to restrict redistributing its data: no fighting-game matches here, to be safe,
//     only their games' pages.
//   - Names come from other people and AI assistants read this file, where text can pass for an instruction: each is flattened
//     to short plain text, so none can add a line, a link or a heading.
import { FEATURED_GAMES } from "../../shared/utils/games.js";
import { isFightingId } from "../../shared/utils/fighting.js";

const SOON_MS = 72 * 60 * 60 * 1000;
const MAX = 40; // of each list

/** Someone else's text as short plain text: one line, no Markdown. */
export const plain = (text) =>
  String(text ?? "")
    .replace(/[\p{Cc}\u2028\u2029\[\]()<>`*#|\\]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80)
    .trim();

const timeOf = (match) => Date.parse(match.begin_at || match.scheduled_at || "") || 0;
const listed = (match) => match.brazilian && !isFightingId(match.id) && match.opponents?.length === 2;
const brasilia = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const when = (at) => `${brasilia.format(at).replace(",", "")} (Brasília)`;

function line(match, origin, detail) {
  const names = match.opponents.map((o) => plain(o.opponent?.name) || "TBD").join(" vs ");
  const about = [plain(match.videogame?.name), plain(match.league?.name), detail].filter(Boolean).join(", ");
  return `- [${names}](${origin}/partida/${match.id}): ${about}`;
}

/** { origin, running, upcoming: matches as the live lists serve them, surf, ufc: listed events not over, now } -> text */
export function llmsText({ origin, running = [], upcoming = [], surf = [], ufc = [], now = Date.now() }) {
  const live = running.filter(listed).slice(0, MAX);
  const next = upcoming.filter((match) => listed(match) && timeOf(match) && timeOf(match) <= now + SOON_MS).slice(0, MAX);
  const page = (name, path, about) => `- [${name}](${origin}${path}): ${about}`;

  return [
    "# BRjogando",
    "",
    "> BRjogando (brjogando.com.br) acompanha times e jogadores brasileiros nos esports: partidas ao vivo, agenda, resultados e onde assistir. It follows Brazilian teams and players in esports: live matches, schedules, results and where to watch, free and without an account.",
    "",
    `Pages are in Portuguese at their address and in English under /en (for example ${origin}/en/jogos). Times below are Brasília time (UTC-3). This file was written at ${when(now)} and changes as matches do: for a current score, open the match's page. A match counts as Brazilian when a side has a Brazilian player or is based in Brazil.`,
    "",
    "Please link to the page you took an answer from. Match data Source: PandaScore.",
    "",
    "## Main pages",
    "",
    page("Início", "/", "matches live now, the next 72 hours and recent results"),
    page("Times", "/times", "Brazilian teams by game, each with its next matches, squad and results"),
    page("Jogos", "/jogos", "every game covered"),
    page("Perguntas frequentes", "/institutional/questions", "where to watch, when a team plays, how the site works"),
    page("Palpites", "/palpites", "free predictions of who wins, with no money or prizes"),
    "",
    "## Games",
    "",
    ...FEATURED_GAMES.map((game) => page(game.name, `/jogos/${game.page}`, "live, upcoming and recent matches")),
    "",
    "## Brazilians live now",
    "",
    ...(live.length ? live.map((match) => line(match, origin, "live")) : ["No Brazilian match is live at the moment."]),
    "",
    "## Brazilians in the next 72 hours",
    "",
    ...(next.length ? next.map((match) => line(match, origin, when(timeOf(match)))) : ["No Brazilian match is scheduled in the next 72 hours."]),
    "",
    ...(surf.length
      ? [
          "## Surf (WSL Championship Tour)",
          "",
          ...surf.map((event) => page(plain(event.name), `/surfe/${event.key}`, `${event.start} to ${event.end}, the Brazilians and where to watch`)),
          "",
        ]
      : []),
    ...(ufc.length
      ? [
          "## UFC (events with Brazilians)",
          "",
          page("UFC", "/ufc", "every coming event with a Brazilian on the card"),
          ...ufc.map((event) => page(plain(event.title), `/ufc/${event.key}`, `${event.date}, the Brazilians, the card and where to watch`)),
          "",
          "UFC cards are adapted from Wikipedia (CC BY-SA 4.0); each event's page links to the article.",
          "",
        ]
      : []),
    "## Optional",
    "",
    page("Sitemap", "/sitemap.xml", "every page worth indexing, in both languages"),
    page("Termos de uso", "/institutional/terms", "copying the data in bulk needs permission"),
    page("Política de privacidade", "/institutional/privacy", "what the site collects"),
    "",
  ].join("\n");
}
