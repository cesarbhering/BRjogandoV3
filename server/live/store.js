// Small JSON files under .data/live/ so the match lists and the Brazilian ids survive a restart.
// Without them every dev-server reload would re-spend ~40 PandaScore requests on rediscovery.
import { mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";

function liveDir() {
  const dbPath = useRuntimeConfig().chatDbPath || ".data/chat.sqlite";
  return join(dirname(dbPath), "live");
}

export function readJson(name) {
  try {
    return JSON.parse(readFileSync(join(liveDir(), name), "utf8"));
  } catch {
    return null;
  }
}

// Written to a temporary file and renamed, so a crash mid-write never leaves half a file.
export function writeJson(name, value) {
  try {
    const dir = liveDir();
    mkdirSync(dir, { recursive: true });
    const file = join(dir, name);
    writeFileSync(`${file}.tmp`, JSON.stringify(value));
    renameSync(`${file}.tmp`, file);
  } catch (error) {
    console.warn(`[live] could not save ${name}: ${error.message}`);
  }
}
