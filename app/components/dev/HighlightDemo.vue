<template>
  <!-- Development only (pages/index.vue, /?demo): plays out what the highlighted match does as matches start, end and
       gain viewers. Changes only what this tab shows: nothing is saved, and "Real" or a reload brings everything back. -->
  <aside class="demo" aria-label="Teste do destaque">
    <strong>Teste do destaque</strong>
    <button v-for="(item, key) in SCENES" :key="key" type="button" :class="{ on: scene === key }" :aria-pressed="scene === key" @click="play(key)">{{ item.name }}</button>
    <p>{{ SCENES[scene].expect }}</p>
  </aside>
</template>

<script setup>
import { useGamesStore } from "~/stores/games";
import { hasBrazilianConnection } from "~/utils/brazil";

// live: who is playing, as [which match, viewers]. G: matches without Brazilians; B: with.
const SCENES = {
  real: { name: "Real", expect: "O que está acontecendo de verdade agora." },
  small: { name: "Ninguém com 20 mil", live: [["G0", 19_000], ["G1", 3_000], ["G2", 400]], expect: "Banner sem partida. O destaque grande fica em Partidas em alta." },
  crowd: { name: "100 mil, sem brasileiro", live: [["G0", 100_000], ["G1", 45_000], ["G2", 400]], expect: "A mais assistida vai para o banner." },
  brazil: { name: "Começa um brasileiro (800)", live: [["G0", 100_000], ["G1", 45_000], ["G2", 400], ["B0", 800]], expect: "O brasileiro toma o lugar da partida com 100 mil, que desce para a lista." },
  brazils: { name: "Dois brasileiros", live: [["G0", 100_000], ["G1", 45_000], ["B0", 800], ["B1", 5_000]], expect: "Entre os brasileiros, vai o mais assistido (5 mil)." },
  only: { name: "Só o brasileiro", live: [["B0", 800]], expect: "Fica só no banner: Partidas em alta some." },
  none: { name: "Nada ao vivo", live: [], expect: "Banner normal, sem Partidas em alta." },
};

const gamesStore = useGamesStore();
const { counts } = useViewers();
const scene = ref("real");

// What the server last sent. It keeps sending while a scene is on: kept here, and the scene put back over it.
const real = { matches: toRaw(gamesStore.runningMatches), counts: toRaw(counts.value) };
let shown = null;

// A real match, live or coming up, shown as live with its own stream.
let cast = null;
function pickCast() {
  const all = [...real.matches, ...gamesStore.upcomingMatches.map((m) => toRaw(m))].filter((m) => m.opponents?.length === 2);
  const byArt = (list) => [...list].sort((a, b) => (b.tournament?.tier === "s") - (a.tournament?.tier === "s"));
  const asLive = (match, name, i) => ({
    ...match,
    status: "running",
    results: match.opponents.map(({ type, opponent }, side) => ({ [type === "Player" ? "player_id" : "team_id"]: opponent.id, score: side === i % 2 ? 1 : 0 })),
    streams_list: [{ raw_url: `https://www.twitch.tv/teste_${name.toLowerCase()}`, language: "pt", official: true, main: true }],
  });
  const group = (letter, list) => list.slice(0, 3).map((match, i) => [`${letter}${i}`, asLive(match, `${letter}${i}`, i)]);
  return Object.fromEntries([...group("G", byArt(all.filter((m) => !hasBrazilianConnection(m)))), ...group("B", all.filter((m) => hasBrazilianConnection(m)))]);
}

function show(matches, viewers) {
  shown = { matches, viewers };
  gamesStore.runningMatches = matches;
  counts.value = viewers;
}

function play(key) {
  scene.value = key;
  const { live } = SCENES[key];
  if (!live) return show(real.matches, real.counts);
  cast ||= pickCast();
  const there = live.filter(([name]) => cast[name]);
  show(there.map(([name]) => cast[name]), Object.fromEntries(there.map(([name, viewers]) => [`twitch:teste_${name.toLowerCase()}`, viewers])));
}

watch([() => gamesStore.runningMatches, counts], ([matches, viewers]) => {
  if (toRaw(matches) !== shown?.matches) real.matches = toRaw(matches);
  if (toRaw(viewers) !== shown?.viewers) real.counts = toRaw(viewers);
  if (SCENES[scene.value].live && (toRaw(matches) !== shown.matches || toRaw(viewers) !== shown.viewers)) show(shown.matches, shown.viewers);
});
onBeforeUnmount(() => show(real.matches, real.counts));
</script>

<style scoped>
.demo {
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 1000;
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 250px;
  padding: 14px;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 10px 40px rgb(0 0 0 / 40%);
  color: #040c2d;
  font: 13px/1.4 var(--brj-font);
}

.demo button {
  padding: 7px 10px;
  border: 1px solid #c8ccd8;
  border-radius: 8px;
  text-align: left;
}

.demo button.on {
  border-color: #002776;
  background: #002776;
  color: #fff;
}

.demo p {
  min-height: 54px;
  margin: 4px 0 0;
}
</style>
