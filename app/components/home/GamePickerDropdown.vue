<template>
  <!-- Mobile game picker, option "button + dropdown": one button in the hero (the chosen game, or
       "All games") that opens the list of games with their counts. Picking one filters the lists. -->
  <v-menu v-model="open" location="bottom" :offset="8" max-width="calc(100vw - 32px)" :close-on-content-click="false">
    <template #activator="{ props }">
      <button type="button" class="picker-button" :class="{ 'is-open': open }" v-bind="props" :aria-label="$t('home.pickGame')">
        <span class="picker-thumb" :style="selectedGame ? { backgroundImage: `url(${selectedGame.image})` } : null">
          <v-icon v-if="!selectedGame" size="18">mdi-gamepad-variant</v-icon>
        </span>
        <span class="picker-label">
          <span class="picker-caption">{{ $t("home.pickGame") }}</span>
          <span class="picker-value">{{ selectedGame ? selectedGame.name : $t("home.allGames") }}</span>
        </span>
        <span v-if="liveTotal && !selectedGame" class="picker-live"><span class="picker-dot" aria-hidden="true" />{{ liveTotal }}</span>
        <v-icon class="picker-chevron" size="22">mdi-chevron-down</v-icon>
      </button>
    </template>

    <div class="picker-panel" role="listbox" :aria-label="$t('home.gamesLabel')">
      <HomeGamePickRow :game="null" :selected="!selected" @pick="pick(null)" />
      <HomeGamePickRow v-for="game in games" :key="game.slug" :game="game" :selected="selected === game.slug" @pick="pick(game)" />
    </div>
  </v-menu>
</template>

<script setup>
const { games, liveTotal, selected, selectedGame, select } = useHomeGames();
const open = ref(false);

// A game without live or upcoming matches can't filter anything: its row says so and stays put.
function pick(game) {
  if (game && !game.available) return;
  open.value = false;
  select(game?.slug || null);
}
</script>

<style lang="scss" scoped>
.picker-button {
  display: flex;
  gap: 12px;
  align-items: center;
  box-sizing: border-box;
  width: 100%;
  margin-top: 8px;
  padding: 8px 12px 8px 8px;
  border: 1px solid rgb(255 255 255 / 35%);
  border-radius: 14px;
  background: rgb(4 12 45 / 55%);
  color: var(--brj-white);
  font: inherit;
  text-align: left;
  backdrop-filter: blur(8px);
  cursor: pointer;

  &.is-open .picker-chevron {
    transform: rotate(180deg);
  }
}

.picker-thumb {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: rgb(255 255 255 / 12%) center / cover no-repeat;
}

.picker-label {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.picker-caption {
  opacity: 0.7;
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.picker-value {
  overflow: hidden;
  font-size: 16px;
  font-weight: var(--brj-weight-bold);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.picker-live {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--brj-error);
  font-size: 12px;
  font-weight: var(--brj-weight-bold);
}

.picker-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentcolor;
}

.picker-chevron {
  flex-shrink: 0;
  transition: transform 0.2s;
}

.picker-panel {
  width: calc(100vw - 32px);
  max-width: 420px;
  max-height: 70dvh;
  padding: 6px;
  overflow-y: auto;
  border-radius: 16px;
  background: var(--brj-white);
  color: var(--brj-alt-blue);
  box-shadow: 0 18px 50px rgb(0 0 0 / 35%);

  [data-theme="dark"] & {
    background: #0b1022;
    color: #eef2ff;
  }
}
</style>
