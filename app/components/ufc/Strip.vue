<template>
  <!-- The UFC event of the week on the home page (chosen 2026-12-16 among three mock-ups): on larger screens "Brazil
       tonight" (option C: every Brazilian, a Brazil x World score once it's on), on phones the surf strip's shape
       (option A). Both say where it happens (owner). Both are in the HTML and CSS shows one, so nothing jumps after
       hydration. The whole strip is a link to the event's page; a plain click opens the modal. "Watch" and the
       fights' chips are that link's siblings, above it. Data: useUfc (server/ufc/ufc.js). -->
  <section class="ufc-strip" :aria-label="$t('ufc.stripLabel')">
    <a class="strip-hit" :href="ufcPath(event.key)" :aria-label="`${title(event)}: ${$t('ufc.seeCard')}`" @click="openFromLink($event, event.key)" />

    <!-- Larger screens: option C -->
    <div class="tonight">
      <div class="top">
        <span class="count">{{ showScore ? `${score.wins}–${score.losses}` : brazilians }}</span>
        <div class="headline">
          <strong class="heading">{{ showScore ? $t("ufc.scoreTitle", { event: event.short }) : $t("ufc.countTitle", { event: event.short }, brazilians) }}</strong>
          <span class="sub">
            <span>{{ day(event) }}</span>
            <span v-for="item in times(event)" :key="item.key">{{ item.label }} {{ item.time }}</span>
            <span v-if="showScore && score.derbies">{{ $t("ufc.derbiesOut", { n: score.derbies }, score.derbies) }}</span>
          </span>
          <span v-if="place(event)" class="sub place"><v-icon size="14" aria-hidden="true">mdi-map-marker-outline</v-icon>{{ place(event) }}</span>
        </div>
        <span v-if="event.demo" class="pill demo" :title="$t('ufc.demo')">DEMO</span>
        <span v-if="event.state === 'live'" class="pill live"><span class="dot" aria-hidden="true" />{{ $t("ufc.state.live") }}</span>
        <span v-else-if="event.state === 'over'" class="pill">{{ $t("ufc.state.over") }}</span>
        <div class="actions">
          <a v-if="event.state !== 'over'" class="button watch-link" :href="watch.url" target="_blank" rel="noopener" :aria-label="$t('ufc.watch.on', { name: watch.name })">
            <FaIcon name="play" />{{ $t("ufc.watch.action") }}
          </a>
          <span class="button see" aria-hidden="true">{{ $t("ufc.seeCard") }}</span>
        </div>
      </div>
      <ul class="chips">
        <li v-for="bout in event.brazilian" :key="bout.id">
          <a class="chip" :class="chipClass(bout)" :href="ufcPath(event.key)" @click="openFromLink($event, event.key, bout.id)">
            <UfcFighter :side="bout.sides[0]" :lost="bout.winner === 1" />
            <span class="versus"><span class="x">×</span><UfcFighter :side="bout.sides[1]" :lost="bout.winner === 0" /></span>
            <span class="chip-note">{{ result(bout) || label(event, bout) }}</span>
          </a>
        </li>
      </ul>
    </div>

    <!-- Phones: option A -->
    <div class="compact">
      <div class="main">
        <span class="sport">{{ $t("ufc.sport") }}</span>
        <strong class="name">{{ title(event) }}</strong>
        <span v-if="place(event)" class="sub place"><v-icon size="14" aria-hidden="true">mdi-map-marker-outline</v-icon>{{ place(event) }}</span>
      </div>
      <div class="when">
        <span v-if="event.demo" class="pill demo" :title="$t('ufc.demo')">DEMO</span>
        <span v-if="event.state === 'live'" class="pill live"><span class="dot" aria-hidden="true" />{{ $t("ufc.state.live") }}</span>
        <span v-else class="pill">{{ event.state === "over" ? $t("ufc.state.over") : day(event) }}</span>
        <span v-for="item in shortTimes" :key="item.key" class="sub">{{ item.label }} {{ item.time }}</span>
      </div>
      <div class="fights">
        <p v-for="bout in compactBouts" :key="bout.id" class="fight">
          <UfcFighter :side="bout.sides[0]" :lost="bout.winner === 1" />
          <span class="x">×</span>
          <UfcFighter :side="bout.sides[1]" :lost="bout.winner === 0" />
          <span v-if="result(bout)" class="chip-note">{{ result(bout) }}</span>
        </p>
        <span v-if="more" class="sub">{{ $t("ufc.more", { n: more }, more) }}</span>
      </div>
      <div class="actions">
        <a v-if="event.state !== 'over'" class="button watch-link" :href="watch.url" target="_blank" rel="noopener" :aria-label="$t('ufc.watch.on', { name: watch.name })">
          <FaIcon name="play" />{{ $t("ufc.watch.action") }}
        </a>
        <span class="button see" aria-hidden="true">{{ $t("ufc.seeCard") }}</span>
      </div>
    </div>
  </section>
</template>

<script setup>
import { brazilScore, isDerby, nextFirst } from "#shared/utils/ufc";

const COMPACT = 2; // bouts on a phone
const props = defineProps({ event: { type: Object, required: true } }); // useUfc().strip

const { ufcPath, openFromLink } = useUfcModal();
const { day, times, result, label, names, title, place, watch } = useUfcText();

const brazilians = computed(() => names(props.event).length);
const score = computed(() => brazilScore(props.event.brazilian));
// Only Brazilians against each other: 0–0 would say nothing, so the count stays.
const showScore = computed(() => props.event.state !== "upcoming" && score.value.counted);
const compactBouts = computed(() => nextFirst(props.event.brazilian).slice(0, COMPACT));
const more = computed(() => Math.max(0, props.event.brazilian.length - COMPACT));
// When it starts and the main card: no room for three times on a phone.
const shortTimes = computed(() => {
  const list = times(props.event);
  return list.length > 2 ? [list[0], list.at(-1)] : list;
});
const chipClass = (bout) => {
  if (bout.winner === 0 || (isDerby(bout) && bout.winner === 1)) return "won";
  return bout.winner === 1 ? "out" : null;
};
</script>

<style lang="scss" scoped>
.ufc-strip {
  position: relative;
  overflow: hidden;
  border-radius: var(--brj-radius-lg);
  background: var(--brj-alt-blue);
  color: var(--brj-white);
  font-family: var(--brj-font);
}

/* Covers the strip: one link, one spoken label; "see the card" is only its look. */
.strip-hit {
  position: absolute;
  inset: 0;
  z-index: 1;
  border-radius: inherit;

  &:focus-visible {
    outline: 2px solid var(--brj-flag-yellow);
    outline-offset: -3px;
  }
}

/* ---- Shared by both ---- */
.sub {
  font-size: 12px;
  opacity: 0.9;
}

.place {
  display: inline-flex;
  gap: 4px;
  align-items: center;

  .v-icon {
    flex-shrink: 0;
  }
}

.pill {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 2px 12px;
  border-radius: var(--brj-radius-pill);
  background: rgb(255 255 255 / 16%);
  font-size: 12px;
  font-weight: var(--brj-weight-bold);
  white-space: nowrap;

  &.live {
    background: #d4001a;
  }

  &.demo {
    background: var(--brj-alt-yellow);
    color: var(--brj-alt-blue);
  }
}

.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.button {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 9px 18px;
  border-radius: var(--brj-radius-pill);
  font-size: 14px;
  font-weight: var(--brj-weight-bold);
  text-decoration: none;
  white-space: nowrap;
}

.watch-link {
  position: relative;
  z-index: 2;
  background: var(--brj-flag-yellow);
  color: var(--brj-alt-blue);

  &:hover {
    background: var(--brj-alt-yellow);
  }

  &:focus-visible {
    outline: 2px solid var(--brj-white);
    outline-offset: 2px;
  }
}

.see {
  background: rgb(255 255 255 / 16%);
}

.ufc-strip:hover .see {
  background: rgb(255 255 255 / 26%);
}

.x {
  opacity: 0.7;
}

.chip-note {
  font-size: 11px;
  opacity: 0.85;
}

/* ---- C: Brazil tonight ---- */
.top {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 22px;
  align-items: center;
  padding: 14px 22px;
  background: linear-gradient(100deg, #00642a, var(--brj-alt-blue) 65%);
}

.count {
  color: var(--brj-flag-yellow);
  font-family: "Saira Condensed", sans-serif;
  font-size: 48px;
  font-weight: 800;
  line-height: 1;
  white-space: nowrap;
}

.headline {
  display: flex;
  flex: 1 1 300px;
  flex-direction: column;
  gap: 2px;
  min-width: 0;

  .sub:not(.place) {
    display: flex;
    flex-wrap: wrap;
    gap: 0 14px;
  }

  .place {
    font-size: 13px;
    font-weight: var(--brj-weight-bold);
  }
}

.heading {
  font-size: 19px;
  font-weight: var(--brj-weight-black);
  line-height: 1.25;
}

.chips {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 8px;
  margin: 0;
  padding: 10px 14px;
  list-style: none;

  li {
    min-width: 0;
    max-width: 420px;
  }
}

.chip {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 3px;
  align-items: flex-start;
  height: 100%;
  padding: 7px 11px;
  border: 1px solid rgb(255 255 255 / 18%);
  border-radius: var(--brj-radius-md);
  color: inherit;
  font-size: 12px;
  text-decoration: none;

  &:hover,
  &:focus-visible {
    border-color: var(--brj-flag-yellow);
  }

  &.won {
    border-color: var(--brj-alt-green);
    background: rgb(4 255 99 / 8%);
  }

  &.out {
    opacity: 0.7;
  }
}

.versus {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  max-width: 100%;
}

/* ---- A: the surf strip's shape ---- */
.compact {
  display: none;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  background: linear-gradient(120deg, var(--brj-alt-blue) 25%, #85101d);
}

.main,
.fights {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: flex-start;
  min-width: 0;
}

.sport {
  color: #ff9aa2;
  font-size: 12px;
  font-weight: var(--brj-weight-bold);
}

.name {
  font-size: 20px;
  font-weight: var(--brj-weight-black);
  line-height: 1.15;
}

.when {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  align-items: center;
}

.fight {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 7px;
  align-items: center;
  max-width: 100%;
  margin: 0;
  font-size: 13px;
}

/* The home page's phone layout (the agenda) starts here too. */
@media (max-width: 700px) {
  .tonight {
    display: none;
  }

  .compact {
    display: flex;
  }
}
</style>
