// Match mentions in chat messages, like "watching @navi_x_fut".
//
// A match's handle is its two team acronyms joined by "_x_". When two known matches
// share a handle (a rematch, or the same teams in two games), the later ones get a
// numeric suffix: @navi_x_fut, @navi_x_fut_2. The reversed order (@fut_x_navi) also
// resolves. When a message is sent, each resolved handle is saved with the match id and a
// small snapshot, so the mention still renders after the match leaves the match lists.

export const MENTION_PATTERN = /@([a-z0-9_]+)/g;

const STATUS_ORDER = { running: 0, not_started: 1, finished: 2 };

function slugPart(value) {
  return (value || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function teamLabel(opponent) {
  return opponent?.opponent?.acronym || opponent?.opponent?.name || "?";
}

function baseSlug(match) {
  if (match?.opponents?.length !== 2) return null;
  const parts = match.opponents.map((o) => slugPart(teamLabel(o)));
  return parts.every(Boolean) ? parts.join("_x_") : null;
}

const reversedSlug = (slug) => slug.split("_x_").reverse().join("_x_");

// Builds the handle lookup for every match the page knows about.
// Live matches come first, so they keep the short handle when there is a clash.
export function buildMentionIndex(matches) {
  const sorted = [...matches]
    .filter((m) => m && baseSlug(m))
    .sort(
      (a, b) =>
        (STATUS_ORDER[a.status] ?? 3) - (STATUS_ORDER[b.status] ?? 3) ||
        new Date(a.begin_at || a.scheduled_at) - new Date(b.begin_at || b.scheduled_at)
    );

  const bySlug = new Map();
  const slugById = new Map();
  const seen = new Set();
  for (const match of sorted) {
    if (seen.has(match.id)) continue;
    seen.add(match.id);
    const base = baseSlug(match);
    let slug = base;
    for (let n = 2; bySlug.has(slug); n++) slug = `${base}_${n}`;
    bySlug.set(slug, match);
    slugById.set(match.id, slug);
  }
  return { bySlug, slugById, entries: [...bySlug.entries()] };
}

export function resolveSlug(index, slug) {
  if (index.bySlug.has(slug)) return index.bySlug.get(slug);
  // @fut_x_navi finds @navi_x_fut, keeping any _2 suffix at the end
  const [, core, suffix = ""] = slug.match(/^(.*?)(_\d+)?$/);
  return (
    index.bySlug.get(reversedSlug(core) + suffix) ||
    index.bySlug.get(reversedSlug(slug)) ||
    null
  );
}

export function mentionSnapshot(match, slug) {
  return {
    slug,
    matchId: match.id,
    teams: match.opponents.map(teamLabel),
    game: match.videogame?.name || "",
    league: match.league?.name || "",
  };
}

// Finds every @handle in a draft that matches a known match.
export function collectMentions(body, index) {
  const mentions = [];
  for (const [, slug] of body.matchAll(MENTION_PATTERN)) {
    if (mentions.some((m) => m.slug === slug)) continue;
    const match = resolveSlug(index, slug);
    if (match) mentions.push(mentionSnapshot(match, slug));
  }
  return mentions;
}

// Splits a message body into text and mention pieces for rendering (no v-html needed).
export function tokenizeMessage(body, mentions = []) {
  const bySlug = new Map(mentions.map((m) => [m.slug, m]));
  const pieces = [];
  let last = 0;
  for (const found of body.matchAll(MENTION_PATTERN)) {
    const mention = bySlug.get(found[1]);
    if (!mention) continue;
    if (found.index > last) pieces.push({ type: "text", text: body.slice(last, found.index) });
    pieces.push({ type: "mention", mention });
    last = found.index + found[0].length;
  }
  if (last < body.length) pieces.push({ type: "text", text: body.slice(last) });
  return pieces;
}

// Ranks matches for the @ autocomplete. Matches on the handle, team names and acronyms.
export function searchMentions(index, query, limit = 6) {
  const q = slugPart(query);
  return index.entries
    .filter(([slug, match]) => {
      if (!q) return true;
      if (slug.includes(q)) return true;
      return match.opponents.some(
        (o) => slugPart(o.opponent?.name).includes(q) || slugPart(o.opponent?.acronym).includes(q)
      );
    })
    .slice(0, limit)
    .map(([slug, match]) => ({ slug, match }));
}
