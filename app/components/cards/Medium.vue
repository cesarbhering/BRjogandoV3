<template>
  <!-- Compact match card ("Partidas em alta"): live matches. Like the upcoming card: a button covering
       the card opens the match (one spoken label with the score), the bookmark sits on top, and the
       visible content is hidden from screen readers. -->
  <div class="medium-card">
    <a class="card-hit" :href="matchPath(matchInfo.id)" :aria-label="cardLabel" @click="openFromLink($event, matchInfo.id)" />
    <BookmarkButton :match="matchInfo" variant="live" class="card-bookmark" />
    <span class="game-bar" :style="{ background: gameColor(matchInfo.videogame) }" aria-hidden="true" />
    <CardsTierTag :match-info="matchInfo" class="medium-tier" aria-hidden="true" />

    <div class="match-infos" aria-hidden="true">
      <p>{{ matchInfo.videogame.name }}</p>
      <p class="match-league">{{ matchInfo.league.name }} - {{ formatDate(matchInfo.begin_at) }}</p>
    </div>

    <div class="opponents" aria-hidden="true">
      <div v-for="(opponent, index) in matchInfo.opponents" :key="index" class="opponent-line">
        <span class="team-logo">
          <img
            v-if="opponentImage(opponent)"
            :src="opponentImage(opponent)"
            alt=""
          />
        </span>
        <span class="acronym">{{ opponent.opponent.acronym || opponent.opponent.name }}</span>
        <span class="score">{{ scoreOf(matchInfo, index) }}</span>
      </div>
    </div>

    <span v-if="matchInfo.status === 'running'" class="live-indicator" aria-hidden="true">
      <span class="live-dot" aria-hidden="true" />{{ $t("cards.live") }}
      <!-- Everyone watching on the streams we count (useViewers). -->
      <template v-if="viewers != null">
        <span class="live-sep">·</span><v-icon size="15">mdi-eye</v-icon>{{ formatViewers(viewers, locale) }}
      </template>
    </span>
  </div>
</template>

<script setup>
import { scoreOf } from "~/utils/schedule";
import { gameColor } from "~/utils/games";

const props = defineProps({
  matchInfo: { type: Object, required: true },
});

const { opponentImage } = useLogos();
const { formatDate } = useFormatDate();
const { matchPath, openFromLink } = useMatchModal();
const { matchViewers } = useViewers();
const viewers = computed(() => (props.matchInfo.status === "running" ? matchViewers(props.matchInfo) : null));

// "FURIA versus Spirit, 1 – 0, Live. Counter-Strike, PGL Major. Open match"
const { t, locale } = useI18n();
const cardLabel = computed(() => {
  const m = props.matchInfo;
  const names = (m.opponents || []).map((o) => o?.opponent?.name).filter(Boolean);
  const teams = names.length === 2 ? t("cards.versusLabel", { a: names[0], b: names[1] }) : m.name;
  const score = `${scoreOf(m, 0)} – ${scoreOf(m, 1)}`;
  const live = m.status === "running" ? t("cards.live") : null;
  const watching = viewers.value != null ? t("match.viewers", { n: formatViewers(viewers.value, locale.value) }) : null;
  const tier = String(m.tournament?.tier || "").toLowerCase() === "s" ? t("cards.sTier") : null;
  return `${[teams, score, live, watching].filter(Boolean).join(", ")}. ${[m.videogame?.name, m.league?.name, tier].filter(Boolean).join(", ")}. ${t("cards.openMatch")}`;
});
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
  transition: box-shadow 0.15s;

  &:hover {
    box-shadow: var(--brj-shadow-md);
  }

  &:has(.card-hit:focus-visible) {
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

/* Top left: the top right is the bookmark's, and the centred game name sits between them. */
.medium-tier {
  position: absolute;
  top: 10px;
  left: 12px;
}

// Covers the card and opens the match; the bookmark hangs from the top-right corner.
.card-hit {
  position: absolute;
  inset: 0;
  z-index: 1;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;

  &:focus-visible {
    outline: none;
  }
}

.card-bookmark {
  position: absolute;
  top: 0;
  right: 6px;
  z-index: 2;
}

.live-sep {
  margin: 0 2px;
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
