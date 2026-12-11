// What the phone layouts of upcoming matches (components/home/upcoming/*) show of a match, and the one
// spoken label each match button gets (screen readers read it instead of the pieces).
import { translateRound } from "#shared/utils/rounds";
import { gameColor, gameImage } from "~/utils/games";
import { findGame } from "#shared/utils/games";
import { rescheduledFrom } from "~/utils/schedule";
import { hasBrazilianConnection } from "~/utils/brazil";

// Artwork for games outside the featured six (the same files the match modal uses).
const EXTRA_ART = {
  rl: "/images/games/rl.webp",
  kog: "/images/games/kog.webp",
  "starcraft-2": "/images/games/starcraft-2.webp",
};

import { dayKeyIn } from "~/composables/useClientTime";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * @param match PandaScore match
 * @param ctx { t, locale, opponentImage, formatDate, timeZone, now }: timeZone and now come from
 *   useClientTime, so the server and the browser's first render agree (Brasília time until hydrated).
 */
export function upcomingView(match, { t, locale, opponentImage, formatDate, timeZone, now }) {
  const dayKey = (date) => dayKeyIn(date, timeZone);
  const when = new Date(match.begin_at || match.scheduled_at);
  const teams = [0, 1].map((index) => {
    const entry = match.opponents?.[index];
    return {
      name: entry?.opponent?.name || t("match.tbd"),
      short: entry?.opponent?.acronym || entry?.opponent?.name || t("match.tbd"),
      image: opponentImage(entry),
    };
  });

  const today = new Date(now);
  // A day later is tomorrow in any zone (time-zone shifts are an hour, not a day).
  const tomorrow = new Date(now + DAY_MS);
  const day =
    dayKey(when) === dayKey(today)
      ? t("road.today")
      : dayKey(when) === dayKey(tomorrow)
        ? t("home.tomorrow")
        : when.toLocaleDateString(locale, { weekday: "short", day: "2-digit", month: "2-digit", timeZone });

  // The round when the name has one, without "match N" ("Lower Bracket Round 1 Match 2: …" -> "Lower
  // Bracket Round 1"): the number adds length, not meaning.
  const stage = match.name?.includes(":")
    ? translateRound(match.name.split(":")[0].replace(/\s+match\s+\d+$/i, "").trim(), locale)
    : null;
  const sTier = String(match.tournament?.tier || "").toLowerCase() === "s";
  const brazilian = hasBrazilianConnection(match);
  const movedFrom = rescheduledFrom(match);
  const game = match.videogame?.name || "";

  const label = [
    t("cards.versusLabel", { a: teams[0].name, b: teams[1].name }) + ".",
    [game, match.league?.name, formatDate(match.begin_at || match.scheduled_at), stage, sTier ? t("cards.sTier") : null, brazilian ? t("cards.national") : null, movedFrom ? t("matchView.rescheduledFrom", { time: formatDate(movedFrom) }) : null]
      .filter(Boolean)
      .join(", ") + ".",
    t("cards.openMatch"),
  ].join(" ");

  return {
    id: match.id,
    match, // the original, for components that need it (the bookmark button)
    teams,
    when,
    dayKey: dayKey(when),
    day,
    time: when.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hour12: false, timeZone }),
    league: match.league?.name || "",
    serie: match.serie?.full_name || match.serie?.name || "",
    game,
    color: gameColor(match.videogame),
    art: findGame(match.videogame?.slug) ? gameImage(match.videogame.slug) : EXTRA_ART[match.videogame?.slug] || null,
    stage,
    sTier,
    brazilian,
    moved: !!movedFrom,
    bestOf: match.number_of_games || null,
    label,
  };
}

// The context every layout passes in.
export function useUpcomingView() {
  const { t, locale } = useI18n();
  const { opponentImage } = useLogos();
  const { formatDate } = useFormatDate();
  const { timeZone, initialNow } = useClientTime();
  return (match) =>
    upcomingView(match, { t, locale: locale.value, opponentImage, formatDate, timeZone: timeZone.value, now: initialNow() });
}
