// What the home page's live matches show of a match: the desktop board (components/home/live/Board.vue)
// and the phone list (components/home/live/List.vue). Viewer counts are not here: they change every
// minute and come from useViewers in the components.
import { translateRound } from "#shared/utils/rounds";
import { stakeOf } from "#shared/utils/stakes";
import { scoreOf } from "~/utils/schedule";
import { gameColor, gameArt } from "~/utils/games";
import { streamPlatform, streamChannel, pickPrimaryStream } from "~/utils/streamInfo";
import { hasBrazilianConnection } from "~/utils/brazil";
import { formatViewers } from "~/composables/useViewers";

export const isSTier = (match) => String(match.tournament?.tier || "").toLowerCase() === "s";

export function liveView(match, { opponentImage, locale }) {
  const sides = [0, 1].map((index) => {
    const entry = match.opponents?.[index];
    return {
      name: entry?.opponent?.name || "?",
      short: entry?.opponent?.acronym || entry?.opponent?.name || "?",
      image: opponentImage(entry),
      score: scoreOf(match, index),
    };
  });
  const lead = sides[0].score === sides[1].score ? -1 : sides[0].score > sides[1].score ? 0 : 1;

  // "Game 2/3": which game of the series is being played, when PandaScore says so.
  const current = (match.games || []).find((game) => game.status === "running");
  const gameOf = current && match.number_of_games > 1 ? { n: current.position, total: match.number_of_games } : null;

  // The stage ("Semifinal") from the match name "Semifinal: A vs B", translated.
  const stage = match.name?.includes(":") ? translateRound(match.name.split(":")[0].trim(), locale) : null;

  // The stream the "watch" button opens: the one the modal highlights.
  const raw = pickPrimaryStream((match.streams_list || []).filter((s) => s.raw_url), locale);
  const stream = raw ? { url: raw.raw_url, channel: raw.name || streamChannel(raw.raw_url), ...streamPlatform(raw.raw_url) } : null;

  return {
    sides,
    lead,
    gameOf,
    stream,
    color: gameColor(match.videogame),
    art: gameArt(match.videogame),
    game: match.videogame?.name || "",
    league: [match.league?.name, match.serie?.full_name || match.serie?.name].filter(Boolean).join(" · "),
    event: [match.league?.name, stage].filter(Boolean).join(" · "),
    sTier: isSTier(match),
    brazilian: hasBrazilianConnection(match),
  };
}

// What a screen reader says for a live match's link:
// "FURIA versus Spirit, 1 – 0, Live, 12,345 watching. Counter-Strike, PGL Major, S-Tier. Open match"
export function liveLabel(match, view, viewers, { t, locale }) {
  const names = (match.opponents || []).map((o) => o?.opponent?.name).filter(Boolean);
  const teams = names.length === 2 ? t("cards.versusLabel", { a: names[0], b: names[1] }) : match.name;
  const watching = viewers != null ? `, ${t("match.viewers", { n: formatViewers(viewers, locale) })}` : "";
  const tier = view.sTier ? t("cards.sTier") : null;
  const stake = stakeOf(match);
  return `${teams}, ${view.sides[0].score} – ${view.sides[1].score}, ${t("cards.live")}${watching}. ${[view.game, view.event, tier, stake && t(`stakes.${stake}`)].filter(Boolean).join(", ")}. ${t("cards.openMatch")}`;
}
