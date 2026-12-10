<template>
  <!-- Compact match card ("Partidas em alta"): live matches. -->
  <button type="button" class="medium-card" @click="open(matchInfo.id)">
    <span class="game-bar" :style="{ background: gameColor(matchInfo.videogame) }" aria-hidden="true" />
    <CardsTierTag :match-info="matchInfo" class="medium-tier" />

    <div class="match-infos">
      <p>{{ matchInfo.videogame.name }}</p>
      <p class="match-league">{{ matchInfo.league.name }} - {{ formatDate(matchInfo.begin_at) }}</p>
    </div>

    <div class="opponents">
      <div v-for="(opponent, index) in matchInfo.opponents" :key="index" class="opponent-line">
        <span class="team-logo">
          <img
            v-if="opponent.opponent.image_url || opponent.opponent.location"
            :src="teamLogoThumb(opponent.opponent.image_url, opponent.opponent.location)"
            alt=""
          />
        </span>
        <span class="acronym">{{ opponent.opponent.acronym || opponent.opponent.name }}</span>
        <span class="score">{{ matchInfo.results[index]?.score ?? 0 }}</span>
      </div>
    </div>

    <span v-if="matchInfo.status === 'running'" class="live-indicator">
      <span class="live-dot" aria-hidden="true" />{{ $t("cards.live") }}
    </span>
  </button>
</template>

<script setup>
import { gameColor } from "~/utils/games";

defineProps({
  matchInfo: { type: Object, required: true },
});

const { teamLogoThumb } = useLogos();
const { formatDate } = useFormatDate();
const { open } = useMatchModal();
</script>

<style lang="scss" scoped>
.medium-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  width: 288px;
  height: 211px;
  padding: 16px 24px 12px;
  overflow: hidden;
  border: 0;
  border-radius: var(--brj-radius-md);
  background: var(--brj-white);
  font-family: var(--brj-font);
  text-align: left;
  cursor: pointer;
  transition: box-shadow 0.15s;

  &:hover {
    box-shadow: var(--brj-shadow-md);
  }

  &:focus-visible {
    outline: 2px solid var(--brj-flag-blue);
    outline-offset: 2px;
  }

  @media (max-width: 960px) {
    width: 260px;
    height: 190px;
    padding: 14px 16px 10px;
    gap: 8px;
  }
}

.game-bar {
  position: absolute;
  inset: 0 0 auto;
  height: 4px;
}

.match-infos {
  width: 100%;
  color: var(--brj-fog);
  font-size: var(--brj-text-body);
  line-height: 1.5;
  text-align: center;

  p {
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.opponents {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
}

.opponent-line {
  display: flex;
  align-items: center;
  gap: 12px;
}

.team-logo {
  display: flex;
  justify-content: center;
  flex-shrink: 0;
  width: 37px;

  img {
    max-width: 37px;
    max-height: 24px;
    object-fit: contain;
  }
}

.acronym {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--brj-black-piano);
  font-size: var(--brj-text-h1);
  font-weight: var(--brj-weight-bold);
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.score {
  color: var(--brj-flag-blue);
  font-size: var(--brj-text-subtitle);
  font-weight: var(--brj-weight-bold);
  font-variant-numeric: tabular-nums;
}

.medium-tier {
  position: absolute;
  top: 10px;
  right: 10px;
}

.live-indicator {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: auto;
  color: var(--brj-error);
  font-size: var(--brj-text-body);
}

.live-dot {
  position: relative;
  width: 16px;
  height: 16px;
  border: 1px solid currentColor;
  border-radius: 50%;

  &::after {
    content: "";
    position: absolute;
    inset: 3px;
    border-radius: 50%;
    background: currentColor;
  }
}

/* Dark mode (not part of the design system yet) */
[data-theme="dark"] .medium-card {
  background: var(--bg-secondary, #1a1a1a);
  border: 1px solid var(--border, #333333);

  .acronym,
  .score {
    color: #ffffff;
  }

  .match-infos {
    color: #e0e0e0;
  }
}
</style>
