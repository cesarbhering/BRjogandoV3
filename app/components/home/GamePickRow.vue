<template>
  <!-- One game in the mobile pickers: art thumbnail, name, live or upcoming count, a check when chosen.
       Games without matches stay visible but muted, and say so. -->
  <button type="button" class="pick-row" :class="{ 'is-selected': selected, 'is-empty': game && !game.available }" @click="$emit('pick')">
    <span class="pick-thumb" :style="game ? { backgroundImage: `url(${game.image})` } : null">
      <v-icon v-if="!game" size="20">mdi-view-grid-outline</v-icon>
    </span>
    <span class="pick-text">
      <span class="pick-name">{{ game ? game.name : $t("home.allGames") }}</span>
      <span v-if="game" class="pick-count" :class="{ 'is-live': game.live }">
        <template v-if="game.live"><span class="pick-dot" aria-hidden="true" />{{ $t("home.liveCount", game.live) }}</template>
        <template v-else>{{ $t("home.upcomingCount", game.upcoming) }}</template>
      </span>
    </span>
    <v-icon v-if="selected" class="pick-check" size="20">mdi-check</v-icon>
  </button>
</template>

<script setup>
defineProps({
  // A game from useHomeGames().games, or null for "All games".
  game: { type: Object, default: null },
  selected: { type: Boolean, default: false },
});
defineEmits(["pick"]);
</script>

<style lang="scss" scoped>
.pick-row {
  display: flex;
  gap: 12px;
  align-items: center;
  box-sizing: border-box;
  width: 100%;
  padding: 8px 12px;
  border: 0;
  border-radius: 12px;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: rgb(128 128 128 / 12%);
  }

  &.is-selected {
    background: rgb(0 156 59 / 14%);
  }

  &.is-empty .pick-thumb {
    filter: grayscale(1);
    opacity: 0.55;
  }
}

.pick-thumb {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 10px;
  background: var(--brj-alt-blue) center / cover no-repeat;
  color: var(--brj-white);
}

.pick-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.pick-name {
  overflow: hidden;
  font-size: 15px;
  font-weight: var(--brj-weight-bold);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pick-count {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  opacity: 0.7;
  font-size: 12.5px;

  &.is-live {
    color: var(--brj-error);
    opacity: 1;
    font-weight: var(--brj-weight-bold);
  }
}

.pick-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentcolor;
}

.pick-check {
  flex-shrink: 0;
  color: var(--brj-flag-green);
}
</style>
