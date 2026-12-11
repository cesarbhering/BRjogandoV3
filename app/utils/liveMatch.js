// What the mobile live-match list (components/home/live/List.vue) shows of a match.
import { scoreOf } from "~/utils/schedule";
import { gameColor } from "~/utils/games";

export function liveView(match, opponentImage) {
  const sides = [0, 1].map((index) => {
    const entry = match.opponents?.[index];
    return {
      name: entry?.opponent?.acronym || entry?.opponent?.name || "?",
      image: opponentImage(entry),
      score: scoreOf(match, index),
    };
  });
  const lead = sides[0].score === sides[1].score ? -1 : sides[0].score > sides[1].score ? 0 : 1;
  return {
    sides,
    lead,
    color: gameColor(match.videogame),
    game: match.videogame?.name || "",
    league: [match.league?.name, match.serie?.full_name || match.serie?.name].filter(Boolean).join(" · "),
  };
}
