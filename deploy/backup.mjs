// Backs up the SQLite database (chat, X posts, links) while the app runs, from inside the container:
//   node /app/deploy/backup.mjs
// Meant for a Coolify Scheduled Task (see DEPLOY_GUIDE.md). SQLite's VACUUM INTO writes a
// consistent copy even while the app is writing.
//
// Copies go to backups/ beside the database (on the same persistent volume) and are deleted after
// BACKUP_KEEP_DAYS (default 14). They hold personal data (chat senders' IPs and devices): copy them
// off the server encrypted, and don't keep them longer than needed; the privacy policy promises
// those records are cleared after 12 months.
import { DatabaseSync } from "node:sqlite";
import { chmodSync, mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { dirname, join } from "node:path";

const database = process.env.NUXT_CHAT_DB_PATH || "/app/.data/chat.sqlite";
const folder = process.env.BACKUP_DIR || join(dirname(database), "backups");
const keepDays = Number(process.env.BACKUP_KEEP_DAYS) || 14;

mkdirSync(folder, { recursive: true, mode: 0o700 });
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
const target = join(folder, `chat-${stamp}.sqlite`);

new DatabaseSync(database).exec(`VACUUM INTO '${target.replaceAll("'", "''")}'`);
chmodSync(target, 0o600);

const cutoff = Date.now() - keepDays * 24 * 60 * 60 * 1000;
for (const name of readdirSync(folder)) {
  const file = join(folder, name);
  if (/^chat-.*\.sqlite$/.test(name) && statSync(file).mtimeMs < cutoff) unlinkSync(file);
}
console.log(`${new Date().toISOString()} backup written: ${target}`);
