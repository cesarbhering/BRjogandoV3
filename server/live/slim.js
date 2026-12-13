// A match with only what the lists of the game and team pages show (cards, agenda, results, viewer counts).
// The page's HTML carries this payload, so the rest (games, detailed fields) is left out: the modal loads
// the full match when one is opened (/api/matches/<id>).
const pick = (object, keys) => (object ? Object.fromEntries(keys.filter((k) => object[k] !== undefined).map((k) => [k, object[k]])) : object);
export const slim = (m) => ({
  ...pick(m, ["id", "name", "status", "begin_at", "scheduled_at", "original_scheduled_at", "rescheduled", "end_at", "modified_at",
    "number_of_games", "match_type", "forfeit", "draw", "winner_id", "results", "brazilian"]),
  videogame: pick(m.videogame, ["id", "name", "slug"]),
  league: pick(m.league, ["id", "name", "image_url"]),
  serie: pick(m.serie, ["id", "name", "full_name"]),
  tournament: pick(m.tournament, ["id", "name", "tier", "type", "country"]),
  opponents: (m.opponents || []).map((o) => ({ type: o.type, opponent: pick(o.opponent, ["id", "name", "acronym", "image_url", "location", "nationality"]) })),
  ...(m.source ? { source: m.source } : {}),
  streams_list: (m.streams_list || []).map((s) => pick(s, ["raw_url", "name", "language", "official", "main"])),
});
