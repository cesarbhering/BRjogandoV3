<template>
  <!-- One live match in the desktop board (Board.vue), beside or under the spotlight: game, flag, tier
       and audience on top, one line per side with its score, the event underneath. The link opens the
       match; the bookmark sits beside it (a link can't hold a button). -->
  <div class="tile" :style="{ '--game': view.color }">
    <a class="tile-hit" :href="matchPath(match.id)" :aria-label="label" @click="openFromLink($event, match.id)">
      <span class="tile-top">
        <span class="tile-game">{{ view.game }}</span>
        <img v-if="view.brazilian" class="tile-flag" src="~/assets/image/br-flag.svg" :alt="$t('cards.national')" />
        <CardsTierTag :match-info="match" class="tile-tier" />
        <span v-if="viewers != null" class="tile-viewers">
          <v-icon size="13" aria-hidden="true">mdi-eye</v-icon>{{ formatViewers(viewers, locale) }}
        </span>
        <span v-else class="tile-live"><span class="tile-pulse" aria-hidden="true" />{{ $t("cards.live") }}</span>
      </span>
      <span v-for="(side, i) in view.sides" :key="i" class="tile-line" :class="{ dim: view.lead === 1 - i }">
        <span class="tile-logo"><img v-if="side.image" :src="side.image" alt="" /><TeamInitials v-else :name="side.name" /></span>
        <span class="tile-name">{{ side.name }}</span>
        <span v-if="split" class="tile-pick" :title="$t('predictions.splitTitle', split.total)">{{ split.percents[i] }}%</span>
        <span class="tile-score">{{ side.score }}</span>
      </span>
      <span class="tile-foot">
        <template v-if="view.gameOf">{{ $t("cards.gameOf", view.gameOf) }} · </template>{{ view.event }}
      </span>
      <StakeLine :match="match" class="tile-stake" />
    </a>
    <BookmarkButton :match="match" variant="live" class="tile-bookmark" />
  </div>
</template>

<script setup>
import { liveLabel } from "~/utils/liveMatch";

const props = defineProps({
  match: { type: Object, required: true },
  view: { type: Object, required: true }, // liveView(match)
  viewers: { type: Number, default: null },
});
const { matchPath, openFromLink } = useMatchModal();
const { pickSplit, pickSplitLabel } = usePickSplits();
const split = computed(() => pickSplit(props.match)); // a percentage per side: there is no height for a bar

// "FURIA versus Spirit, 1 – 0, Live, 12,345 watching. Counter-Strike, PGL Major, S-Tier. Open match"
const { t, locale } = useI18n();
const label = computed(() => liveLabel(props.match, props.view, props.viewers, { t, locale: locale.value }) + pickSplitLabel(props.match));
</script>

<style lang="scss" scoped>
.tile {
  position: relative;
  min-width: 0;
  border-bottom: 4px solid var(--game); /* like the spotlight (owner, 2026-12-11) */
  border-radius: var(--brj-radius-md);
  background: var(--brj-white);
  box-shadow: 0 4px 14px rgb(4 12 45 / 7%);
  color: var(--brj-alt-blue);
  transition: transform 0.15s, box-shadow 0.15s;

  &:hover {
    box-shadow: 0 8px 22px rgb(4 12 45 / 13%);
    transform: translateY(-2px);
  }
}

.tile-hit {
  display: flex;
  flex-direction: column;
  gap: 6px;
  height: 100%;
  padding: 10px 14px;
  color: inherit;
  text-decoration: none;
}

/* Hangs from the tile's top-right corner, like the phone rows'. */
.tile-bookmark {
  position: absolute;
  top: 0;
  right: 8px;
}

.tile-top {
  display: flex;
  gap: 6px;
  align-items: center;
  padding-right: 24px; /* the bookmark */
  font-size: 12px;
}

.tile-game {
  overflow: hidden;
  color: var(--brj-smoke);
  font-weight: var(--brj-weight-bold);
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
}

.tile-flag {
  display: block;
  flex-shrink: 0;
  width: 18px;
  height: auto;
  border-radius: 2px;
  box-shadow: 0 1px 2px rgb(0 0 0 / 30%);
}

.tile-tier {
  flex-shrink: 0;
  font-size: 10px;
}

.tile-viewers,
.tile-live {
  display: inline-flex;
  flex-shrink: 0;
  gap: 3px;
  align-items: center;
  margin-left: auto;
  color: var(--brj-error);
  font-weight: var(--brj-weight-bold);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.tile-live {
  gap: 5px;
  text-transform: uppercase;
}

.tile-pulse {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
  animation: tile-pulse 1.4s ease-in-out infinite;
}

@keyframes tile-pulse {
  50% {
    opacity: 0.25;
  }
}

.tile-line {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 15px;
  font-weight: var(--brj-weight-bold);

  &.dim {
    opacity: 0.6;
  }
}

.tile-logo {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 24px;
  height: 24px;

  img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }
}

.tile-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tile-pick {
  padding: 0 6px;
  border-radius: 999px;
  background: color-mix(in srgb, currentcolor 10%, transparent);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.tile-score {
  font-size: 20px;
  font-weight: var(--brj-weight-black);
  font-variant-numeric: tabular-nums;
}

/* Across the bottom of the tile, over its padding. */
.tile-stake {
  flex-shrink: 0;
  margin: 2px -14px -10px;
}

.tile-foot {
  overflow: hidden;
  margin-top: auto;
  color: var(--brj-smoke);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

[data-theme="dark"] {
  .tile {
    background: #0b1022;
    color: #eef2ff;
  }

  .tile-game,
  .tile-foot {
    color: var(--brj-fog);
  }
}

@media (prefers-reduced-motion: reduce) {
  .tile-pulse {
    animation: none;
  }
}
</style>
