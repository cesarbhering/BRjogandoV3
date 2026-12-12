<template>
  <!-- "Últimas partidas": finished matches, one panel with a game-color bar per match. -->
  <section class="recent-matches" :class="{ 'is-natural': natural }" :aria-labelledby="`recent-title-${uid}`">
    <h2 :id="`recent-title-${uid}`" class="recent-title">{{ title || $t("home.pastMatches") }}</h2>

    <div v-if="!shown.length" class="recent-empty">
      <v-progress-circular v-if="loading" size="24" width="2" indeterminate />
      <p v-else>{{ $t("home.noPastMatches") }}</p>
    </div>

    <ul v-else class="recent-list">
      <li v-for="match in shown" :key="match.id" class="recent-row">
        <a class="recent-item" :href="matchPath(match.id)" @click="openFromLink($event, match.id)">
          <span class="game-bar" :style="{ background: gameColor(match.videogame) }" aria-hidden="true" />
          <span class="recent-meta">
            <span class="recent-league">{{ match.league.name }}</span>
            <span class="recent-date">{{ formatDate(match.end_at || match.begin_at || match.scheduled_at) }}</span>
          </span>
          <span v-for="(opponent, index) in match.opponents" :key="index" class="recent-team" :class="`team-${index}`">
            <span class="team-logo">
              <img
                v-if="opponentImage(opponent)"
                :src="opponentImage(opponent)"
                alt=""
              />
              <TeamInitials v-else :name="opponent.opponent.name" />
            </span>
            <span class="acronym">{{ opponent.opponent.acronym || opponent.opponent.name }}</span>
            <span class="score">{{ match.forfeit && match.winner_id === opponent.opponent.id ? $t("cards.forfeit") : scoreOf(match, index) }}</span>
          </span>
        </a>
      </li>
    </ul>
  </section>
</template>

<script setup>
import { scoreOf } from "~/utils/schedule";
import { gameColor } from "~/utils/games";

const props = defineProps({
  matches: { type: Array, required: true },
  loading: { type: Boolean, default: false },
  // How many results fit (the home page's panel: 5; a game page shows more) and the panel's heading.
  rows: { type: Number, default: 5 },
  title: { type: String, default: "" },
  // Rows at their own height, the panel as tall as they need (a game page), instead of sharing the
  // height the home page's grid gives the panel.
  natural: { type: Boolean, default: false },
});

// The panel fits `rows` results. The server sends recent Brazilian results plus the newest of anyone
// (server/live/matches.js); Brazilian ones take the rows first, newest on top.
const endOf = (match) => match.end_at || match.begin_at || match.scheduled_at || "";
const shown = computed(() => {
  const brazilian = props.matches.filter((match) => match.brazilian).slice(0, props.rows);
  const others = props.matches.filter((match) => !match.brazilian).slice(0, props.rows - brazilian.length);
  return [...brazilian, ...others].sort((a, b) => String(endOf(b)).localeCompare(String(endOf(a))));
});

const uid = useId();
const { opponentImage } = useLogos();
const { formatDate } = useFormatDate();
const { matchPath, openFromLink } = useMatchModal();
</script>

<style lang="scss" scoped>
.recent-matches {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  padding: 16px 12px 12px;
  border-radius: var(--brj-radius-md);
  background: var(--brj-white);
  font-family: var(--brj-font);
}

.recent-title {
  margin: 0 0 12px;
  color: var(--brj-black-piano);
  font-size: var(--brj-text-h2);
  font-weight: var(--brj-weight-bold);
  text-align: center;
}

.recent-empty {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  color: var(--brj-fog);
  font-size: var(--brj-text-body);
}

/* The matches (ROWS of them) share the panel height, so it never scrolls. */
.recent-list {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  margin: 0;
  padding: 0;
  overflow: hidden;
  list-style: none;

  li + li {
    border-top: 2px solid var(--brj-cold-gray);
  }
}

.recent-row {
  display: flex;
  flex: 1 1 0;
  min-height: 0;
}

.recent-matches.is-natural {
  height: auto;

  .recent-list {
    flex: none;
  }

  .recent-row {
    flex: none;
  }

  .recent-item {
    padding-top: 10px;
    padding-bottom: 10px;
  }
}

.recent-item {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  width: 100%;
  min-height: 0;
  padding: 6px 12px 6px 24px;
  overflow: hidden;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  text-decoration: none;
  cursor: pointer;

  &:hover {
    background: var(--brj-fake-white);
  }

  &:focus-visible {
    outline: 2px solid var(--brj-flag-blue);
    outline-offset: -2px;
  }
}

.game-bar {
  position: absolute;
  inset: 0 auto 0 0;
  width: 3px;
}

.recent-meta {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  color: var(--brj-fog);
  font-size: var(--brj-text-body);
}

.recent-date {
  flex-shrink: 0;
  white-space: nowrap;
}

.recent-league {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.recent-team {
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

  .team-initials {
    width: 24px;
    height: 24px;
  }
}

.acronym {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--brj-black-piano);
  font-size: calc(var(--brj-text-h1) * 0.85);
  font-weight: var(--brj-weight-bold);
  line-height: 1.1;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.score {
  color: var(--brj-flag-blue);
  font-size: var(--brj-text-subtitle);
  font-weight: var(--brj-weight-bold);
  font-variant-numeric: tabular-nums;
}

/* Dark mode (not part of the design system yet) */
[data-theme="dark"] .recent-matches {
  background: var(--bg-secondary, #1a1a1a);

  .recent-title,
  .acronym,
  .score {
    color: #ffffff;
  }

  .recent-list li + li {
    border-color: var(--border, #333333);
  }

  .recent-item:hover {
    background: var(--bg-tertiary, #2a2a2a);
  }
}

/* Phones: each result in two lines (league and date, then both teams with the score in the middle),
   at its natural height instead of sharing the panel's fixed height. */
@media (max-width: 700px) {
  .recent-matches {
    height: auto;
  }

  .recent-list {
    flex: none;
    overflow: visible;
  }

  .recent-row {
    flex: none;
  }

  .recent-item {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    column-gap: 16px;
    row-gap: 4px;
    padding: 10px 12px 10px 18px;
  }

  .recent-meta {
    grid-column: 1 / -1;
    font-size: 12px;
  }

  .recent-team {
    gap: 8px;
    min-width: 0;

    // The second team mirrors the first, so the two scores meet in the middle.
    &.team-1 {
      flex-direction: row-reverse;
    }

    &.team-1 .acronym {
      text-align: right;
    }

    // A dash between the two scores, which meet in the middle.
    &.team-0 .score::after {
      margin: 0 -12px 0 8px;
      opacity: 0.4;
      content: "–";
    }
  }

  .team-logo {
    width: 24px;

    img {
      max-width: 24px;
      max-height: 20px;
    }
  }

  .acronym {
    font-size: 16px;
  }

  .score {
    font-size: 16px;
  }
}
</style>
