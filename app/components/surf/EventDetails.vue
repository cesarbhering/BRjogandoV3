<!-- A surf event, whole: its dates and place, the day's call, one sentence on the Brazilians, their path round by round
     and every heat. On the event's page (pages/surfe/[key].vue) and in the modal over any page (SurfEventModalHost),
     where the site also has the event's chat, as UFC's modal: beside the column, or on phones after "where to watch",
     with a layer over the modal. No chat on the page (indexed chat would need moderation) or in the app.
     Data: /api/surf/<key> (server/surf/surf.js, read from worldsurfleague.com, credited at the end). -->
<template>
  <div class="surf-page" :class="{ mobile, 'has-chat': hasChat }">
    <header class="hero">
      <div class="hero-inner">
        <nav v-if="page" class="crumbs" :aria-label="$t('matchPage.breadcrumb')">
          <NuxtLinkLocale to="/">{{ $t("nav.home") }}</NuxtLinkLocale>
          <span aria-hidden="true">›</span>
          <span>{{ $t("surf.sport") }}</span>
        </nav>
        <p class="kicker">{{ $t("surf.tour") }}<template v-if="event.stop"> · {{ $t("surf.stop", { n: event.stop }) }}</template></p>
        <h1>{{ event.name }}</h1>
        <p class="facts">
          <span>{{ event.location }}</span>
          <span>{{ range(event.start, event.end) }}</span>
          <span v-if="event.state === 'live' && event.call?.status" class="call" :class="`is-${callKey}`">{{ callText }}</span>
          <span v-if="nextCall">{{ $t("surf.nextCall", { time: nextCall }) }}</span>
          <span v-if="event.state === 'over'" class="call">{{ $t("surf.call.completed") }}</span>
        </p>
        <p class="answer">{{ answer(event) }}</p>
      </div>
    </header>

    <div class="body">
      <div class="column">
      <SurfWatch :event="event" class="watch-block" />

      <!-- Each Brazilian's way through the draw, one column per round. -->
      <section v-if="paths.length" class="panel" aria-labelledby="path-title">
        <h2 id="path-title">{{ $t("surf.path") }}</h2>
        <div class="path-wrap">
          <table class="path">
            <thead>
              <tr>
                <th scope="col">{{ $t("surf.brazilians") }}</th>
                <th v-for="round in pathRounds" :key="round" scope="col">{{ roundName(round) }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in paths" :key="p.division + p.name">
                <th scope="row">
                  <SurfSurfers :list="[{ name: p.name, country: p.country }]" />
                  <span v-if="isWomen(p.division)" class="division">{{ $t("surf.women") }}</span>
                </th>
                <td v-for="round in pathRounds" :key="round">
                  <template v-for="step in p.steps.filter((s) => s.round === round)" :key="step.heat">
                    <span class="step" :class="stepClass(step)">
                      <strong>{{ stepText(step) }}</strong>
                      <span class="against">× <SurfSurfers :list="step.opponents" /></span>
                    </span>
                  </template>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="panel" aria-labelledby="heats-title">
        <div class="heats-head">
          <h2 id="heats-title">{{ $t("surf.heats") }}</h2>
          <div v-if="divisions.length > 1" class="switch" role="group" :aria-label="$t('surf.heats')">
            <button v-for="d in divisions" :key="d.id" type="button" :class="{ on: d.id === divisionId }" :aria-pressed="d.id === divisionId" @click="divisionId = d.id">
              {{ isWomen(d.name) ? $t("surf.women") : $t("surf.men") }}
            </button>
          </div>
          <label class="only">
            <input v-model="onlyBrazilian" type="checkbox" />
            {{ $t("surf.onlyBrazilian") }}
          </label>
        </div>

        <p v-if="!division || !division.heats.length" class="muted">{{ $t("surf.noHeats") }}</p>
        <v-expand-transition group>
          <div v-for="round in shownRounds" :key="round.name" class="round">
            <h3>{{ roundName(round.name) }}</h3>
            <ol class="heats">
              <li v-for="heat in round.heats" :key="heat.id" class="heat" :class="`is-${heat.state}`">
                <div class="heat-top">
                  <span class="heat-number">{{ $t("surf.heat", { n: heat.number }) }}</span>
                  <span class="heat-state" :class="`is-${heat.state}`">{{ stateText(heat.state) }}</span>
                </div>
                <div v-for="(surfer, i) in heat.surfers" :key="i" class="surfer-row" :class="{ won: surfer.result === 'won', out: surfer.result === 'out' }">
                  <SurfSurfers :list="[surfer]" highlight />
                  <span class="waves">
                    <span v-for="(w, j) in surfer.waves" :key="j" class="wave">{{ w.toFixed(2) }}</span>
                  </span>
                  <strong class="total">{{ surfer.score != null ? surfer.score.toFixed(2) : "–" }}</strong>
                  <span class="result">{{ surfer.result ? $t(`surf.result.${surfer.result}`) : "" }}</span>
                </div>
              </li>
            </ol>
          </div>
        </v-expand-transition>
      </section>

      <p class="muted credit">
        {{ $t("surf.source") }}
        <a v-if="event.source" :href="event.source" target="_blank" rel="noopener">{{ $t("surf.sourceName") }}</a>
        <template v-else>{{ $t("surf.sourceName") }}</template>
      </p>
      </div>

      <aside v-if="hasChat" class="chat" :aria-label="$t('surf.chat')">
        <header class="chat-head">
          <span>{{ $t("surf.chat") }}</span>
          <button v-if="!mobile && !chatDetached" type="button" class="chat-button" :title="$t('chat.detach')" :aria-label="$t('chat.detach')" @click="detach(room)">
            <v-icon size="16">mdi-open-in-new</v-icon>
          </button>
          <button v-if="mobile && !chatOver" type="button" class="chat-button" :title="$t('chat.expand')" :aria-label="$t('chat.expand')" @click="chatOver = true">
            <v-icon size="16">mdi-arrow-expand</v-icon>
          </button>
        </header>
        <div v-if="chatDetached" class="chat-away">
          <v-icon size="28">mdi-dock-window</v-icon>
          <p>{{ $t("chat.detachedHere") }}</p>
          <button type="button" @click="bringBack(room)">{{ $t("chat.bringBack") }}</button>
        </div>
        <div v-else-if="chatOver" class="chat-away">
          <v-icon size="28">mdi-arrow-expand</v-icon>
          <p>{{ $t("chat.overModal") }}</p>
          <button type="button" @click="chatOver = false">{{ $t("chat.bringBack") }}</button>
        </div>
        <ChatRoom v-else :room="room" :fit="mobile" class="chat-room-slot" />
      </aside>
    </div>

    <!-- Phones: the chat as a layer over the modal, as in the match and UFC modals. -->
    <v-dialog v-if="hasChat && mobile" v-model="chatOver" class="chat-layer-dialog" transition="dialog-bottom-transition">
      <section class="chat chat-layer" :aria-label="$t('surf.chat')">
        <header class="chat-head">
          <span>{{ $t("surf.chat") }}</span>
          <button type="button" class="chat-button" :title="$t('chat.close')" :aria-label="$t('chat.close')" @click="chatOver = false">
            <v-icon size="18">mdi-close</v-icon>
          </button>
        </header>
        <ChatRoom :room="room" class="chat-room-slot" />
      </section>
    </v-dialog>
  </div>
</template>

<script setup>
import { useDisplay } from "vuetify";
import { brazilianPaths, isBrazilian, surfRoom, surfRoundName, surfRoundRank } from "#shared/utils/surf";
import { translateRound } from "#shared/utils/rounds";

const props = defineProps({
  event: { type: Object, required: true }, // /api/surf/<key>
  page: { type: Boolean, default: false }, // on its own page (breadcrumbs), not in the modal
});
const event = computed(() => props.event);

const { t, locale } = useI18n();
const { timeZone, initialNow } = useClientTime();
const { range } = useSurfDates();
const answer = useSurfAnswer();

// ---- Chat (the modal, on the site) ---------------------------------------------------------
const { mobile } = useDisplay();
const hasChat = computed(() => !isApp && !props.page);
const room = computed(() => surfRoom(event.value.key));
const { isDetached, detach, bringBack } = useChatWindow();
const chatDetached = computed(() => isDetached(room.value));
const chatOver = ref(false);
// A window made wider has no layer: the chat goes back beside the column.
watch(mobile, (is) => !is && (chatOver.value = false));

const isWomen = (name) => /women/i.test(name || "");
const roundName = (name) => translateRound(surfRoundName(name), locale.value);

// ---- The Brazilians' path ------------------------------------------------------------------
const paths = computed(() => brazilianPaths(event.value));
const pathRounds = computed(() => [...new Set(paths.value.flatMap((p) => p.steps.map((s) => s.round)))].sort((a, b) => surfRoundRank(a) - surfRoundRank(b)));
const stepClass = (step) => (step.state === "live" ? "live" : step.result === "out" ? "out" : step.result ? "through" : "next");
const stepText = (step) => {
  if (step.state === "live") return t("surf.state.live");
  if (step.result) return `${t(`surf.result.${step.result}`)}${step.score != null ? ` ${step.score.toFixed(2)}` : ""}`;
  return t("surf.heat", { n: step.heat });
};

// ---- Heats -----------------------------------------------------------------------------------
const divisions = computed(() => event.value.divisions.filter((d) => d.heats.length));
const divisionId = ref(null);
const division = computed(() => divisions.value.find((d) => d.id === divisionId.value) || divisions.value[0] || null);
const onlyBrazilian = ref(true);
const shownRounds = computed(() => {
  if (!division.value) return [];
  const rounds = new Map();
  for (const heat of [...division.value.heats].sort((a, b) => surfRoundRank(a.round) - surfRoundRank(b.round) || a.number - b.number)) {
    if (onlyBrazilian.value && !heat.surfers.some(isBrazilian)) continue;
    if (!rounds.has(heat.round)) rounds.set(heat.round, { name: heat.round, heats: [] });
    rounds.get(heat.round).heats.push(heat);
  }
  return [...rounds.values()];
});
const stateText = (state) => (["live", "upcoming", "over"].includes(state) ? t(`surf.state.${state}`) : state);

// ---- The call ---------------------------------------------------------------------------------
const callKey = computed(() => String(event.value.call?.status || "").toLowerCase().replace(/[^a-z]/g, ""));
const callText = computed(() => (["on", "off", "standby", "completed"].includes(callKey.value) ? t(`surf.call.${callKey.value}`) : event.value.call.status));
const nextCall = computed(() => {
  const when = Date.parse(event.value.call?.next || "");
  if (event.value.state !== "live" || !when || when < initialNow()) return null;
  return new Date(when).toLocaleString(locale.value, { timeZone: timeZone.value, weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
});
</script>

<style lang="scss" scoped>
.surf-page {
  min-height: 60vh;
  background: var(--brj-cold-gray);
  font-family: var(--brj-font);
  color: var(--brj-black-piano);
}

/* The sea, in the site's dark blue. */
.hero {
  background: linear-gradient(120deg, var(--brj-alt-blue), #0a6f96);
  color: var(--brj-white);
}

.hero-inner,
.body {
  max-width: 1180px;
  margin: 0 auto;
  padding: 24px 16px;
}

/* ---- With the chat (the modal, on the site) ---- */
.column {
  min-width: 0;
}

.has-chat .body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 20px;
  align-items: start;
  max-width: none;
}

/* Phones: the chat right after "where to watch", as in the match and UFC modals. */
.has-chat.mobile {
  .body {
    display: flex;
    flex-direction: column;
    gap: 0;
    align-items: stretch;
  }

  .column {
    display: contents;

    > * {
      order: 3;
    }

    > .watch-block {
      order: 1;
    }
  }

  .body > .chat {
    --chat-fit-max: 60dvh;
    position: static;
    order: 2;
    height: auto;
    margin-bottom: 18px;

    /* The modal's X passes over this header: "expand" stays out from under it. */
    > .chat-head {
      padding-right: 44px;
    }
  }
}

.chat {
  position: sticky;
  top: 64px; /* under the modal's X */
  display: flex;
  flex-direction: column;
  min-width: 0;
  height: min(600px, calc(100dvh - 136px)); /* the dialog's margins (48), the top (64) and the body's padding (24) */
  overflow: hidden;
  border-radius: var(--brj-radius-lg);
  background: var(--brj-white);
  box-shadow: var(--brj-shadow);
  color: var(--brj-black-piano);
  font-family: var(--brj-font);
}

.chat-head {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  min-height: 50px;
  padding: 8px 10px 8px 16px;
  background: linear-gradient(120deg, var(--brj-alt-blue), #0a6f96);
  color: var(--brj-white);
  font-weight: var(--brj-weight-bold);
}

.chat-button {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: rgb(255 255 255 / 16%);
  color: inherit;

  &:hover,
  &:focus-visible {
    background: rgb(255 255 255 / 28%);
  }
}

.chat-room-slot {
  flex: 1;
  min-height: 0;
}

.chat-away {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  align-items: center;
  justify-content: center;
  padding: 16px;
  text-align: center;

  p {
    margin: 0;
  }

  button {
    color: inherit;
    font-weight: var(--brj-weight-bold);
    text-decoration: underline;
  }
}

.chat-layer-dialog :deep(.v-overlay__content) {
  width: calc(100vw - 16px) !important;
  max-width: none !important;
  height: calc(100dvh - 16px) !important;
  max-height: none !important;
  margin: 8px !important;
}

.chat.chat-layer {
  position: relative;
  top: auto;
  height: 100%;
  border-radius: 18px;
}

.crumbs {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
  font-size: var(--brj-text-small);

  a {
    color: inherit;
    opacity: 0.85;
  }
}

.kicker {
  margin: 0;
  color: #9be4ff;
  font-size: 13px;
  font-weight: var(--brj-weight-bold);
}

h1 {
  margin: 2px 0 8px;
  font-size: var(--brj-text-h1);
  line-height: 1.15;
}

.facts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  align-items: center;
  margin: 0;
  font-size: 14px;
}

.call {
  padding: 2px 12px;
  border-radius: var(--brj-radius-pill);
  background: rgb(255 255 255 / 16%);
  font-weight: var(--brj-weight-black);

  &.is-on {
    background: var(--brj-alt-green);
    color: var(--brj-alt-blue);
  }
}

.answer {
  max-width: 780px;
  margin: 14px 0 0;
  font-size: 15px;
  line-height: 1.5;
}

.panel {
  margin-bottom: 18px;
  padding: 18px;
  border-radius: var(--brj-radius-lg);
  background: var(--brj-white);
  box-shadow: var(--brj-shadow);

  h2 {
    margin: 0 0 12px;
    font-size: var(--brj-text-h2);
  }
}

.muted {
  color: var(--brj-smoke);
  font-size: 14px;
}

.path-wrap {
  overflow-x: auto;
}

.path {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;

  th,
  td {
    padding: 8px 8px;
    border-bottom: 1px solid var(--brj-fog);
    text-align: left;
    vertical-align: top;
  }

  thead th {
    color: var(--brj-smoke);
    font-size: 12px;
    font-weight: var(--brj-weight-regular);
    white-space: nowrap;
  }

  tbody th {
    min-width: 150px;
    font-weight: var(--brj-weight-bold);
  }
}

.division {
  display: block;
  color: var(--brj-smoke);
  font-size: 11px;
  font-weight: var(--brj-weight-regular);
}

.step {
  display: inline-flex;
  flex-direction: column;
  gap: 2px;
  min-width: 140px;
  padding: 6px 10px;
  border-radius: var(--brj-radius-md);
  background: var(--brj-cold-gray);

  &.live {
    background: #ffe3e6;
    color: #a3001a;
  }

  &.through {
    background: color-mix(in srgb, var(--brj-flag-green) 14%, transparent);
  }

  &.next {
    background: color-mix(in srgb, #0a9bc7 14%, transparent);
  }

  &.out {
    opacity: 0.6;
  }
}

.against {
  display: flex;
  gap: 4px;
  align-items: center;
  font-size: 12px;
}

.heats-head {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 16px;
  align-items: center;
  margin-bottom: 8px;

  h2 {
    margin: 0;
  }
}

.switch {
  display: flex;
  gap: 6px;

  button {
    min-height: 36px;
    padding: 4px 14px;
    border: 1px solid var(--brj-fog);
    border-radius: var(--brj-radius-pill);
    background: none;
    color: inherit;
    font: inherit;
    font-size: 13px;
  }

  .on {
    border-color: var(--brj-alt-blue);
    background: var(--brj-alt-blue);
    color: var(--brj-white);
  }
}

.only {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  margin-left: auto;
  font-size: 14px;
}

.round h3 {
  margin: 16px 0 8px;
  color: var(--brj-smoke);
  font-size: 13px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.heats {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.heat {
  padding: 10px 12px;
  border: 1px solid var(--brj-fog);
  border-radius: var(--brj-radius-md);

  &.is-live {
    border-color: #d4001a;
  }
}

.heat-top {
  display: flex;
  justify-content: space-between;
  margin-bottom: 4px;
  font-size: 12px;
}

.heat-number {
  color: var(--brj-smoke);
  font-weight: var(--brj-weight-bold);
}

.heat-state.is-live {
  color: #d4001a;
  font-weight: var(--brj-weight-bold);
}

.surfer-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto 64px;
  gap: 8px;
  align-items: center;
  padding: 5px 0;
  font-size: 14px;

  &.out {
    opacity: 0.6;
  }
}

.waves {
  display: flex;
  gap: 3px;
}

.wave {
  padding: 0 5px;
  border-radius: 4px;
  background: var(--brj-cold-gray);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.total {
  min-width: 44px;
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.result {
  color: var(--brj-smoke);
  font-size: 12px;
  text-align: right;
}

.won .result {
  color: var(--brj-flag-green);
  font-weight: var(--brj-weight-bold);
}

.credit {
  margin: 0;

  a {
    color: inherit;
  }
}

@media (max-width: 700px) {
  .only {
    margin-left: 0;
  }

  .heats {
    grid-template-columns: minmax(0, 1fr);
  }

  .surfer-row {
    grid-template-columns: minmax(0, 1fr) auto 56px;
  }

  .waves {
    display: none;
  }
}

[data-theme="dark"] {
  .surf-page {
    background: none;
    color: var(--brj-white);
  }

  .panel {
    background: #151b2e;
  }

  .chat {
    background: #151b2e;
    color: var(--brj-white);
  }

  .step,
  .wave {
    background: #20283f;
  }
}
</style>
