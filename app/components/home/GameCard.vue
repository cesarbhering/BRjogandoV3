<template>
  <!--
    Game card (Card-Jogo): art, name and a match count. Shows the live count while the game has live
    matches, the upcoming count otherwise. Filters the live and upcoming lists; without either it is
    disabled and only reports that (the page shows a toast).
  -->
  <button
    type="button"
    class="game-card"
    :class="{ 'is-selected': selected, 'is-disabled': disabled }"
    :aria-pressed="disabled ? undefined : selected"
    :aria-disabled="disabled || undefined"
    @click="disabled ? $emit('unavailable', game) : $emit('select', game.slug)"
  >
    <!-- The art fits the card height; narrower art sits on a blurred copy of itself. -->
    <span class="game-art-backdrop" :style="{ backgroundImage: `url(${gameImage(game.slug)})` }" aria-hidden="true" />
    <img class="game-art" :src="gameImage(game.slug)" alt="" loading="lazy" />
    <span class="game-overlay">
      <span class="game-name">{{ game.name }}</span>
      <span v-if="liveCount" class="game-count is-live">
        <span class="live-dot" aria-hidden="true" />{{ $t("home.liveCount", liveCount) }}
      </span>
      <span v-else class="game-count" :class="{ 'is-zero': !count }">{{ $t("home.upcomingCount", count) }}</span>
    </span>
  </button>
</template>

<script setup>
import { gameImage } from "~/utils/games";

const props = defineProps({
  game: { type: Object, required: true },
  // Upcoming matches
  count: { type: Number, default: 0 },
  liveCount: { type: Number, default: 0 },
  selected: { type: Boolean, default: false },
});

defineEmits(["select", "unavailable"]);

const disabled = computed(() => !props.count && !props.liveCount);
</script>

<style lang="scss" scoped>
.game-card {
  position: relative;
  flex-shrink: 0;
  width: 184px;
  height: 240px;
  padding: 0;
  overflow: hidden;
  border: 0;
  border-radius: var(--brj-radius-md);
  background: var(--brj-alt-blue);
  box-shadow: var(--brj-shadow-md);
  font-family: var(--brj-font);
  text-align: left;
  cursor: pointer;
  transition: transform 0.15s, box-shadow 0.15s;

  &:hover:not(.is-disabled) {
    transform: translateY(-4px);
    box-shadow: var(--brj-shadow);
  }

  &:focus-visible {
    outline: 3px solid var(--brj-flag-yellow);
    outline-offset: 2px;
  }

  &.is-selected {
    outline: 3px solid var(--brj-flag-yellow);
    outline-offset: 2px;
  }

  &.is-disabled {
    cursor: not-allowed;

    .game-art {
      filter: grayscale(1) brightness(0.7);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;

    &:hover:not(.is-disabled) {
      transform: none;
    }
  }
}

.game-art-backdrop {
  position: absolute;
  inset: -16px;
  background: center / cover no-repeat;
  filter: blur(12px) brightness(0.8);
}

.game-card.is-disabled .game-art-backdrop {
  filter: blur(12px) grayscale(1) brightness(0.6);
}

// Full card height, centered; wider art is cropped at the sides.
.game-art {
  position: absolute;
  top: 0;
  left: 50%;
  display: block;
  width: auto;
  max-width: none;
  height: 100%;
  transform: translateX(-50%);
}

/* Lower half: transparent to 90% black, so the white text stays readable. */
.game-overlay {
  position: absolute;
  inset: auto 0 0;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 2px;
  height: 50%;
  padding: 0 12px 14px;
  background: linear-gradient(to bottom, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.9) 46%);
}

.game-name {
  color: var(--brj-white);
  font-size: var(--brj-text-body);
  font-weight: var(--brj-weight-bold);
  text-shadow: 0 4px 4px rgba(0, 0, 0, 0.25);
}

.game-count {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--brj-alt-green);
  font-size: var(--brj-text-micro);
  text-shadow: 0 4px 4px rgba(0, 0, 0, 0.25);

  &.is-zero {
    color: var(--brj-error);
  }
}

.live-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--brj-error);
  box-shadow: 0 0 0 2px rgba(255, 0, 0, 0.35);
}
</style>
