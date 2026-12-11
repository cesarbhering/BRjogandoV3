<template>
  <!-- Live matches on larger screens (phones get List.vue). Chosen on 2026-12-11 over a carousel, a
       scorebug carousel, duel cards and series scoreboards: the first match (S-tier, then the biggest
       audience; the page orders them) gets a spotlight over its game's art with a "watch" button,
       the rest are tiles beside and below it. No carousel: everything live is visible at once, up to
       three rows; the rest grow in under "Show all" (Vuetify's expand transition). -->
  <div class="live-board" :style="{ '--cols': columns }">
    <div class="board-grid">
      <div class="hero" :style="{ '--game': hero.view.color }">
        <img v-if="hero.view.art" class="hero-art" :src="hero.view.art" alt="" />
        <a class="hero-hit" :href="matchPath(hero.match.id)" :aria-label="label(hero)" @click="openFromLink($event, hero.match.id)">
          <span class="hero-top">
            <span class="live-pill"><span class="pulse" aria-hidden="true" />{{ $t("cards.live") }}</span>
            <span v-if="hero.viewers != null" class="hero-viewers">
              <v-icon size="15" aria-hidden="true">mdi-eye</v-icon>{{ formatViewers(hero.viewers, locale) }}
            </span>
            <CardsTierTag :match-info="hero.match" />
            <img v-if="hero.view.brazilian" class="flag" src="~/assets/image/br-flag.svg" :alt="$t('cards.national')" />
          </span>
          <span class="hero-event">{{ hero.view.game }} · {{ hero.view.event }}</span>
          <span class="hero-board">
            <span v-for="(side, i) in hero.view.sides" :key="i" class="hero-side" :class="{ lead: hero.view.lead === i }">
              <span class="hero-crest">
                <img v-if="side.image" :src="side.image" alt="" />
                <b v-else>{{ side.short.slice(0, 3) }}</b>
              </span>
              <span class="hero-name">{{ side.name }}</span>
            </span>
            <span class="hero-score">
              <span>
                <span :class="{ dim: hero.view.lead === 1 }">{{ hero.view.sides[0].score }}</span>
                <span class="sep">–</span>
                <span :class="{ dim: hero.view.lead === 0 }">{{ hero.view.sides[1].score }}</span>
              </span>
              <small v-if="hero.view.gameOf">{{ $t("cards.gameOf", hero.view.gameOf) }}</small>
            </span>
          </span>
        </a>
        <!-- Its own link (a link can't hold another): the stream the modal would highlight. -->
        <a
          v-if="hero.view.stream"
          class="hero-watch"
          :href="hero.view.stream.url"
          target="_blank"
          rel="noopener"
          :aria-label="$t('cards.watchOn', { platform: hero.view.stream.platform })"
        >
          <i :class="hero.view.stream.icon" aria-hidden="true" />
          <span>{{ $t("matchView.watch") }}</span>
          <span v-if="hero.view.stream.channel" class="hero-watch-channel">{{ hero.view.stream.channel }}</span>
        </a>
        <BookmarkButton :match="hero.match" variant="live" class="corner" />
      </div>

      <HomeLiveTile
        v-for="(tile, index) in firstTiles"
        :key="tile.match.id"
        v-bind="tile"
        :class="{ tall: index === tallIndex }"
      />
    </div>

    <v-expand-transition>
      <div v-if="expanded && moreTiles.length" class="board-grid board-more">
        <HomeLiveTile v-for="tile in moreTiles" :key="tile.match.id" v-bind="tile" />
      </div>
    </v-expand-transition>

    <button v-if="moreTiles.length" type="button" class="board-more-toggle" @click="expanded = !expanded">
      {{ expanded ? $t("home.showLess") : $t("home.showAllLive", { n: matches.length }) }}
      <v-icon size="18">{{ expanded ? "mdi-chevron-up" : "mdi-chevron-down" }}</v-icon>
    </button>
  </div>
</template>

<script setup>
import { useDisplay } from "vuetify";
import { liveView, liveLabel } from "~/utils/liveMatch";

const props = defineProps({ matches: { type: Array, required: true } });

const { t, locale } = useI18n();
const { opponentImage } = useLogos();
const { matchPath, openFromLink } = useMatchModal();
const { matchViewers } = useViewers();

const items = computed(() =>
  props.matches.map((match) => ({
    match,
    view: liveView(match, { opponentImage, locale: locale.value }),
    viewers: matchViewers(match),
  }))
);
const hero = computed(() => items.value[0]);
const tiles = computed(() => items.value.slice(1));

// Columns follow the window (the section spans it): 3, 4 or 5. The spotlight takes two columns and
// two rows. Up to three rows show at first: the tiles beside the spotlight, then one full row.
// Vuetify's width is guessed from the User-Agent on the server (plugins/vuetify.js), so the server and
// the first browser render agree.
const { width } = useDisplay();
const baseColumns = computed(() => (width.value > 1679 ? 5 : width.value > 1279 ? 4 : 3));
const besideHero = computed(() => (baseColumns.value - 2) * 2);
// Few matches: only as many columns as they fill, so no row is left half empty.
const columns = computed(() => {
  const count = tiles.value.length;
  if (count === 0) return 2;
  if (count <= besideHero.value) return 2 + Math.ceil(count / 2);
  return baseColumns.value;
});
const firstCount = computed(() => besideHero.value + baseColumns.value);
const firstTiles = computed(() => tiles.value.slice(0, firstCount.value));
const moreTiles = computed(() => tiles.value.slice(firstCount.value));
// An odd number of tiles beside the spotlight: the last one takes both rows of its column.
const tallIndex = computed(() => {
  const count = tiles.value.length;
  return count <= besideHero.value && count % 2 === 1 ? count - 1 : -1;
});
const expanded = ref(false);

const label = ({ match, view, viewers }) => liveLabel(match, view, viewers, { t, locale: locale.value });
</script>

<style lang="scss" scoped>
.live-board {
  font-family: var(--brj-font);
}

.board-grid {
  display: grid;
  grid-auto-rows: 136px;
  grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
  gap: 16px;
}

.board-more {
  padding-top: 16px;
}

/* ---- The spotlight ---- */
.hero {
  position: relative;
  grid-row: span 2;
  grid-column: span 2;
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
  font-size: 20px;

  img {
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

/* ---- Tiles (Tile.vue) ---- */
/* An odd number of tiles beside the spotlight: the last takes both rows of its column. */
.board-grid > .tall {
  grid-row: span 2;
}

/* ---- Shared bits ---- */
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

.board-more-toggle {
  display: flex;
  gap: 4px;
  align-items: center;
  margin: 12px auto 0;
  padding: 8px 16px;
  border: 0;
  border-radius: 999px;
  background: none;
  color: var(--brj-flag-blue);
  font: inherit;
  font-size: 14px;
  font-weight: var(--brj-weight-bold);

  &:hover {
    background: rgb(4 12 45 / 5%);
  }
}

[data-theme="dark"] .board-more-toggle {
  color: #8fb3ff;
}

@media (prefers-reduced-motion: reduce) {
  .pulse {
    animation: none;
  }
}
</style>
