<template>
  <!-- Live matches on phones (larger screens get Board.vue), and on the game pages: a live board, one
       row per match, the first LIMIT shown and the rest behind "Show all". Chosen on 2026-12-11 (the
       "live board"): game, flag, tier and audience on top, the teams around a score pill, then the
       event and a direct "watch" link to the stream the modal would highlight. -->
  <div class="live-list">
    <!-- Each row: the link that opens the match (one spoken label), with the bookmark and the watch
         link beside it (a link can't hold another). Rows grow in and shrink out (Vuetify's expand
         transition): "Show all", "Show less", and matches going live or ending while the page is open. -->
    <v-expand-transition group>
      <div v-for="item in shown" :key="item.match.id" class="row-wrap" :style="{ '--game': item.view.color }">
        <a class="row" :href="matchPath(item.match.id)" :aria-label="label(item)" @click="openFromLink($event, item.match.id)">
          <span class="row-top">
            <span class="row-game">{{ item.view.game }}</span>
            <img v-if="item.view.brazilian" class="row-flag" src="~/assets/image/br-flag.svg" :alt="$t('cards.national')" />
            <CardsTierTag :match-info="item.match" class="row-tier" />
            <span v-if="item.viewers != null" class="row-viewers">
              <v-icon size="13" aria-hidden="true">mdi-eye</v-icon>{{ formatViewers(item.viewers, locale) }}
            </span>
            <span v-else class="row-live"><span class="row-dot" aria-hidden="true" />{{ $t("cards.live") }}</span>
          </span>
          <span class="row-teams">
            <span class="row-side" :class="{ dim: item.view.lead === 1 }">
              <span class="row-logo"><img v-if="item.view.sides[0].image" :src="item.view.sides[0].image" alt="" /><TeamInitials v-else :name="item.view.sides[0].name" /></span>
              <span class="row-name">{{ item.view.sides[0].short }}</span>
            </span>
            <span class="row-score">{{ item.view.sides[0].score }} – {{ item.view.sides[1].score }}</span>
            <span class="row-side is-right" :class="{ dim: item.view.lead === 0 }">
              <span class="row-name">{{ item.view.sides[1].short }}</span>
              <span class="row-logo"><img v-if="item.view.sides[1].image" :src="item.view.sides[1].image" alt="" /><TeamInitials v-else :name="item.view.sides[1].name" /></span>
            </span>
          </span>
          <PickSplit :match="item.match" />
          <StakeLine :match="item.match" pill class="row-stake" />
          <span class="row-event" :class="{ 'has-watch': item.view.stream }">
            <template v-if="item.view.gameOf">{{ $t("cards.gameOf", item.view.gameOf) }} · </template>{{ item.view.event }}
          </span>
        </a>
        <a
          v-if="item.view.stream"
          class="row-watch"
          :href="item.view.stream.url"
          target="_blank"
          rel="noopener"
          :aria-label="$t('cards.watchOn', { platform: item.view.stream.platform })"
        >
          <i :class="item.view.stream.icon" aria-hidden="true" />{{ item.view.stream.platform }}
        </a>
        <BookmarkButton :match="item.match" variant="live" class="row-bookmark" />
      </div>
    </v-expand-transition>
    <button v-if="matches.length > LIMIT" type="button" class="row-more" @click="expanded = !expanded">
      {{ expanded ? $t("home.showLess") : $t("home.showAllLive", { n: matches.length }) }}
      <v-icon size="18">{{ expanded ? "mdi-chevron-up" : "mdi-chevron-down" }}</v-icon>
    </button>
  </div>
</template>

<script setup>
import { liveView, liveLabel } from "~/utils/liveMatch";

const props = defineProps({ matches: { type: Array, required: true } });
const LIMIT = 4;
const expanded = ref(false);

const { t, locale } = useI18n();
const { opponentImage } = useLogos();
const { matchPath, openFromLink } = useMatchModal();
const { matchViewers } = useViewers();
const { pickSplitLabel } = usePickSplits();

const shown = computed(() =>
  (expanded.value ? props.matches : props.matches.slice(0, LIMIT)).map((match) => ({
    match,
    view: liveView(match, { opponentImage, locale: locale.value }),
    viewers: matchViewers(match),
  }))
);
const label = ({ match, view, viewers }) => liveLabel(match, view, viewers, { t, locale: locale.value }) + pickSplitLabel(match);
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
  font-family: var(--brj-font);
}

.row-wrap {
  position: relative;
  border-left: 4px solid var(--game);

  & + & {
    border-top: 1px solid var(--brj-cold-gray);
  }
}

.row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 14px 10px 12px;
  color: inherit;
  text-decoration: none;
}

/* Hangs from the row's top-right corner. */
.row-bookmark {
  position: absolute;
  top: 0;
  right: 6px;
}

.row-top {
  display: flex;
  gap: 6px;
  align-items: center;
  padding-right: 24px; /* the bookmark */
  font-size: 11px;
}

.row-game {
  overflow: hidden;
  color: var(--brj-smoke);
  font-weight: var(--brj-weight-bold);
  letter-spacing: 0.02em;
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
}

.row-flag {
  display: block;
  flex-shrink: 0;
  width: 18px;
  height: auto;
  border-radius: 2px;
  box-shadow: 0 1px 2px rgb(0 0 0 / 30%);
}

.row-tier {
  flex-shrink: 0;
  font-size: 10px;
}

/* Audience (or "Live" before it's counted), at the end of the line in the live red. */
.row-viewers,
.row-live {
  display: inline-flex;
  flex-shrink: 0;
  gap: 3px;
  align-items: center;
  margin-left: auto;
  color: var(--brj-error);
  font-size: 12px;
  font-weight: var(--brj-weight-bold);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.row-live {
  gap: 5px;
  text-transform: uppercase;
}

.row-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
  animation: row-pulse 1.4s ease-in-out infinite;
}

@keyframes row-pulse {
  50% {
    opacity: 0.3;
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

  &.dim {
    opacity: 0.6;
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

  /* max-* against a fixed-size flex box: tall or wide logos stay inside. */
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

.row-score {
  padding: 3px 10px;
  border-radius: 6px;
  background: var(--brj-black-piano);
  color: var(--brj-white);
  font-size: 17px;
  font-weight: var(--brj-weight-black);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.row-stake {
  align-self: flex-start;
}

.row-event {
  overflow: hidden;
  color: var(--brj-smoke);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;

  &.has-watch {
    padding-right: 92px; /* the watch link */
  }
}

/* Over the row's bottom-right corner, beside the event line. */
.row-watch {
  position: absolute;
  right: 12px;
  bottom: 7px;
  display: inline-flex;
  gap: 5px;
  align-items: center;
  max-width: 88px;
  padding: 2px 10px;
  border: 1px solid var(--brj-cold-gray);
  border-radius: 999px;
  background: var(--brj-white);
  color: var(--brj-alt-blue);
  font-size: 12px;
  font-weight: var(--brj-weight-bold);
  text-decoration: none;
  white-space: nowrap;

  &:hover,
  &:focus-visible {
    border-color: var(--brj-flag-blue);
  }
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

  .row-game,
  .row-event {
    color: var(--brj-fog);
  }

  .row-score {
    background: rgb(255 255 255 / 12%);
  }

  .row-watch {
    border-color: rgb(255 255 255 / 18%);
    background: #0b1022;
    color: #eef2ff;
  }

  .row-wrap + .row-wrap,
  .row-more {
    border-top-color: rgb(255 255 255 / 8%);
  }

  .row-more {
    color: #8fb3ff;
  }
}

@media (prefers-reduced-motion: reduce) {
  .row-dot {
    animation: none;
  }
}
</style>
