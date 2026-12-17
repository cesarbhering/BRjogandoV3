// /sitemap.html: sitemap.xml for people, to check what search engines are told (owner, 2026-12-15). The same list
// (server/live/sitemap.js), once per page instead of once per language, with what each address is, counts by kind and
// a filter. Search engines skip it (X-Robots-Tag) and read the XML. Plain HTML, nothing from other sites.
import { getArchivedMatch } from "../live/archive";
import { inLocale, matchLabel, sitemapEntries } from "../live/sitemap";

const KINDS = [
  ["page", "Pages"],
  ["team-list", "Teams of a game"],
  ["team", "Teams"],
  ["surf", "Surf events"],
  ["ufc", "UFC events"],
  ["match", "Matches in the live lists"],
  ["archived", "Archived matches"],
];

const escape = (text) => String(text ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Archived matches carry only their id: their names come from the archive (about 1 KB each, read from SQLite).
const withLabel = (entry) => {
  if (entry.label || entry.kind !== "archived") return entry;
  const match = getArchivedMatch(Number(entry.path.split("/").pop()));
  return { ...entry, label: match ? matchLabel(match) : null };
};

const day = (at) => (at ? new Date(at).toISOString().slice(0, 16).replace("T", " ") : "");

export default defineEventHandler((event) => {
  const origin = (useRuntimeConfig(event).public.siteUrl || getRequestURL(event).origin).replace(/\/$/, "");
  const entries = sitemapEntries().map(withLabel);
  const counts = new Map(KINDS.map(([kind]) => [kind, entries.filter((e) => e.kind === kind).length]));
  // Worth a look if it ever shows up: one address listed twice.
  const seen = new Set();
  const repeated = entries.filter((e) => (seen.has(e.path) ? true : (seen.add(e.path), false))).map((e) => e.path);

  const rows = entries
    .map(
      (e) => `<tr data-kind="${e.kind}">
  <td><span class="kind kind-${e.kind}">${escape(KINDS.find(([k]) => k === e.kind)?.[1] || e.kind)}</span></td>
  <td><a href="${escape(origin + inLocale(e.path, "pt-BR"))}">${escape(e.path)}</a> <a class="en" href="${escape(origin + inLocale(e.path, "en"))}">en</a>${e.label ? `<div class="label">${escape(e.label)}</div>` : ""}</td>
  <td class="num">${escape(day(e.lastmod))}</td>
  <td>${escape(e.changefreq)}</td>
  <td class="num">${escape(e.priority)}</td>
</tr>`
    )
    .join("\n");

  setHeader(event, "content-type", "text/html; charset=utf-8");
  setHeader(event, "x-robots-tag", "noindex, nofollow");
  setHeader(event, "cache-control", "public, max-age=600");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Sitemap · BRjogando</title>
<style>
:root { --bg: #f4f5f7; --card: #fff; --text: #16181d; --muted: #5f6672; --line: #e2e5ea; --accent: #009c3b; }
@media (prefers-color-scheme: dark) { :root { --bg: #111317; --card: #1a1d23; --text: #eef0f3; --muted: #9aa1ad; --line: #2c3038; --accent: #3ccf6e; } }
* { box-sizing: border-box; }
body { margin: 0; padding: 24px 16px 48px; background: var(--bg); color: var(--text); font: 14px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; }
main { max-width: 1100px; margin: 0 auto; }
h1 { margin: 0 0 4px; font-size: 24px; }
p { margin: 0 0 16px; color: var(--muted); }
a { color: inherit; }
.counts { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin: 0 0 16px; }
.counts div { padding: 10px 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--card); }
.counts dt { color: var(--muted); font-size: 12px; }
.counts dd { margin: 0; font-size: 20px; font-weight: 700; font-variant-numeric: tabular-nums; }
.warn { padding: 10px 12px; border-radius: 8px; background: #fff4d6; color: #5c4400; }
.tools { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 12px; }
input, select { height: 40px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--card); color: inherit; font: inherit; font-size: 16px; }
input { flex: 1 1 260px; }
.table { overflow-x: auto; border: 1px solid var(--line); border-radius: 8px; background: var(--card); }
table { width: 100%; border-collapse: collapse; }
th, td { padding: 7px 10px; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; }
th { position: sticky; top: 0; background: var(--card); color: var(--muted); font-size: 12px; font-weight: 600; }
td { word-break: break-word; }
.num { white-space: nowrap; font-variant-numeric: tabular-nums; }
.label { color: var(--muted); font-size: 12px; }
.en { margin-left: 6px; padding: 0 5px; border: 1px solid var(--line); border-radius: 4px; color: var(--muted); font-size: 11px; text-decoration: none; }
.kind { display: inline-block; padding: 1px 8px; border-radius: 999px; background: color-mix(in srgb, var(--accent) 14%, transparent); font-size: 12px; white-space: nowrap; }
.kind-archived { background: var(--line); }
#shown { margin: 0 0 8px; }
</style>
</head>
<body>
<main>
<h1>Sitemap</h1>
<p>What search engines read at <a href="/sitemap.xml">/sitemap.xml</a>. There each page is listed twice, in Portuguese (<code>/…</code>) and English (<code>/en/…</code>), with the other as an alternate; here once, with its English address beside it. Updated within the hour.</p>
<dl class="counts">
  <div><dt>Pages</dt><dd>${entries.length}</dd></div>
  <div><dt>Addresses in the XML</dt><dd>${entries.length * 2}</dd></div>
  ${KINDS.map(([kind, name]) => `<div><dt>${escape(name)}</dt><dd>${counts.get(kind)}</dd></div>`).join("\n  ")}
</dl>
${repeated.length ? `<p class="warn">Listed more than once: ${repeated.slice(0, 20).map(escape).join(", ")}</p>` : ""}
<div class="tools">
  <input id="q" type="search" placeholder="Filter by address or name (furia, /times/cs2, Valorant…)" aria-label="Filter">
  <select id="kind" aria-label="Kind"><option value="">All kinds</option>${KINDS.map(([kind, name]) => `<option value="${kind}">${escape(name)}</option>`).join("")}</select>
</div>
<p id="shown" role="status"></p>
<div class="table">
<table>
<thead><tr><th>Kind</th><th>Address</th><th>Last change (UTC)</th><th>Change frequency</th><th>Priority</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>
</div>
</main>
<script>
const rows = [...document.querySelectorAll("tbody tr")];
const q = document.getElementById("q");
const kind = document.getElementById("kind");
const shown = document.getElementById("shown");
function filter() {
  const text = q.value.trim().toLowerCase();
  let n = 0;
  for (const row of rows) {
    const show = (!kind.value || row.dataset.kind === kind.value) && (!text || row.textContent.toLowerCase().includes(text));
    row.hidden = !show;
    if (show) n++;
  }
  shown.textContent = n + " of " + rows.length + " pages";
}
q.addEventListener("input", filter);
kind.addEventListener("change", filter);
filter();
</script>
</body>
</html>
`;
});
