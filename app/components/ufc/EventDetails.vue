<template>
  <!-- A UFC event as an Arena (option 2, owner 2026-12-16), like the match modal: a scoreboard with the chosen bout, the
       event as a lower third, every section in one column and the event's chat beside it. Tapping a bout puts it on
       the scoreboard. The scoreboard is always the night's; the rest follows the theme, as the chat does.
       In the modal (EventModalHost) or, with "page", on /ufc/<key>: the whole page scrolls, and the chat is a button
       to the modal, as on match pages (indexed chat would need moderation). -->
  <article class="ufc-arena" :class="{ mobile, 'is-page': page }">
    <div v-if="!page" class="bar">
      <button type="button" class="round" :title="$t('match.share')" :aria-label="$t('match.share')" @click="share">
        <v-icon size="20">mdi-share-variant</v-icon>
      </button>
      <button type="button" class="round" :title="$t('ufc.close')" :aria-label="$t('ufc.close')" @click="emit('close')">
        <v-icon size="22">mdi-close</v-icon>
      </button>
    </div>

    <div ref="scroller" class="arena-scroll">
      <header v-if="page" class="page-head">
        <nav class="crumbs" :aria-label="$t('matchPage.breadcrumb')">
          <NuxtLinkLocale to="/">{{ $t("nav.home") }}</NuxtLinkLocale>
          <span aria-hidden="true">›</span>
          <NuxtLinkLocale to="/ufc">UFC</NuxtLinkLocale>
        </nav>
        <h1>{{ title(event) }}</h1>
        <p class="answer">{{ answer(event) }}</p>
      </header>

      <p v-if="event.demo" class="demo-note">{{ $t("ufc.demo") }}</p>

      <section v-if="shown" ref="board" class="scoreboard" :class="{ same: isDerby(shown) }" aria-live="polite">
        <div v-for="(corner, index) in corners" :key="index" class="corner" :class="[`corner-${index}`, { lost: shown.winner === 1 - index }]">
          <img v-if="corner.country" class="corner-flag" :src="flagUrl(corner.country)" :alt="ufcCountry(corner.country, locale)" />
          <span class="first">{{ corner.first }}</span>
          <span class="last">{{ corner.last }}</span>
          <span v-if="shown.winner === index" class="pill win">{{ $t("ufc.result.winner") }}</span>
          <span v-else-if="corner.champion" class="pill belt">{{ $t("ufc.champion") }}</span>
        </div>
        <div class="center">
          <span v-if="event.state === 'live'" class="pill live"><span class="dot" aria-hidden="true" />{{ $t("ufc.state.live") }}</span>
          <span v-else class="pill">{{ event.state === "over" ? $t("ufc.state.over") : day(event) }}</span>
          <span class="vs">VS</span>
          <span class="pill" :class="{ belt: shown.title }">{{ label(event, shown) }}</span>
          <span v-if="shown.winner != null" class="how">{{ how }}</span>
        </div>
      </section>

      <p class="lower-third">
        <strong>{{ title(event) }}</strong>
        <span v-if="place(event)">{{ place(event) }}</span>
        <span v-for="item in times(event)" :key="item.key">{{ item.label }} <time :datetime="item.iso">{{ item.time }}</time></span>
        <span v-if="!event.startsAt">{{ $t("ufc.timeSoon") }}</span>
      </p>

      <div class="body" :class="{ 'no-chat': isApp }">
        <div class="column">
          <ModalsMatchSection v-if="event.state !== 'over'" class="block first-block" :title="$t('ufc.watch.title')">
            <div class="watch">
              <p class="muted">{{ $t("ufc.watch.note") }}</p>
              <a class="watch-button" :href="watch.url" target="_blank" rel="noopener"><FaIcon name="play" />{{ $t("ufc.watch.open", { name: watch.name }) }}</a>
            </div>
          </ModalsMatchSection>

          <ModalsMatchSection v-for="group in groups" :key="group.key" class="block bouts-block" :title="group.title">
            <ul class="bouts">
              <li v-for="bout in group.bouts" :key="bout.id">
                <button type="button" class="pick" :class="{ on: bout.id === shown?.id }" :aria-pressed="bout.id === shown?.id" @click="choose(bout)">
                  <UfcFighter :side="bout.sides[0]" :lost="bout.winner === 1" />
                  <span class="pick-center">
                    <strong v-if="result(bout) || bout.title || bout.id === event.mainId">{{ result(bout) || label(event, bout) }}</strong>
                    <span>{{ weight(bout) }}</span>
                  </span>
                  <UfcFighter :side="bout.sides[1]" :lost="bout.winner === 0" flip />
                </button>
              </li>
            </ul>
          </ModalsMatchSection>

          <button v-if="page" type="button" class="open-chat" @click="open(event.key, shown?.id)">{{ $t("ufc.openChat") }}</button>

          <!-- Wikipedia's licence asks for the link to the article, the licence and that it was adapted. -->
          <p class="muted credit">
            {{ $t("ufc.cardFrom") }}
            <a :href="event.source" target="_blank" rel="noopener">Wikipedia</a>
            (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener license">CC BY-SA 4.0</a>).
            <template v-if="event.startsAt">{{ $t("ufc.timesFrom") }} <a href="https://www.ufcalendar.com" target="_blank" rel="noopener">UFCalendar</a>.</template>
            {{ $t("ufc.mayChange") }}
          </p>
        </div>

        <!-- No chat in the phone app: no visitors' content there (MOBILE.md). -->
        <aside v-if="!page && !isApp" class="chat" :aria-label="$t('ufc.chat')">
          <header class="chat-head">
            <span>{{ $t("ufc.chat") }}</span>
            <button v-if="!mobile && !chatDetached" type="button" class="round small" :title="$t('chat.detach')" :aria-label="$t('chat.detach')" @click="detach(room)">
              <v-icon size="16">mdi-open-in-new</v-icon>
            </button>
            <button v-if="mobile && !chatOver" type="button" class="round small" :title="$t('chat.expand')" :aria-label="$t('chat.expand')" @click="chatOver = true">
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
    </div>

    <!-- Phones: the chat as a layer over the modal, as in the match modal. -->
    <v-dialog v-if="mobile && !page && !isApp" v-model="chatOver" class="chat-layer-dialog" transition="dialog-bottom-transition">
      <section class="ufc-arena chat-layer" :aria-label="$t('ufc.chat')">
        <header class="chat-head">
          <span>{{ $t("ufc.chat") }}</span>
          <button type="button" class="round small" :title="$t('chat.close')" :aria-label="$t('chat.close')" @click="chatOver = false">
            <v-icon size="18">mdi-close</v-icon>
          </button>
        </header>
        <ChatRoom :room="room" class="chat-room-slot" />
      </section>
    </v-dialog>
  </article>
</template>

<script setup>
import { useDisplay } from "vuetify";
import { flagUrl } from "#shared/utils/countries";
import { hasBrazilian, isDerby, isSettled, splitName, ufcCountry, ufcEventPath, ufcRoom } from "#shared/utils/ufc";

const props = defineProps({
  event: { type: Object, required: true }, // /api/ufc/<key>
  page: { type: Boolean, default: false },
});
const emit = defineEmits(["close"]);

const { t, locale } = useI18n();
const { mobile } = useDisplay();
const { open, ufcPath, bout: asked } = useUfcModal();
const { day, times, result, label, title, place, weight, watch, answer } = useUfcText();

// ---- The bout on the scoreboard --------------------------------------------------------------
// The one chosen; else the first Brazilian still to fight (the card is by importance), else the first Brazilian.
const chosen = ref(props.page ? null : asked.value);
const brazilians = computed(() => props.event.bouts.filter(hasBrazilian));
const shown = computed(
  () => props.event.bouts.find((b) => b.id === chosen.value) || brazilians.value.find((b) => !isSettled(b)) || brazilians.value[0] || props.event.bouts[0]
);
const corners = computed(() => shown.value.sides.map((side) => ({ ...side, ...splitName(side.name) })));
const how = computed(() => {
  const bout = shown.value;
  const round = bout.round ? t("ufc.round", { n: bout.round }) : null;
  return [bout.method, round, bout.time].filter(Boolean).join(" · ");
});

const scroller = ref(null);
const board = ref(null);
function choose(bout) {
  chosen.value = bout.id;
  if (props.page) board.value?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  else scroller.value?.scrollTo({ top: 0, behavior: "smooth" });
}

const groups = computed(() =>
  [
    { key: "brazilians", title: t("ufc.withBrazilians"), bouts: brazilians.value },
    { key: "rest", title: t("ufc.restOfCard"), bouts: props.event.bouts.filter((b) => !hasBrazilian(b)) },
  ].filter((group) => group.bouts.length)
);

// ---- Chat and share --------------------------------------------------------------------------
const room = computed(() => ufcRoom(props.event.id));
const { isDetached, detach, bringBack } = useChatWindow();
const chatDetached = computed(() => isDetached(room.value));
const chatOver = ref(false);

const { show } = useToast();
const { siteUrl } = useRuntimeConfig().public;
async function share() {
  // In the app the page's own address is the phone's (https://localhost): the link is the site's.
  const url = isApp
    ? `${siteUrl}${locale.value === "en" ? "/en" : ""}${ufcEventPath(props.event.key)}`
    : `${window.location.origin}${ufcPath(props.event.key)}`;
  if (__BRJ_APP__) {
    // The phone's own share sheet, as for matches (useMatchDetails).
    const { Share } = await import("@capacitor/share");
    if ((await Share.canShare()).value) return Share.share({ url, title: title(props.event) }).catch(() => {});
  }
  try {
    await navigator.clipboard.writeText(url);
    show(t("match.linkCopiedToast"), { icon: "mdi-check-circle" });
  } catch {
    window.prompt(t("match.share"), url);
  }
}
</script>

<style lang="scss" scoped>
/* The match modal's palette (MatchSection reads it). */
.ufc-arena {
  --a-bg: #f3f5fa;
  --a-panel: #ffffff;
  --a-tile: rgb(11 21 48 / 4%);
  --a-tile-hover: rgb(11 21 48 / 8%);
  --a-line: rgb(11 21 48 / 12%);
  --a-text: #0b1530;
  --a-muted: #5b6582;
  --a-blue: var(--brj-flag-blue);
  --a-good: #00702a;
  --a-display: "Saira Condensed", "Poppins", sans-serif;

  position: relative;
  display: flex;
  flex-direction: column;
  height: min(92dvh, 900px);
  overflow: hidden;
  border-radius: 18px;
  background: var(--a-bg);
  color: var(--a-text);
  font-family: var(--brj-font);

  &.mobile {
    height: 100dvh;
    border-radius: 0;
  }

  &.is-page {
    height: auto;
    overflow: visible;
    border-radius: 0;
  }
}

[data-theme="dark"] .ufc-arena {
  --a-bg: #05070f;
  --a-panel: #0b1022;
  --a-tile: rgb(255 255 255 / 4%);
  --a-tile-hover: rgb(255 255 255 / 9%);
  --a-line: rgb(255 255 255 / 12%);
  --a-text: #eef2ff;
  --a-muted: #98a2c0;
  --a-blue: #6f9dff;
  --a-good: var(--brj-alt-green);
}

.arena-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;

  .is-page & {
    width: 100%;
    max-width: 1100px;
    margin: 0 auto;
    padding-bottom: 24px;
    overflow: visible;
  }

  .mobile:not(.is-page) & {
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }
}

.muted {
  margin: 0;
  color: var(--a-muted);
  font-size: 13px;
}

/* ---- Top bar and the page's head ---- */
.bar {
  position: absolute;
  top: 10px;
  right: 14px;
  z-index: 3;
  display: flex;
  gap: 4px;
}

.round {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border: 0;
  border-radius: 50%;
  background: rgb(0 0 0 / 45%);
  color: var(--brj-white);
  cursor: pointer;

  .v-icon {
    color: inherit;
  }

  &:hover,
  &:focus-visible {
    background: rgb(0 0 0 / 70%);
  }

  &.small {
    width: 30px;
    height: 30px;
    background: var(--a-tile);
    color: var(--a-text);
  }
}

.page-head {
  padding: 20px 20px 16px;

  h1 {
    margin: 4px 0 6px;
    font-size: var(--brj-text-h1);
    line-height: 1.2;
  }
}

.crumbs {
  display: flex;
  gap: 8px;
  color: var(--a-muted);
  font-size: var(--brj-text-small);

  a {
    color: inherit;
  }
}

.answer {
  max-width: 780px;
  margin: 0;
  font-size: 15px;
  line-height: 1.5;
}

.demo-note {
  margin: 0;
  padding: 16px 104px 14px 16px; /* clear of the buttons */
  background: var(--brj-alt-yellow);
  color: var(--brj-alt-blue);
  font-size: 12px;
  font-weight: var(--brj-weight-bold);
  text-align: center;
}

/* ---- Scoreboard: Brazil's green against red, or green on both sides ---- */
.scoreboard {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  gap: 12px;
  align-items: center;
  min-height: 250px;
  padding: 60px 28px 30px;
  background: linear-gradient(100deg, #00642a, var(--brj-alt-blue) 46%, var(--brj-alt-blue) 54%, #85101d);
  color: var(--brj-white);

  &.same {
    background: linear-gradient(100deg, #00642a, var(--brj-alt-blue) 46%, var(--brj-alt-blue) 54%, #00642a);
  }

  .is-page & {
    padding-top: 30px;
  }

  .mobile & {
    gap: 4px;
    min-height: 210px;
    padding-inline: 8px;
  }
}

.corner {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: center;
  min-width: 0;
  text-align: center;
  grid-row: 1;

  &.lost {
    opacity: 0.5;
  }
}

.corner-0 {
  grid-column: 1;
}

.corner-1 {
  grid-column: 3;
}

.corner-flag {
  width: 78px;
  height: 52px;
  border-radius: 4px;
  object-fit: cover;

  .mobile & {
    width: 52px;
    height: 35px;
  }
}

.first {
  font-size: 13px;
}

.last {
  max-width: 100%;
  font-family: var(--a-display);
  font-size: 46px;
  font-weight: 800;
  line-height: 1;
  overflow-wrap: anywhere;
  text-transform: uppercase;

  .mobile & {
    font-size: clamp(19px, 6.4vw, 34px);
  }
}

.center {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: center;
  grid-column: 2;
  grid-row: 1;
  max-width: 220px;
  text-align: center;

  .mobile & {
    max-width: 104px;
  }
}

.vs {
  color: var(--brj-flag-yellow);
  font-family: var(--a-display);
  font-size: 46px;
  font-weight: 800;
  line-height: 1;
}

.how {
  font-size: 11px;
  line-height: 1.3;
  opacity: 0.85;
}

.pill {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  justify-content: center;
  padding: 2px 11px;
  border-radius: var(--brj-radius-pill);
  background: rgb(255 255 255 / 16%);
  font-size: 12px;
  font-weight: var(--brj-weight-bold);
  line-height: 1.5;

  &.live {
    background: #d4001a;
  }

  &.belt {
    background: var(--brj-flag-yellow);
    color: var(--brj-alt-blue);
  }

  &.win {
    background: var(--brj-alt-green);
    color: var(--brj-alt-blue);
  }
}

.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}

.lower-third {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 14px;
  justify-content: center;
  margin: 0;
  padding: 9px 12px;
  background: var(--brj-flag-yellow);
  color: var(--brj-alt-blue);
  font-size: 12px;
  text-align: center;
}

/* ---- Body ---- */
.body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 20px;
  align-items: start;
  padding: 20px;

  .is-page &,
  &.no-chat {
    grid-template-columns: minmax(0, 1fr);
  }

  .mobile & {
    display: flex;
    flex-direction: column;
    gap: 26px;
    align-items: stretch;
    padding: 14px 12px;
  }
}

.column {
  display: flex;
  flex-direction: column;
  gap: 26px;
  min-width: 0;
}

/* Phones: the chat right after "where to watch", as in the match modal. */
.mobile:not(.is-page) .column {
  display: contents;

  > * {
    order: 3;
  }

  > .first-block {
    order: 1;
  }
}

.block {
  min-width: 0;
}

.watch {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 16px;
  align-items: center;
  justify-content: space-between;
}

.watch-button,
.open-chat {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  justify-content: center;
  padding: 9px 18px;
  border: 0;
  border-radius: var(--brj-radius-pill);
  background: var(--brj-flag-yellow);
  color: var(--brj-alt-blue);
  font: inherit;
  font-size: 14px;
  font-weight: var(--brj-weight-bold);
  text-decoration: none;
  cursor: pointer;

  &:hover {
    background: var(--brj-alt-yellow);
  }
}

.open-chat {
  align-self: flex-start;
}

.bouts {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.pick {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 124px minmax(0, 1fr);
  gap: 7px;
  align-items: center;
  width: 100%;
  padding: 9px 10px;
  border: 1px solid var(--a-line);
  border-radius: 10px;
  background: var(--a-tile);
  color: inherit;
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;

  > :last-child {
    justify-self: end;
  }

  &:hover {
    background: var(--a-tile-hover);
  }

  &.on {
    border-color: var(--brj-alt-yellow);
    box-shadow: inset 0 0 0 1px var(--brj-alt-yellow);
  }

  .mobile & {
    grid-template-columns: minmax(0, 1fr) 72px minmax(0, 1fr);
    gap: 4px;
    padding: 9px 6px;
    font-size: 12px;
  }
}

.pick-center {
  display: flex;
  flex-direction: column;
  color: var(--a-muted);
  font-size: 10.5px;
  line-height: 1.3;
  text-align: center;

  strong {
    color: var(--a-good);
  }
}

.credit {
  font-size: 11px;

  a {
    color: inherit;
  }
}

/* ---- Chat ---- */
.chat {
  position: sticky;
  top: 12px;
  display: flex;
  flex-direction: column;
  height: min(600px, calc(min(92dvh, 900px) - 40px));
  overflow: hidden;
  border-radius: 14px;
  background: var(--a-panel);
  box-shadow: inset 0 0 0 1px var(--a-line);

  .mobile & {
    --chat-fit-max: 60dvh;
    position: static;
    order: 2;
    height: auto;
  }
}

.chat-head {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  min-height: 50px;
  padding: 10px 10px 10px 14px;
  border-bottom: 1px solid var(--a-line);
  font-family: var(--a-display);
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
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
  color: var(--a-muted);
  text-align: center;

  p {
    margin: 0;
  }

  button {
    border: 0;
    background: none;
    color: var(--a-blue);
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }
}

.chat-layer-dialog :deep(.v-overlay__content) {
  width: calc(100vw - 16px) !important;
  max-width: none !important;
  height: calc(100dvh - 16px) !important;
  max-height: none !important;
  margin: 8px !important;
}

.chat-layer {
  height: 100%;
  border-radius: 18px;
}
</style>
