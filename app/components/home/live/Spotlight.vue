<template>
  <!-- The highlighted live match: over its game's art, with the score, the audience and a "watch" button to the stream
       the modal would highlight. Beside the home page's banner, or first in the board (Board.vue) when no match
       earns that place. Fills the space it's given. -->
  <div class="hero" :style="{ '--game': view.color }">
    <img v-if="view.art" class="hero-art" :src="view.art" alt="" />
    <a class="hero-hit" :href="matchPath(match.id)" :aria-label="label" @click="openFromLink($event, match.id)">
      <span class="hero-top">
        <span class="live-pill"><span class="pulse" aria-hidden="true" />{{ $t("cards.live") }}</span>
        <span v-if="viewers != null" class="hero-viewers">
          <v-icon size="15" aria-hidden="true">mdi-eye</v-icon>{{ formatViewers(viewers, locale) }}
        </span>
        <CardsTierTag :match-info="match" />
          <StakeLine :match="match" pill />
        <img v-if="view.brazilian" class="flag" src="~/assets/image/br-flag.svg" :alt="$t('cards.national')" />
      </span>
      <span class="hero-event">{{ view.game }} · {{ view.event }}</span>
      <span class="hero-board">
        <span v-for="(side, i) in view.sides" :key="i" class="hero-side" :class="{ lead: view.lead === i }">
          <span class="hero-crest">
            <img v-if="side.image" :src="side.image" alt="" />
            <TeamInitials v-else :name="side.name" />
          </span>
          <span class="hero-name">{{ side.name }}</span>
          <span v-if="split" class="hero-pick" :title="$t('predictions.splitTitle', split.total)">{{ $t("predictions.percentOfPicks", { n: split.percents[i] }) }}</span>
        </span>
        <span class="hero-score">
          <span>
            <span :class="{ dim: view.lead === 1 }">{{ view.sides[0].score }}</span>
            <span class="sep">–</span>
            <span :class="{ dim: view.lead === 0 }">{{ view.sides[1].score }}</span>
          </span>
          <small v-if="view.gameOf">{{ $t("cards.gameOf", view.gameOf) }}</small>
        </span>
      </span>
    </a>
    <!-- Its own link (a link can't hold another): the stream the modal would highlight. -->
    <a
      v-if="view.stream"
      class="hero-watch"
      :href="view.stream.url"
      target="_blank"
      rel="noopener"
      :aria-label="$t('cards.watchOn', { platform: view.stream.platform })"
    >
      <i :class="view.stream.icon" aria-hidden="true" />
      <span>{{ $t("matchView.watch") }}</span>
      <span v-if="view.stream.channel" class="hero-watch-channel">{{ view.stream.channel }}</span>
    </a>
    <BookmarkButton :match="match" variant="live" class="corner" />
  </div>
</template>

<script setup>
import { liveView, liveLabel } from "~/utils/liveMatch";

const props = defineProps({ match: { type: Object, required: true } });

const { t, locale } = useI18n();
const { opponentImage } = useLogos();
const { matchPath, openFromLink } = useMatchModal();
const { matchViewers } = useViewers();
const { pickSplit, pickSplitLabel } = usePickSplits();

const view = computed(() => liveView(props.match, { opponentImage, locale: locale.value }));
const viewers = computed(() => matchViewers(props.match));
const split = computed(() => pickSplit(props.match));
const label = computed(() => liveLabel(props.match, view.value, viewers.value, { t, locale: locale.value }) + pickSplitLabel(props.match));
</script>

<style lang="scss" scoped>
.hero {
  position: relative;
  height: 100%;
  font-family: var(--brj-font);
  overflow: hidden;
  border-bottom: 4px solid var(--game);
  border-radius: var(--brj-radius-md);
  background: var(--brj-black-piano);
  box-shadow: 0 6px 18px rgb(4 12 45 / 14%);
  color: var(--brj-white);
}

.hero-art {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center top; /* faces are at the top of the art; the excess is cropped below */
  opacity: 0.3;
  transition: opacity 0.2s, transform 0.4s;
}

.hero:hover .hero-art {
  opacity: 0.38;
  transform: scale(1.02);
}

.hero-hit {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  height: 100%;
  padding: 16px 20px 18px;
  color: inherit;
  text-decoration: none;
}

.hero-top {
  display: flex;
  gap: 10px;
  align-items: center;
  padding-right: 28px; /* the bookmark */
}

.hero-viewers {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  font-size: 14px;
  font-weight: var(--brj-weight-bold);
  font-variant-numeric: tabular-nums;
}

.hero-event {
  overflow: hidden;
  font-size: 13px;
  opacity: 0.85;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hero-board {
  display: grid;
  flex: 1;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  gap: 12px;
  align-items: center;
  padding-bottom: 36px; /* the watch button sits under the score */
}

.hero-side {
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: center;
  min-width: 0;
  text-align: center;
  opacity: 0.8;

  &.lead {
    opacity: 1;
  }

  &:first-child {
    order: 1;
  }

  &:nth-child(2) {
    order: 3;
  }
}

.hero-crest {
  display: grid;
  place-items: center;
  width: 76px;
  height: 76px;
  border-radius: 16px;
  background: var(--brj-white);
  color: var(--brj-black-piano);

  img,
  .team-initials {
    width: 58px;
    height: 58px;
    object-fit: contain;
  }
}

.hero-name {
  max-width: 100%;
  overflow: hidden;
  font-size: 18px;
  font-weight: var(--brj-weight-black);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hero-pick {
  margin-top: -4px;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  opacity: 0.85;
}

.hero-score {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: center;
  order: 2;
  font-size: 52px;
  font-weight: var(--brj-weight-black);
  font-variant-numeric: tabular-nums;
  line-height: 1;

  .sep {
    margin: 0 6px;
    opacity: 0.45;
  }

  .dim {
    opacity: 0.55;
  }

  small {
    font-size: 12px;
    font-weight: var(--brj-weight-bold);
    letter-spacing: 0.06em;
    opacity: 0.8;
    text-transform: uppercase;
  }
}

.hero-watch {
  position: absolute;
  bottom: 18px;
  left: 50%;
  display: inline-flex;
  gap: 8px;
  align-items: center;
  max-width: calc(100% - 40px);
  padding: 8px 18px;
  border-radius: 999px;
  background: var(--brj-flag-yellow);
  color: var(--brj-black-piano);
  font-weight: var(--brj-weight-black);
  text-decoration: none;
  transform: translateX(-50%);
  transition: filter 0.15s;
  white-space: nowrap;

  &:hover {
    filter: brightness(1.08);
  }
}

.hero-watch-channel {
  overflow: hidden;
  font-weight: var(--brj-weight-bold);
  opacity: 0.75;
  text-overflow: ellipsis;
}

.corner {
  position: absolute;
  top: 0;
  right: 8px;
  z-index: 2;
}

.flag {
  display: block;
  flex-shrink: 0;
  width: 22px;
  height: auto;
  border-radius: 2px;
  box-shadow: 0 1px 2px rgb(0 0 0 / 40%);
}

.live-pill {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--brj-error);
  color: var(--brj-white);
  font-size: 12px;
  font-weight: var(--brj-weight-black);
  text-transform: uppercase;
}

.pulse {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
  animation: board-pulse 1.4s ease-in-out infinite;
}

@keyframes board-pulse {
  50% {
    opacity: 0.25;
  }
}

@media (prefers-reduced-motion: reduce) {
  .pulse {
    animation: none;
  }
}
</style>
