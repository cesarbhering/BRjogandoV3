<!-- All games: /jogos (Portuguese) or /en/jogos (English). One card per featured game, with how many
     matches it has live and coming up, each leading to the game's page (pages/jogos/[game].vue).
     Replaces the old "Coming soon" placeholder at /institutional/games. -->
<template>
  <v-container class="games-page py-8">
    <nav class="crumbs" :aria-label="$t('matchPage.breadcrumb')">
      <NuxtLinkLocale to="/">{{ $t("nav.home") }}</NuxtLinkLocale>
    </nav>
    <h1>{{ $t("gamesPage.heading") }}</h1>
    <p class="lede">{{ $t("gamesPage.lede") }}</p>

    <ul class="games">
      <li v-for="game in games" :key="game.slug">
        <NuxtLinkLocale :to="`/jogos/${game.page}`" class="game" :style="{ '--game': game.color }">
          <img :src="gameImage(game.slug)" alt="" width="400" height="225" loading="lazy" />
          <span class="game-body">
            <strong>{{ game.name }}</strong>
            <span class="counts">
              <span v-if="game.live" class="live"><span class="live-dot" aria-hidden="true" />{{ $t("gamesPage.live", game.live) }}</span>
              <span>{{ $t("gamesPage.upcoming", game.upcoming) }}</span>
            </span>
          </span>
        </NuxtLinkLocale>
      </li>
    </ul>
  </v-container>
</template>

<script setup>
import { FEATURED_GAMES } from "#shared/utils/games";
import { gameImage } from "~/utils/games";

const { t } = useI18n();
const { data } = await useAsyncData("games-index", () => $fetch("/api/games"), { default: () => ({ games: [] }) });
const games = computed(() =>
  FEATURED_GAMES.map((game) => {
    const counts = data.value.games.find((g) => g.slug === game.slug) || { live: 0, upcoming: 0 };
    return { ...game, live: counts.live, upcoming: counts.upcoming };
  })
);

useSimplePageSeo({ title: () => t("gamesPage.title"), description: () => t("gamesPage.description") });
</script>

<style lang="scss" scoped>
.games-page {
  max-width: 1180px;
  font-family: var(--brj-font);
  color: var(--brj-black-piano);
}

.crumbs {
  margin-bottom: 12px;
  font-size: var(--brj-text-small);

  a {
    color: var(--brj-smoke);
  }
}

h1 {
  margin: 0;
  font-size: var(--brj-text-h1);
}

.lede {
  margin: 8px 0 24px;
  color: var(--brj-smoke);
}

.games {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.game {
  display: flex;
  overflow: hidden;
  flex-direction: column;
  height: 100%;
  border-bottom: 4px solid var(--game);
  border-radius: var(--brj-radius-md);
  background: var(--brj-white);
  box-shadow: 0 6px 18px rgb(4 12 45 / 8%);
  color: inherit;
  text-decoration: none;
  transition: transform 0.15s, box-shadow 0.15s;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 10px 24px rgb(4 12 45 / 14%);
  }

  img {
    width: 100%;
    height: auto;
    aspect-ratio: 16 / 9;
    object-fit: cover;
  }
}

.game-body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 16px 16px;

  strong {
    font-size: var(--brj-text-subtitle);
  }
}

.counts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  color: var(--brj-smoke);
  font-size: var(--brj-text-small);
}

.live {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--brj-error);
  font-weight: var(--brj-weight-bold);
}

.live-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--brj-error);
}

[data-theme="dark"] .games-page {
  color: var(--brj-white);

  .game {
    background: rgb(255 255 255 / 8%);
  }

  .crumbs a,
  .lede,
  .counts {
    color: var(--brj-fog);
  }
}
</style>
