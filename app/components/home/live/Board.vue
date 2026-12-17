<template>
  <!-- Live matches on larger screens (phones get List.vue). Chosen on 2026-12-11 over a carousel, a
       scorebug carousel, duel cards and series scoreboards: the first match (S-tier, then the biggest
       audience; the page orders them) gets a spotlight over its game's art with a "watch" button,
       the rest are tiles beside and below it. No carousel: everything live is visible at once, up to
       three rows; the rest grow in under "Show all" (Vuetify's expand transition). -->
  <div class="live-board" :style="{ '--cols': columns, '--used': usedColumns }">
    <div class="board-grid">
      <HomeLiveSpotlight v-if="spotlight" :match="matches[0]" class="board-hero" />

      <HomeLiveTile
        v-for="tile in firstTiles"
        :key="tile.match.id"
        v-bind="tile"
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
import { liveView } from "~/utils/liveMatch";

const props = defineProps({
  matches: { type: Array, required: true },
  // Only tiles when the highlighted match is beside the page's banner already.
  spotlight: { type: Boolean, default: true },
});

const { locale } = useI18n();
const { opponentImage } = useLogos();
const { matchViewers } = useViewers();

const items = computed(() =>
  props.matches.map((match) => ({
    match,
    view: liveView(match, { opponentImage, locale: locale.value }),
    viewers: matchViewers(match),
  }))
);
const tiles = computed(() => (props.spotlight ? items.value.slice(1) : items.value));

// Columns follow the window only (the section spans it): 3, 4 or 5, never the number of matches, so
// cards keep their size when there are few; the group is then centered (owner, 2026-12-11).
// The spotlight takes two columns and two rows. Up to three rows show at first: the tiles beside
// the spotlight, then one full row.
// Vuetify's width is guessed from the User-Agent on the server (plugins/vuetify.js), so the server and
// the first browser render agree.
const { width } = useDisplay();
const columns = computed(() => (width.value > 1679 ? 5 : width.value > 1279 ? 4 : 3));
const besideHero = computed(() => (columns.value - 2) * 2);
// Columns that hold something: few tiles stack two by two beside the spotlight.
const usedColumns = computed(() =>
  !props.spotlight
    ? Math.min(tiles.value.length, columns.value)
    : tiles.value.length <= besideHero.value ? 2 + Math.ceil(tiles.value.length / 2) : columns.value
);
const firstCount = computed(() => (props.spotlight ? besideHero.value + columns.value : 2 * columns.value));
const firstTiles = computed(() => tiles.value.slice(0, firstCount.value));
const moreTiles = computed(() => tiles.value.slice(firstCount.value));
const expanded = ref(false);
</script>

<style lang="scss" scoped>
.live-board {
  font-family: var(--brj-font);
}

.board-grid {
  display: grid;
  grid-auto-rows: 158px; /* a tile with a percentage and what the match is worth */
  /* Each column is always 1/--cols of the board, even when only --used of them are there. */
  grid-template-columns: repeat(var(--used), calc((100% - (var(--cols) - 1) * 16px) / var(--cols)));
  gap: 16px;
  justify-content: center;
}

.board-more {
  padding-top: 16px;
}

.board-hero {
  grid-row: span 2;
  grid-column: span 2;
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
</style>
