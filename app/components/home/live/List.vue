<template>
  <!-- Live matches on phones (the carousel stays on larger screens): a compact scoreboard, one row per
       match like a sports ticker, the first LIMIT shown and the rest behind "Show all". Chosen on
       2026-12-11 over swipe cards and a featured card. -->
  <div class="live-list">
    <button v-for="match in shown" :key="match.id" type="button" class="row" :style="{ '--game': view(match).color }" @click="open(match.id)">
      <span class="row-teams">
        <span class="row-side" :class="{ lead: view(match).lead === 0 }">
          <span class="row-logo"><img v-if="view(match).sides[0].image" :src="view(match).sides[0].image" alt="" /></span>
          <span class="row-name">{{ view(match).sides[0].name }}</span>
        </span>
        <span class="row-center">
          <!-- S-tier (the biggest events) above the score, the same tag as the other match cards. -->
          <CardsTierTag :match-info="match" class="row-tier" />
          <span class="row-score">
            <span :class="{ lead: view(match).lead === 0 }">{{ view(match).sides[0].score }}</span>
            <span class="row-sep">–</span>
            <span :class="{ lead: view(match).lead === 1 }">{{ view(match).sides[1].score }}</span>
          </span>
        </span>
        <span class="row-side is-right" :class="{ lead: view(match).lead === 1 }">
          <span class="row-name">{{ view(match).sides[1].name }}</span>
          <span class="row-logo"><img v-if="view(match).sides[1].image" :src="view(match).sides[1].image" alt="" /></span>
        </span>
      </span>
      <span class="row-meta">
        <span class="row-dot" aria-hidden="true" />
        <span class="row-league">{{ view(match).game }} · {{ view(match).league }}</span>
      </span>
    </button>
    <button v-if="matches.length > LIMIT" type="button" class="row-more" @click="expanded = !expanded">
      {{ expanded ? $t("home.showLess") : $t("home.showAllLive", { n: matches.length }) }}
      <v-icon size="18">{{ expanded ? "mdi-chevron-up" : "mdi-chevron-down" }}</v-icon>
    </button>
  </div>
</template>

<script setup>
import { liveView } from "~/utils/liveMatch";

const props = defineProps({ matches: { type: Array, required: true } });
const LIMIT = 4;
const expanded = ref(false);
const shown = computed(() => (expanded.value ? props.matches : props.matches.slice(0, LIMIT)));
const { opponentImage } = useLogos();
const { open } = useMatchModal();
const view = (match) => liveView(match, opponentImage);
</script>

<style lang="scss" scoped>
.live-list {
  display: flex;
  flex-direction: column;
  margin: 0 var(--brj-gutter);
  overflow: hidden;
  border-radius: var(--brj-radius-md);
  background: var(--brj-white);
  box-shadow: 0 6px 18px rgb(4 12 45 / 8%);
  color: var(--brj-alt-blue);
}

.row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 14px 10px;
  border: 0;
  border-left: 4px solid var(--game);
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;

  & + & {
    border-top: 1px solid var(--brj-cold-gray);
  }
}

.row-teams {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  gap: 10px;
  align-items: center;
}

.row-side {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
  font-size: 16px;
  font-weight: var(--brj-weight-bold);
  opacity: 0.75;

  &.lead {
    opacity: 1;
  }

  &.is-right {
    justify-content: flex-end;
  }
}

.row-logo {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  overflow: hidden;

  // max-* against a fixed-size flex box: tall or wide logos stay inside.
  img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }
}

.row-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-center {
  display: flex;
  flex-direction: column;
  gap: 3px;
  align-items: center;
}

.row-tier {
  font-size: 10px;
}

.row-score {
  display: flex;
  gap: 6px;
  align-items: baseline;
  font-size: 20px;
  font-weight: var(--brj-weight-black);
  font-variant-numeric: tabular-nums;

  > span:not(.lead):not(.row-sep) {
    opacity: 0.55;
  }
}

.row-sep {
  opacity: 0.4;
}

.row-meta {
  display: flex;
  gap: 6px;
  align-items: center;
  color: var(--brj-smoke);
  font-size: 12px;
}

.row-dot {
  flex-shrink: 0;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--brj-error);
  animation: row-pulse 1.4s ease-in-out infinite;
}

@keyframes row-pulse {
  50% {
    opacity: 0.3;
  }
}

.row-league {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-more {
  display: flex;
  gap: 4px;
  align-items: center;
  justify-content: center;
  padding: 12px;
  border: 0;
  border-top: 1px solid var(--brj-cold-gray);
  background: none;
  color: var(--brj-flag-blue);
  font: inherit;
  font-size: 14px;
  font-weight: var(--brj-weight-bold);
}

[data-theme="dark"] {
  .live-list {
    background: #0b1022;
    color: #eef2ff;
  }

  .row + .row,
  .row-more {
    border-top-color: rgb(255 255 255 / 8%);
  }

  .row-more {
    color: #8fb3ff;
  }
}
</style>
