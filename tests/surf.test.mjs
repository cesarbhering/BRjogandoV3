// Surf: reading worldsurfleague.com's pages (server/surf/parse.js) and the Brazilians' path (shared/utils/surf.js).
// Run with npm test. The HTML below is written by hand in the shape of WSL's pages as of 2026-12-15 (their quirks
// included: two spaces in some tags, quotes plain or escaped), with made-up content, not a copy of their pages.
import test from "node:test";
import assert from "node:assert/strict";
import { nameSlug, parseDateRange, parseDivisionPage, parseEventPage, parseHeatName, parseSchedule } from "../server/surf/parse.js";
import { brazilianHeats, brazilianPaths, surfEventState, surfFlag, surfRoundName, surfRoundRank } from "../shared/utils/surf.js";
import { parseRoom } from "../server/chat/validate.js";
import { surfRoom, surfRoomKey } from "../shared/utils/surf.js";

test("dates: one month, two months, across the new year, and with the year written", () => {
  assert.deepEqual(parseDateRange("Dec 8 - 20", 2026), { start: "2026-12-08", end: "2026-12-20" });
  assert.deepEqual(parseDateRange("Apr 24 - May 4", 2027), { start: "2027-04-24", end: "2027-05-04" });
  assert.deepEqual(parseDateRange("Dec 28 - Jan 6", 2026), { start: "2026-12-28", end: "2027-01-06" });
  assert.deepEqual(parseDateRange("Dec 8 - 20, 2026", 1999), { start: "2026-12-08", end: "2026-12-20" });
  assert.equal(parseDateRange("TBA", 2026), null);
});

const row = (id, dates, name, { link = true, tour = "Championship Tour", stop = "01", status = "upcoming" } = {}) => `
  <tr class="event-${id} even"><td class="event-date-range first">${dates}</td><td class="event-schedule-details">
    <div class="event-schedule-details__wrap">
      ${link
        ? `<a  class="event-schedule-details__event-name" data-gtm-event="{&quot;event&quot;:&quot;x&quot;}" href="https://www.worldsurfleague.com/events/2027/ct/${id}/${nameSlug(name)}/main">${name}</a>`
        : `<span  class="event-schedule-details__event-name">${name}<span class="event-schedule-details__sponsor"><div>Presented By Someone</div></span></span>`}
      <span class="event-schedule-details__location">Somewhere, Australia</span>
    </div></td>
    <td class="event-tour-details"><div class="event-tour-details__primary"><span class="event-tour-details__tour-name">${tour}</span></div>
    <div class="event-tour-details__secondary">Event ${stop}</div></td>
    <td class="event-tour last"><span class="event-status event-status--${status}"><span>x</span></span></td></tr>`;

test("the schedule: Championship Tour only, with or without a page yet, sponsors left out of the name", () => {
  const html = `<table>${row(1, "Mar 25 - Apr 4", "Rip Curl Pro Bells Beach", { link: false })}${row(2, "Jan 18 - 24", "Some Open", { tour: "Qualifying Series" })}${row(600, "Apr 24 - May 4", "Bonsoy Gold Coast Pro", { stop: "03" })}</table>`;
  assert.deepEqual(parseSchedule(html, 2027), [
    { slug: "rip-curl-pro-bells-beach", year: 2027, path: null, name: "Rip Curl Pro Bells Beach", start: "2027-03-25", end: "2027-04-04", location: "Somewhere, Australia", stop: 1, status: "upcoming" },
    { slug: "bonsoy-gold-coast-pro", year: 2027, path: "/events/2027/ct/600/bonsoy-gold-coast-pro", name: "Bonsoy Gold Coast Pro", start: "2027-04-24", end: "2027-05-04", location: "Somewhere, Australia", stop: 3, status: "upcoming" },
  ]);
});

test("an event's page: dates, place, the day's call with the next one, and its divisions", () => {
  const html = `
    <span class="event-information__meta-item event-information__meta-item--date-range">Dec 8 - 20, 2026</span>
    <span class="event-information__meta-item event-information__meta-item--stop-number">Event 12</span>
    <h1  class="event-information__title">Some Masters</h1>
    <span class="event-information__secondary-meta-item event-information__secondary-meta-item--location">Oahu, Hawaii, United States</span>
    <span class="status-module__status" style="background-color:#616161">Standby</span>
    <span class="status-module__status-message">Next Call • <span class="timestamp"><span data-timestamp="2026-12-15T17:30:00+00:00">Dec 15</span></span></span></div>
    <a href="/events/2026/ct/446/some-masters/results?statEventId=5116"  data-no-scroll="1" title="Men's Heats" ><span class="round-name">Men's Heats</span><span class="round-status">Standby</span></a>
    <a href="/events/2026/ct/446/some-masters/results?statEventId=5117" title="Women&#039;s Heats"><span class="round-status">Upcoming</span></a>`;
  assert.deepEqual(parseEventPage(html, 2026), {
    name: "Some Masters",
    start: "2026-12-08",
    end: "2026-12-20",
    location: "Oahu, Hawaii, United States",
    stop: 12,
    call: { status: "Standby", next: "2026-12-15T17:30:00+00:00" },
    divisions: [{ id: 5116, name: "Men's Heats", status: "Standby" }, { id: 5117, name: "Women's Heats", status: "Upcoming" }],
  });
});

const surfer = ({ id, name, country, score = "", counted = "", classes = "" }) => `
  <div  class="hot-heat-athlete hot-heat-athlete--${id ? `athlete-id-${id}` : "athlete-id-tbd"} ${classes}" ${id ? `data-athlete-id="${id}"` : ""}>
    <div class="hot-heat-athlete__name hot-heat-athlete__name--full">${name}</div>
    <div class="hot-heat-athlete__score">${score}</div>
    ${country ? `<span class="athlete-country-flag proxy-img" title="${country}"></span>` : ""}
    <div class="hot-heat-athlete__details"><div class="hot-heat-athlete__counted-waves">${counted}</div></div></div>`;
const heat = (id, state, round, number, surfers, quote = "&quot;") =>
  `<div  class="hot-heat hot-heat--heat-id-${id} hot-heat--heat-index-0 hot-heat--heat-status-${state} first">
     <a data-gtm-event='{${quote}round_names${quote}:${quote}${round}${quote},${quote}heat_numbers${quote}:${quote}${number}${quote}}'>Details</a>
     ${surfers.join("")}</div>`;

test("a division's page: its rounds, and each heat's surfers, scores, countries and who went through", () => {
  const html = `
    <a class="x" href="/events/2026/ct/446/some-masters/results?roundId=27196" data-gtm-event="x">Round 1 4 Heats Completed Dec 9</a>
    <a href="/events/2026/ct/446/some-masters/results?roundId=27197&amp;statEventId=5116">Round 2 8 Heats In Progress</a>
    ${heat(114896, "over", "Round 2", 2, [
      surfer({ id: 3737, name: "Jake Example", country: "United States", score: "9.10", counted: "5.99 + 3.11", classes: "hot-heat-athlete--athlete-place-2 hot-heat-athlete--eliminated" }),
      surfer({ id: 1456, name: "Filipe Exemplo", country: "Brazil", score: "12.83", counted: "6.50 + 6.33", classes: "hot-heat-athlete--athlete-place-1 hot-heat-athlete--advance-winner" }),
    ], '"')}
    ${heat(114908, "upcoming", "Round 3", 8, [
      surfer({ id: 9001, name: "Samuel Exemplo", country: "Brazil", score: "&ndash;&ndash;" }),
      surfer({ id: null, name: "Round 2, Heat 8 winner" }),
    ])}`;
  const { rounds, heats } = parseDivisionPage(html);
  assert.deepEqual(rounds, [{ id: 27196, name: "Round 1", status: "Completed Dec 9" }, { id: 27197, name: "Round 2", status: "In Progress" }]);
  assert.deepEqual(heats.map((h) => [h.id, h.round, h.number, h.state]), [[114896, "Round 2", 2, "over"], [114908, "Round 3", 8, "upcoming"]]);
  assert.deepEqual(heats[0].surfers[1], { id: 1456, name: "Filipe Exemplo", country: "Brazil", placeholder: false, score: 12.83, waves: [6.5, 6.33], place: 1, result: "won" });
  assert.equal(heats[0].surfers[0].result, "out");
  assert.deepEqual(heats[1].surfers.map((s) => [s.score, s.placeholder]), [[null, false], [null, true]]);
});

const IDS = { Samuel: 1, Filipe: 2, Ian: 3, John: 4, Matt: 5, Kai: 6, TBD: null };
const S = (name, country, extra = {}) => ({ id: IDS[name], name, country, placeholder: false, score: null, result: null, ...extra });
const event = {
  start: "2026-12-08",
  end: "2026-12-20",
  divisions: [
    {
      name: "Men's Heats",
      rounds: [{ name: "Round 1" }, { name: "Round 2" }, { name: "Round 3" }],
      heats: [
        { id: 3, round: "Round 3", number: 8, state: "upcoming", surfers: [S("Samuel", "Brazil"), { ...S("TBD", null), placeholder: true }] },
        { id: 1, round: "Round 2", number: 6, state: "live", surfers: [S("Filipe", "Brazil", { score: 12.83 }), S("Ian", "Hawaii", { score: 9.1 })] },
        { id: 2, round: "Round 1", number: 1, state: "over", surfers: [S("John", "Hawaii", { result: "won" }), S("Matt", "South Africa", { result: "out" })] },
        { id: 4, round: "Round 1", number: 4, state: "over", surfers: [S("Samuel", "Brazil", { result: "won", score: 14 }), S("Kai", "Australia", { result: "out" })] },
      ],
    },
  ],
};

test("the Brazilians' path, round by round, and their heats live first then in draw order", () => {
  const paths = brazilianPaths(event);
  assert.deepEqual(paths.map((p) => [p.name, p.steps.map((s) => [s.round, s.state, s.result])]), [
    ["Samuel", [["Round 1", "over", "won"], ["Round 3", "upcoming", null]]],
    ["Filipe", [["Round 2", "live", null]]],
  ]);
  assert.deepEqual(paths[0].steps[1].opponents, [{ name: "TBD", country: null, placeholder: true }]);
  assert.deepEqual(brazilianHeats(event).map((h) => h.id), [1, 3]);
});

test("an event's state by its window, and flags by WSL's country names", () => {
  const at = (day) => Date.parse(`${day}T12:00:00Z`);
  assert.equal(surfEventState(event, at("2026-12-07")), "upcoming");
  assert.equal(surfEventState(event, at("2026-12-15")), "live");
  assert.equal(surfEventState(event, at("2026-12-21")), "over");
  assert.equal(surfEventState({ ...event, call: { status: "Completed" } }, at("2026-12-15")), "over");
  assert.equal(surfFlag("Brazil"), "https://flagcdn.com/w40/br.webp");
  assert.equal(surfFlag("Hawaii"), "https://flagcdn.com/w40/us-hi.webp");
  assert.equal(surfFlag("Atlantis"), null);
});

test("older pages: only short names, completed by each heat's own data, and the final's winner", () => {
  const html = `
    <div  class="hot-heat hot-heat--heat-id-111766 hot-heat--heat-index-0 hot-heat--heat-status-over first">
      <a data-gtm-event='{"round_names":"Final","heat_numbers":"1","athlete_ids":"3994,688","athlete_names":"Yago Exemplo,Miguel Exemplo"}'>x</a>
      <div class="hot-heat-athlete hot-heat-athlete--athlete-id-688 hot-heat-athlete--athlete-place-1 hot-heat-athlete--winner" data-athlete-id="688">
        <div class="hot-heat-athlete__name hot-heat-athlete__name--short">M. Exemplo</div><div class="hot-heat-athlete__score">15.60</div>
        <span class="athlete-country-flag" title="Brazil"></span></div>
      <div class="hot-heat-athlete hot-heat-athlete--athlete-id-77 hot-heat-athlete--athlete-place-2 hot-heat-athlete--eliminated" data-athlete-id="77">
        <div class="hot-heat-athlete__name hot-heat-athlete__name--short">N. Nobody</div><div class="hot-heat-athlete__score">13.90</div></div>
    </div>`;
  const [final] = parseDivisionPage(html).heats;
  assert.deepEqual(final.surfers.map((s) => [s.name, s.score, s.result]), [["Miguel Exemplo", 15.6, "won"], ["N. Nobody", 13.9, "out"]]);
});

test("rounds in their order, however WSL names them", () => {
  const names = ["Final", "Round Three", "Quarterfinals", "Round One", "Semifinals", "Round 2", "Round of 16"];
  assert.deepEqual([...names].sort((a, b) => surfRoundRank(a) - surfRoundRank(b)), ["Round One", "Round 2", "Round Three", "Round of 16", "Quarterfinals", "Semifinals", "Final"]);
  assert.equal(surfRoundName("Round Two"), "Round 2");
});

test("a bracket's heats not surfed yet: round and number from their own header, rounds named one way", () => {
  assert.deepEqual(["R2 Heat 4", "QF Heat 1", "SF Heat 2", "Final", "Heat 3", "Something"].map(parseHeatName), [
    { round: "Round 2", number: 4 },
    { round: "Quarterfinals", number: 1 },
    { round: "Semifinals", number: 2 },
    { round: "Final", number: 1 },
    { round: null, number: 3 },
    null,
  ]);
  const html = `
    <div  class="hot-heat hot-heat--heat-id-115090 hot-heat--heat-index-0 hot-heat--heat-status-upcoming first">
      <div class="hot-heat__hd-title"><span class="heat-name">R2 Heat 4</span></div>
      <div class="hot-heat-athlete hot-heat-athlete--athlete-id-9984 hot-heat-athlete--waves-0" data-athlete-id="9984">
        <div class="hot-heat-athlete__name hot-heat-athlete__name--short">L. Exemplo</div><div class="hot-heat-athlete__score">&ndash;&ndash;</div>
        <span class="athlete-country-flag" title="Brazil"></span></div>
    </div>
    <div  class="hot-heat hot-heat--heat-id-2 hot-heat--heat-index-0 hot-heat--heat-status-over first">
      <a data-gtm-event='{"round_names":"Round Two","heat_numbers":"7"}'>x</a></div>`;
  assert.deepEqual(parseDivisionPage(html).heats.map((h) => [h.id, h.round, h.number, h.state, h.surfers.map((s) => s.name)]), [
    [115090, "Round 2", 4, "upcoming", ["L. Exemplo"]],
    [2, "Round 2", 7, "over", []],
  ]);
});

test("an event's chat room", () => {
  for (const key of ["lexus-pipe-masters-2026", "western-australia-margaret-river-pro-2027", "j-bay-2027"]) {
    assert.equal(parseRoom(surfRoom(key)), `surf:${key}`);
    assert.equal(surfRoomKey(surfRoom(key)), key);
  }
  const bad = ["surf:", "surf:446", "surf:pipe", "surf:Pipe-Masters-2026", "surf:pipe masters-2026", "surf:../../x-2026", "surf:pipe-2026/..", "surf:pipe-2026\n", `surf:${"a".repeat(200)}-2026`, ["surf:pipe-2026"], null];
  for (const room of bad) assert.equal(parseRoom(room), null, String(room));
  assert.equal(surfRoomKey("ufc:84648370"), null);
});
