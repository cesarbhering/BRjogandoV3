// UFC: reading Wikipedia's wikitext (server/ufc/parse.js), matching UFCalendar, its budget and the rules pages share.
// The wikitext below is written by hand in the shape of Wikipedia's as of 2026-12-16, with made-up fighters.
import test from "node:test";
import assert from "node:assert/strict";
import { countryOf, parseCard, parseLocation, parseRoster, parseSchedule, plainText } from "../server/ufc/parse.js";
import { headlineResult, matchCalendar, withHeadline } from "../server/ufc/calendar.js";
import { KEEP_LEFT, NIGHT_CHECKS, PER_MONTH, canSpend, listingDue, nightDue } from "../server/ufc/budget.js";
import { ufcCountryCode } from "../server/ufc/countries.js";
import { brazilScore, orient, pickStrip, splitName, ufcPlace, ufcState, ufcTitle, ufcWeight } from "../shared/utils/ufc.js";
import { parseRoom } from "../server/chat/validate.js";

const schedule = `==Scheduled events==
{| id="Scheduled events" class="sortable wikitable"
! scope="col" | Event
! scope="col" | Date
|-
|UFC 900
|{{dts|2027|Mar|13}}
|[[Some Center]]
|[[Anaheim, California]], U.S.
|
|-
|[[UFC Fight Night 901]]
|{{dts|2027|Mar|6}}<!-- the venue's | date -->
|rowspan=2|[[UFC Apex|Meta Apex]]
|rowspan=2|[[Las Vegas, Nevada]], U.S.
|<ref name="a">{{cite web|url=https://x|title=y}}</ref>
|-
|[[UFC 899|UFC 899: Silva vs. Smith]]
|{{dts|2027|Feb|7}}
|
|-
|[[UFC Fight Night 902]]
|{{dts|2027}}
|[[The O2 Arena|The O<sub>2</sub>&nbsp;Arena]]
|[[London]], England
|}`;

test("the schedule: rows sharing a venue, only events with a page and a day, soonest first", () => {
  assert.deepEqual(parseSchedule(schedule), [
    { page: "UFC 899", title: "UFC 899: Silva vs. Smith", date: "2027-02-07", venue: "Meta Apex", city: "Las Vegas", country: "US" },
    { page: "UFC Fight Night 901", title: "UFC Fight Night 901", date: "2027-03-06", venue: "Meta Apex", city: "Las Vegas", country: "US" },
  ]);
  assert.deepEqual(parseSchedule("nothing"), []);
});

test("places", () => {
  assert.deepEqual(parseLocation("[[Toronto, Ontario]], Canada"), { city: "Toronto", country: "CA" });
  assert.deepEqual(parseLocation("[[London]], England"), { city: "London", country: "GB-ENG" });
  assert.equal(plainText("[[The O2 Arena|The O<sub>2</sub>&nbsp;Arena]]"), "The O2 Arena");
});

const bout = (...lines) => `{{MMAevent bout\n${lines.map((l) => `|${l}`).join("\n")}\n}}\n`;
const card = `{{Infobox MMA event
|name= UFC 899: Silva vs. Smith
|date= {{start date|2027|2|7}}
}}
==Results==
{{MMAevent}}
{{MMAevent card|Main card}}
${bout("Welterweight", "[[John Smith (fighter)|John Smith]] (c)", "def.", "[[João Silva]]", "KO (punches)", "1", "0:58", "For the [[UFC Welterweight Championship]].")}${bout("Lightweight", "Al One", "vs.", "Bo Two", "Draw (majority) (29–28, 28–28, 28–28)", "3", "5:00", "")}${bout("Heavyweight", "Cy Three", "vs.", "Di Four", "NC (accidental eye poke)", "1", "4:35", "")}${bout("Flyweight", "Ed Five", "vs.", "Fi Six", "No Contest (knee)<ref>a | b</ref>", "2", "1:28", "")}${bout("Women's Bantamweight", "Gi Seven", "vs.", "Ha Eight", "", "", "", "For the interim [[UFC Women's Bantamweight Championship]].")}${bout("Featherweight", "TBA", "vs.", "Io Nine", "", "", "", "")}{{MMAevent end}}
==Announced bouts==
*Middleweight bout: [[Jo Ten]] vs. Ka Eleven<ref>{{cite web|title=x}}</ref>
*Lightweight bout: Bo Two vs. Al One
==References==`;

test("a card: winners, draws, no contests, belts, and the bouts only announced", () => {
  const { title, bouts } = parseCard(card);
  assert.equal(title, "UFC 899: Silva vs. Smith");
  assert.deepEqual(bouts.map((b) => b.winner), [0, "draw", "nc", "nc", null, null]);
  assert.deepEqual(bouts[0].sides, [{ name: "John Smith", page: "John Smith (fighter)", champion: true }, { name: "João Silva", page: "João Silva", champion: false }]);
  assert.equal(bouts[0].title, "title");
  assert.equal(bouts[0].time, "0:58");
  assert.equal(bouts[4].title, "interim");
  assert.equal(bouts[5].sides[1].name, "Ka Eleven");
});

test("an edit can't add markup or a link", () => {
  const { bouts } = parseCard(bout("Lightweight", "<script>x</script>[https://evil.example Click]", "vs.", "Nice Person", "", "", "", ""));
  assert.doesNotMatch(JSON.stringify(bouts), /<|https?:/);
});

test("the roster: codes or names, namesakes told apart by their pages", () => {
  const row = (country, name) => `|-\n|{{#invoke:flag|icon|${country}}}\n|${name}\n|30\n`;
  const flags = parseRoster(row("BRA", "{{sortname|João|Silva}}") + row("Myanmar", 'style="background:#BBF;"|[[Joe Van]]') + row("USA", "{{sortname|Bruno|Lima|Bruno Lima (American fighter)}}") + row("BRA", "{{sortname|Bruno|Lima|Bruno Lima (fighter)}}"));
  assert.equal(countryOf({ name: "Joao Silva" }, flags), "BR");
  assert.equal(countryOf({ name: "Joe Van" }, flags), "MM");
  assert.equal(countryOf({ name: "Bruno Lima" }, flags), null);
  assert.equal(countryOf({ name: "Bruno Lima", page: "Bruno Lima (fighter)" }, flags), "BR");
  assert.equal(ufcCountryCode("SCO"), "GB-SCT");
  assert.equal(ufcCountryCode("Atlantis"), null);
});

test("the calendar's event for ours: the number, or the night in any time zone", () => {
  const rows = [
    { title: "UFC 336: Van vs Kape", starts_at: "2027-01-30T21:00:00.000Z" },
    { title: "UFC Fight Night: Salkilld vs Saint Denis", starts_at: "2027-02-06T22:00:00.000Z" },
    { title: "UFC Japan", starts_at: "2027-03-27T23:00:00.000Z" },
  ];
  assert.equal(matchCalendar({ title: "UFC 336", date: "2027-01-30" }, rows), rows[0]);
  assert.equal(matchCalendar({ title: "UFC Fight Night: Salkilld vs. Saint Denis", date: "2027-02-07" }, rows), rows[1]);
  assert.equal(matchCalendar({ title: "UFC Fight Night 303", date: "2027-03-28" }, rows), rows[2]);
  assert.equal(matchCalendar({ title: "UFC 338", date: "2027-03-13" }, rows), null);
  assert.equal(matchCalendar({ title: "UFC Fight Night 300", date: "2027-01-30" }, rows), null);
  assert.equal(matchCalendar({ title: "UFC 336", date: "2027-05-30" }, rows), null);
});

test("the main event's winner, until Wikipedia has it", () => {
  const result = headlineResult({ headline: { fighter_a: { id: 1, name: "Gabriel Bonfim" }, fighter_b: { id: 2, name: "Sean Brady" }, winner_fighter_id: 2, method: "Decision", round: 5, time: "5:00" } });
  const main = { sides: [{ name: "Gabriel Bonfim" }, { name: "Sean Brady" }], winner: null };
  assert.equal(withHeadline([main], result)[0].winner, 1);
  assert.equal(withHeadline([{ ...main, winner: 0 }], result)[0].winner, 0);
  assert.equal(withHeadline([{ sides: [{ name: "A B" }, { name: "C D" }], winner: null }], result)[0].winner, null);
});

const now = Date.parse("2027-01-23T12:00:00Z");
const hour = 3_600_000;

test("the 100 requests: our stop, theirs, and a new month", () => {
  assert.equal(canSpend({ month: "2027-01", count: PER_MONTH - 1 }, now), true);
  assert.equal(canSpend({ month: "2027-01", count: PER_MONTH }, now), false);
  assert.equal(canSpend({ month: "2027-01", count: 3, left: KEEP_LEFT }, now), false);
  assert.equal(canSpend({ month: "2026-12", count: 99, left: 0 }, now), true);
  assert.equal(canSpend({}, now), true);
});

test("when a request is spent", () => {
  assert.equal(listingDue({}, now), true);
  assert.equal(listingDue({ okAt: now - 25 * hour, triedAt: now - hour }, now), false);
  assert.equal(listingDue({ okAt: now - 25 * hour }, now, true), false); // a developer's copy: weekly
  const night = { mainAt: new Date(now - 3 * hour).toISOString() };
  assert.equal(nightDue(night, now), true);
  assert.equal(nightDue({ ...night, settled: true }, now), false);
  assert.equal(nightDue({ ...night, checks: NIGHT_CHECKS }, now), false);
  assert.equal(nightDue({ mainAt: new Date(now - hour).toISOString() }, now), false);
  assert.equal(nightDue(night, now, true), false);
});

const event = { date: "2027-01-23", startsAt: "2027-01-23T22:00:00Z", mainAt: "2027-01-24T01:00:00Z", bouts: [{ winner: null }] };
const at = Date.parse;

test("an event's state", () => {
  assert.equal(ufcState(event, at("2027-01-23T21:59:00Z")), "upcoming");
  assert.equal(ufcState(event, at("2027-01-24T03:00:00Z")), "live");
  assert.equal(ufcState(event, at("2027-01-24T06:01:00Z")), "over");
  assert.equal(ufcState({ ...event, bouts: [{ winner: 1 }] }, at("2027-01-24T03:00:00Z")), "over");
  assert.equal(ufcState({ ...event, bouts: [{ winner: 1 }] }, at("2027-01-20T03:00:00Z")), "upcoming"); // vandalism
  assert.equal(ufcState({ date: "2027-03-13", bouts: [] }, at("2027-03-13T23:00:00Z")), "upcoming"); // never live without a time
  assert.equal(ufcState({ date: "2027-03-13", bouts: [] }, at("2027-03-14T17:00:00Z")), "over");
});

test("the strip: one event, only in fight week", () => {
  assert.equal(pickStrip([event], at("2027-01-16T12:00:00Z")), null);
  assert.equal(pickStrip([event], at("2027-01-19T12:00:00Z")), event);
  assert.equal(pickStrip([event], at("2027-01-24T15:00:00Z")), event);
  assert.equal(pickStrip([event], at("2027-01-24T20:00:00Z")), null);
});

const side = (name, country) => ({ name, country });

test("Brazil against the rest", () => {
  const br = side("A", "BR"), us = side("B", "US");
  assert.deepEqual(brazilScore([{ sides: [br, us], winner: 0 }, { sides: [us, br], winner: 0 }, { sides: [br, side("C", "BR")], winner: 0 }, { sides: [br, us], winner: "draw" }]), { wins: 1, losses: 1, derbies: 1, counted: true });
  assert.equal(brazilScore([{ sides: [br, side("C", "BR")], winner: 0 }]).counted, false);
  assert.deepEqual(orient({ sides: [us, br], winner: 0 }), { sides: [br, us], winner: 1 });
});

test("how it reads", () => {
  assert.deepEqual(splitName("Douglas da Lapa"), { first: "Douglas", last: "da Lapa" });
  assert.deepEqual(splitName("Benoît Saint Denis"), { first: "Benoît", last: "Saint Denis" });
  assert.equal(splitName("Sean Clancy Jr.").last, "Clancy");
  assert.equal(ufcWeight("Women's Strawweight", "pt-BR"), "Palha feminino");
  assert.equal(ufcWeight("Catchweight (165 lb)", "pt-BR"), "Peso casado (165 lb)");
  assert.equal(ufcTitle("UFC 336: Van vs. Kape", "pt-BR"), "UFC 336: Van x Kape");
  assert.equal(ufcPlace({ venue: "Meta Apex", city: "Las Vegas", country: "US" }, "pt-BR"), "Meta Apex · Las Vegas, EUA");
});

test("an event's chat room", () => {
  assert.equal(parseRoom("ufc:84648370"), "ufc:84648370");
  assert.equal(parseRoom("ufc:abc"), null);
});
