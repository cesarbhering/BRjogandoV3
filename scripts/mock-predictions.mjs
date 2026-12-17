// Fake predictions on the local site, to see how they look with people using them:
//   npm run mock:predictions            adds them (again: starts over with today's matches)
//   npm run mock:predictions -- --clean removes everything this added, and nothing else
//
// Only for the local database (.data/chat.sqlite); it refuses to run in production. What it adds:
// - picks on live and upcoming matches: most with more than 10 (the split shows on cards), some with few, some with none
// - for every real visitor of the local site who has made at least one pick: picks on matches that are over, right and
//   wrong, so /palpites shows a record and the next page load tells how they went
// - chat messages with picks, in a live, an upcoming and a finished match, and mentions of finished ones in the global chat
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { inflateSync } from "node:zlib";

const DB = ".data/chat.sqlite";
const OWN = ".data/mock-predictions.json"; // picks added for real visitors, to remove exactly those
const PEOPLE = ["Juninho", "Duda", "Léo BH", "Mari", "Tonhão", "Bia"];
const SAYS = ["hoje é nosso", "confia", "esse time tá voando", "vai ser 2 a 0 fácil", "tô nervoso", "quem duvidou?"];

if (process.env.NODE_ENV === "production") throw new Error("Not in production.");
if (!existsSync(DB)) throw new Error(`${DB} not found. Run it from the project folder, after npm run dev at least once.`);
const db = new DatabaseSync(DB);
db.exec("PRAGMA busy_timeout = 10000");

function clean() {
  db.exec("DELETE FROM predictions WHERE voter LIKE 'mock-%'; DELETE FROM messages WHERE user_id LIKE 'mock-%'; DELETE FROM users WHERE id LIKE 'mock-%';");
  if (!existsSync(OWN)) return;
  const remove = db.prepare("DELETE FROM predictions WHERE match_id = ? AND voter = ?");
  for (const { matchId, voter } of JSON.parse(readFileSync(OWN, "utf8"))) remove.run(matchId, voter);
  rmSync(OWN);
}

const idsOf = (match) => match.opponents.map((o) => o.opponent.id);
const labelOf = (match) => match.opponents.map((o) => o.opponent.acronym || o.opponent.name);
const full = (match) => match.opponents?.filter((o) => o.opponent?.id).length === 2;
const now = Date.now();

function add() {
  const lists = JSON.parse(readFileSync(".data/live/matches.json", "utf8"));
  const brazilian = new Set(JSON.parse(readFileSync(".data/live/brazil-ids.json", "utf8")).teamIds);
  const isBr = (match) => idsOf(match).some((id) => brazilian.has(id));
  const startOf = (match) => Date.parse(match.begin_at || match.scheduled_at || 0);
  const running = lists.running.filter(full);
  const upcoming = lists.upcoming.filter((m) => full(m) && startOf(m) > now).sort((a, b) => isBr(b) - isBr(a) || startOf(a) - startOf(b));
  const over = db
    .prepare("SELECT data FROM match_snapshots WHERE status = 'finished' ORDER BY brazilian DESC, begin_at DESC LIMIT 40")
    .all()
    .map((row) => JSON.parse(inflateSync(row.data).toString("utf8")).match)
    .filter((m) => full(m) && idsOf(m).includes(m.winner_id));

  const pick = db.prepare("INSERT OR IGNORE INTO predictions (match_id, voter, side, created_at) VALUES (?, ?, ?, ?)");
  // People 0 to 5 are the ones who write in the chat: their picks agree with what is beside their nickname.
  const sideOf = (match, person) => idsOf(match)[(person * 7 + (match.id % 10)) % 10 < 3 + (match.id % 5) ? 0 : 1];
  const crowd = (match, count) => {
    for (let person = 0; person < count; person++) pick.run(match.id, `mock-${person}`, sideOf(match, person), now - person * 1000);
  };
  // The last live match has none. Every fifth upcoming match has few and every seventh none, as it will really be.
  running.forEach((match, i) => crowd(match, running.length > 1 && i === running.length - 1 ? 0 : 24 + ((match.id * 13) % 300)));
  upcoming.slice(0, 40).forEach((match, i) => crowd(match, i % 7 === 6 ? 0 : i % 5 === 4 ? 4 : 12 + ((match.id * 13) % 180)));
  over.slice(0, 8).forEach((match) => crowd(match, 40));

  // The real visitors' past: right, right, right, wrong, right, wrong, newest first.
  const visitors = db.prepare("SELECT DISTINCT voter FROM predictions WHERE voter NOT LIKE 'mock-%'").all();
  const own = [];
  for (const { voter } of visitors)
    over.slice(0, 6).forEach((match, i) => {
      const loser = idsOf(match).find((id) => id !== match.winner_id);
      const { changes } = pick.run(match.id, voter, i === 3 || i === 5 ? loser : match.winner_id, now - (i + 1) * 86_400_000);
      if (changes) own.push({ matchId: match.id, voter });
    });
  writeFileSync(OWN, JSON.stringify(own));

  PEOPLE.forEach((name, i) =>
    db.prepare("INSERT INTO users (id, token_hash, nickname, nickname_key, country, created_at) VALUES (?, ?, ?, ?, 'BR', ?)").run(`mock-${i}`, `mock-${i}`, name, `mock-${i}`, now)
  );
  const say = db.prepare("INSERT INTO messages (room, user_id, body, mentions, match_phase, pick, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)");
  const chats = [[running[0], "running"], [upcoming[0], "not_started"], [over[0], "finished"]].filter(([match]) => match);
  for (const [match, phase] of chats)
    PEOPLE.forEach((_, i) => {
      // The last one wrote without having picked.
      const side = i === PEOPLE.length - 1 ? null : sideOf(match, i);
      say.run(`match:${match.id}`, `mock-${i}`, SAYS[i], null, phase, side, now - (PEOPLE.length - i) * 60_000);
    });
  over.slice(0, 2).forEach((match, i) => {
    const slug = `mock_x_${i + 1}`;
    const mention = { slug, matchId: match.id, teams: labelOf(match), game: match.videogame?.name || "", league: match.league?.name || "" };
    say.run("global", `mock-${i}`, `que jogo foi esse @${slug}`, JSON.stringify([mention]), null, null, now - (2 - i) * 60_000);
  });

  const link = (match) => `  http://localhost:3000/?match=${match.id}  ${labelOf(match).join(" x ")}`;
  console.log(`Added. Reload the site (the cards take up to a minute).\n\nPredictions page:\n  http://localhost:3000/palpites\n\nMatches with chat:`);
  for (const [match, phase] of chats) console.log(`${link(match)} (${{ running: "live", not_started: "upcoming", finished: "over" }[phase]})`);
  if (running.length > 1) console.log(`\nLive, without a single pick:\n${link(running.at(-1))}`);
  console.log("\nThe highlighted match, in every situation:\n  http://localhost:3000/?demo");
  if (!visitors.length) console.log("\nNobody has picked on this site yet: make one pick and run this again, to get a record of your own.");
  console.log("\nTo remove it all: npm run mock:predictions -- --clean");
}

db.exec("BEGIN IMMEDIATE");
try {
  clean();
  if (process.argv.includes("--clean")) console.log("Removed the fake predictions, people and messages.");
  else add();
  db.exec("COMMIT");
} catch (error) {
  db.exec("ROLLBACK");
  throw error;
}
