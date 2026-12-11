// Draws the share image of a match (1200×630 PNG, the Open Graph size) for WhatsApp, X, Discord and
// the like: both teams with their logos, the score or "VS", a live tag, the league and the date.
//
// satori turns a tree of flex boxes into SVG and resvg turns the SVG into PNG; no browser involved.
// Fonts and the BRjogando logo are files on our server (server/assets/), and team logos and flags
// are fetched by the server and embedded, so the image never makes the viewer's app call anyone else.
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import { translateRound } from "../../shared/utils/rounds";

const WIDTH = 1200;
const HEIGHT = 630;
const NAVY = "#040c2d";
const FOOTER_CHARS = 62; // what fits beside the logo at 26 px
const RED = "#e5172f";
const YELLOW = "#ffdf00"; // --brj-flag-yellow

// The image is the same for every viewer, so its words exist in both languages and the page asks
// for its own (?lang=pt-BR from a Portuguese page, see usePageSeo); without it, English.
const WORDS = {
  en: { live: "LIVE", final: "FINAL", vs: "VS", bestOf: (n) => `Best of ${n}`, bo: (n) => `Bo${n}`, tbd: "TBD", brt: "BRT", forfeit: "FORFEIT" },
  pt: { live: "AO VIVO", final: "FIM", vs: "VS", bestOf: (n) => `Melhor de ${n}`, bo: (n) => `Md${n}`, tbd: "A definir", brt: "Brasília", forfeit: "W.O." },
};

// ---- Assets -------------------------------------------------------------------------------------

let fonts = null;
let logo = null;
async function loadAssets() {
  if (fonts) return;
  const storage = useStorage("assets:server");
  const read = async (key) => Buffer.from(await storage.getItemRaw(key));
  fonts = [
    { name: "Saira", data: await read("fonts/saira-condensed-latin-800-normal.woff"), weight: 800, style: "normal" },
    { name: "Saira", data: await read("fonts/saira-condensed-latin-700-normal.woff"), weight: 700, style: "normal" },
    { name: "Poppins", data: await read("fonts/Poppins-Regular.ttf"), weight: 400, style: "normal" },
    { name: "Poppins", data: await read("fonts/Poppins-Bold.ttf"), weight: 700, style: "normal" },
  ];
  logo = `data:image/png;base64,${(await read("og/logo.png")).toString("base64")}`;
}

// Team logos and flags as data URIs, kept for a day. resvg reads PNG, JPEG and SVG only; anything
// else (WebP logos) falls back to the team's initials.
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/svg+xml"];
const images = new Map(); // url -> { at, uri }
async function embed(url) {
  if (!url) return null;
  const hit = images.get(url);
  if (hit && Date.now() - hit.at < 24 * 60 * 60 * 1000) return hit.uri;
  let uri = null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    const type = (response.headers.get("content-type") || "").split(";")[0].trim();
    if (response.ok && IMAGE_TYPES.includes(type)) {
      uri = `data:${type};base64,${Buffer.from(await response.arrayBuffer()).toString("base64")}`;
    }
  } catch {}
  images.set(url, { at: Date.now(), uri });
  if (images.size > 1000) images.delete(images.keys().next().value);
  return uri;
}

const flagPng = (code) => (code && /^[a-z]{2}$/i.test(code) ? `https://flagcdn.com/w160/${code.toLowerCase()}.png` : null);

// ---- Layout -------------------------------------------------------------------------------------

// satori's element format, without JSX: h("div", { style }, ...children).
const h = (type, props, ...children) => ({ type, props: { ...props, children: children.flat().filter((c) => c != null && c !== false) } });
const row = (style, ...children) => h("div", { style: { display: "flex", ...style } }, ...children);

// The tile is as big as the layout allows, and the logo fills most of it (thin white margin only).
const CREST = 300;
const LOGO = 284; // nearly the whole tile: many logos carry their own transparent margin

function crest(team, picture, flag) {
  return row(
    { position: "relative", width: CREST, height: CREST, borderRadius: 40, background: "#ffffff", alignItems: "center", justifyContent: "center", boxShadow: "0 20px 50px rgba(0,0,0,0.35)" },
    picture
      ? h("img", { src: picture, width: team.isPlayer ? CREST : LOGO, height: team.isPlayer ? CREST : LOGO, style: { objectFit: team.isPlayer ? "cover" : "contain", borderRadius: team.isPlayer ? 40 : 0 } })
      : row({ fontFamily: "Saira", fontWeight: 800, fontSize: 90, color: NAVY }, team.acronym.slice(0, 3)),
    flag ? h("img", { src: flag, width: 72, height: 54, style: { position: "absolute", right: -14, bottom: -10, borderRadius: 8, border: "4px solid #ffffff", objectFit: "cover" } }) : null
  );
}

function side(team, picture, flag) {
  return row(
    { flexDirection: "column", alignItems: "center", width: 400, gap: 12 },
    crest(team, picture, flag),
    row(
      { flexDirection: "column", alignItems: "center", maxWidth: 400 },
      row({ fontFamily: "Saira", fontWeight: 800, fontSize: 58, lineHeight: 1, color: "#ffffff", letterSpacing: 1 }, team.acronym.slice(0, 12)),
      row({ fontFamily: "Poppins", fontSize: 22, color: "rgba(255,255,255,0.7)", marginTop: 2 }, team.name.slice(0, 30))
    )
  );
}

function teamOf(entry, words) {
  const opponent = entry?.opponent;
  if (!opponent) return { id: null, name: words.tbd, acronym: words.tbd, image: null, country: null, isPlayer: false, brazilian: false };
  const isPlayer = entry.type === "Player";
  return {
    id: opponent.id,
    name: opponent.name,
    acronym: opponent.acronym || opponent.name,
    // Players: the photo (the flag goes on the corner), as in the match modal.
    image: opponent.image_url,
    country: isPlayer ? opponent.nationality : opponent.location,
    isPlayer,
  };
}

function when(match, lang, words, short = false) {
  const date = match.begin_at || match.scheduled_at;
  if (!date) return null;
  const text = new Intl.DateTimeFormat(lang === "pt" ? "pt-BR" : "en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: short ? undefined : "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(date));
  return `${text} ${words.brt}`;
}

/** PNG buffer of the share image of a PandaScore match. */
export async function renderMatchImage(match, lang = "en") {
  await loadAssets();
  const words = WORDS[lang] || WORDS.en;
  const teams = [0, 1].map((i) => teamOf(match.opponents?.[i], words));
  const [pictures, flags] = await Promise.all([
    Promise.all(teams.map((team) => embed(team.image || flagPng(team.country)))),
    Promise.all(teams.map((team) => (team.image ? embed(flagPng(team.country)) : null))),
  ]);

  const score = (team) => match.results?.find((r) => (r.team_id ?? r.player_id) === team.id)?.score ?? 0;
  const live = match.status === "running";
  const finished = match.status === "finished";
  const center = live || finished
    ? row(
        { flexDirection: "column", alignItems: "center", gap: 14 },
        row(
          { padding: "6px 22px", borderRadius: 999, background: live ? RED : "rgba(255,255,255,0.14)", color: "#ffffff", fontFamily: "Poppins", fontWeight: 700, fontSize: 24, letterSpacing: 3 },
          match.forfeit ? words.forfeit : live ? words.live : words.final
        ),
        row({ fontFamily: "Saira", fontWeight: 800, fontSize: 150, lineHeight: 1, color: "#ffffff", gap: 30, alignItems: "center" }, String(score(teams[0])), row({ width: 30, height: 8, background: "rgba(255,255,255,0.5)", borderRadius: 4 }), String(score(teams[1])))
      )
    : row({ fontFamily: "Saira", fontWeight: 800, fontSize: 120, color: "rgba(255,255,255,0.35)", letterSpacing: 4 }, words.vs);

  const event = [match.league?.name, match.serie?.full_name || match.serie?.name].filter(Boolean).join(" · ");
  // The round when the match name has one ("Quarterfinal 1: FURIA vs TS"), else the stage ("Playoffs").
  // The footer is one line: when it's too long, best-of and the date shorten, then the round goes.
  // "Lower Bracket Round 3 Match 1" -> "Lower Bracket Round 3": the match number adds length, not meaning.
  const roundName = match.name?.includes(":") ? match.name.split(":")[0].replace(/\s+match\s+\d+$/i, "").trim() : match.tournament?.name;
  const round = translateRound(roundName, lang);
  const games = match.number_of_games;
  const candidates = [
    [round, games && words.bestOf(games), when(match, lang, words)],
    [round, games && words.bo(games), when(match, lang, words, true)],
    [games && words.bestOf(games), when(match, lang, words)],
  ].map((parts) => parts.filter(Boolean).join("  ·  "));
  const details = candidates.find((text) => text.length <= FOOTER_CHARS) || candidates.at(-1);

  const tree = row(
    { width: WIDTH, height: HEIGHT, flexDirection: "column", background: `linear-gradient(135deg, ${NAVY} 0%, #0b1f6b 60%, #12308f 100%)`, fontFamily: "Poppins" },
    // League and series
    row(
      { padding: "24px 60px 0", justifyContent: "space-between", alignItems: "center" },
      row({ fontFamily: "Saira", fontWeight: 700, fontSize: 30, letterSpacing: 3, color: "rgba(255,255,255,0.8)", textTransform: "uppercase", maxWidth: 700 }, event.slice(0, 60)),
      // The game: a solid yellow tag in heavy type, readable in a small preview (a thin outlined pill wasn't).
      match.videogame?.name
        ? row({ padding: "4px 22px", borderRadius: 999, background: YELLOW, color: NAVY, fontFamily: "Saira", fontWeight: 800, fontSize: 36, letterSpacing: 1.5, textTransform: "uppercase", lineHeight: 1.1 }, match.videogame.name)
        : null
    ),
    // Scoreboard
    row({ flex: 1, alignItems: "center", justifyContent: "center", gap: 20 }, side(teams[0], pictures[0], flags[0]), row({ width: 300, justifyContent: "center" }, center), side(teams[1], pictures[1], flags[1])),
    // Footer: logo, stage, date
    row(
      { height: 100, background: "#ffffff", alignItems: "center", justifyContent: "space-between", paddingRight: 60 },
      h("img", { src: logo, width: 200, height: 100, style: { objectFit: "contain", marginLeft: 20 } }),
      row({ fontSize: 26, color: NAVY, fontWeight: 700 }, details)
    )
  );

  const svg = await satori(tree, { width: WIDTH, height: HEIGHT, fonts });
  return new Resvg(svg, { fitTo: { mode: "width", value: WIDTH } }).render().asPng();
}
