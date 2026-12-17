<!-- The Brazilian teams by game, each leading to its page (pages/times/[game]/[team].vue): all of them on /times
     (pages/times/index.vue), one game's on /times/<game> (pages/times/[slug].vue), where a team page's breadcrumb
     leads. Rendered whole on the server, so crawlers find every team; the search only hides cards.
     Counter-Strike follows Valve's ranking; the rest, who plays next. -->
<template>
  <div class="teams-back">
  <v-container class="teams-page py-8">
    <nav class="crumbs" :aria-label="$t('matchPage.breadcrumb')">
      <NuxtLinkLocale to="/">{{ $t("nav.home") }}</NuxtLinkLocale>
      <template v-if="game">
        <span aria-hidden="true"> › </span>
        <NuxtLinkLocale to="/times">{{ $t("nav.teams") }}</NuxtLinkLocale>
      </template>
    </nav>
    <h1>{{ game ? $t("teamsPage.gameHeading", { game: game.short }) : $t("teamsPage.heading") }}</h1>
    <p class="lede">{{ game ? $t("teamsPage.gameLede", { game: game.name }) : $t("teamsPage.lede") }}</p>

    <input v-model="search" type="search" class="search" :placeholder="$t('teamsPage.search')" :aria-label="$t('teamsPage.search')" />
    <p v-if="!groups.length && search" class="none" role="status">{{ $t("teamsPage.none", { q: search }) }}</p>

    <section v-for="group in groups" :key="group.key" class="group" :style="{ '--game': group.color }">
      <h2 v-if="!game">
        <NuxtLinkLocale v-if="group.path" :to="group.path">{{ group.name }}</NuxtLinkLocale>
        <template v-else>{{ group.name }}</template>
      </h2>
      <ul>
        <li v-for="team in group.teams" :key="team.id">
          <NuxtLinkLocale :to="team.path || `/times/${team.slug}`" class="team">
            <span class="logo">
              <img v-if="team.image_url || team.location" :src="teamLogoThumb(team.image_url, team.location)" alt="" loading="lazy" />
              <TeamInitials v-else :name="team.name" />
            </span>
            <span class="text">
              <strong>{{ team.name }}</strong>
              <span class="sub">
                <span v-if="team.live" class="live">{{ $t("teamsPage.live") }}</span>
                <span v-else-if="team.next">{{ $t("teamsPage.next", { when: formatDate(team.next) }) }}</span>
                <span v-if="team.rank">{{ $t("teamsPage.rank", { n: team.rank }) }}</span>
                <span v-if="group.key === OTHER">{{ team.gameName }}</span>
              </span>
            </span>
          </NuxtLinkLocale>
        </li>
      </ul>
    </section>
  </v-container>
  </div>
</template>

<script setup>
import { FEATURED_GAMES, findGame } from "#shared/utils/games";

const OTHER = "other";

const props = defineProps({
  game: { type: Object, default: null }, // a featured game (shared/utils/games.js): only its teams
});

const { t } = useI18n();
const { teamLogoThumb } = useLogos();
const { formatDate } = useFormatDate();
const { data } = await useTeamsIndex();

const search = ref("");
const plain = (text) => String(text || "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

// Ranked first, then live, then who plays next; the server's order (latest match first) settles the rest.
const order = (a, b) =>
  (a.rank || Infinity) - (b.rank || Infinity) || b.live - a.live || String(a.next || "9").localeCompare(String(b.next || "9"));
const groups = computed(() => {
  const q = plain(search.value.trim());
  const found = data.value.teams.filter((team) => !q || plain(team.name).includes(q) || plain(team.acronym).includes(q));
  const all = [...FEATURED_GAMES.map((g) => ({ key: g.slug, name: g.name, color: g.color, path: `/times/${g.teams}` })), { key: OTHER, name: t("teamsPage.otherGames"), color: "var(--brj-fog)" }];
  return all
    .filter((group) => !props.game || group.key === props.game.slug)
    .map((group) => ({
      ...group,
      teams: found.filter((team) => (findGame(team.game) ? team.game : OTHER) === group.key).sort(order),
    }))
    .filter((group) => group.teams.length);
});

useSimplePageSeo({
  title: () => (props.game ? t("teamsPage.gameTitle", { game: props.game.short }) : t("teamsPage.title")),
  description: () => (props.game ? t("teamsPage.gameDescription", { game: props.game.name }) : t("teamsPage.description")),
});
</script>

<style lang="scss" scoped>
/* Grey behind the white cards, as on the home page. */
.teams-back {
  background: var(--brj-cold-gray);
}

[data-theme="dark"] .teams-back {
  background: none;
}

.teams-page {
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
  margin: 8px 0 20px;
  color: var(--brj-smoke);
}

/* At least 16px, or iOS zooms in on focus. */
.search {
  width: 100%;
  max-width: 420px;
  height: 48px;
  padding: 0 18px;
  border: 1px solid var(--brj-fog);
  border-radius: var(--brj-radius-pill);
  background: var(--brj-white);
  color: inherit;
  font: inherit;
  font-size: 16px;

  &:focus-visible {
    outline: 2px solid var(--brj-flag-blue);
    outline-offset: 1px;
  }
}

.none {
  margin: 24px 0;
}

.group {
  margin-top: 32px;

  h2 {
    margin: 0 0 12px;
    padding-left: 12px;
    border-left: 4px solid var(--game);
    font-size: var(--brj-text-h2);
    font-weight: var(--brj-weight-black);
    line-height: 1.2;

    a {
      color: inherit;
      text-decoration: none;
    }

    a:hover,
    a:focus-visible {
      text-decoration: underline;
    }
  }

  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
}

.team {
  display: flex;
  gap: 12px;
  align-items: center;
  height: 100%;
  min-height: 68px;
  padding: 10px 14px;
  border-radius: var(--brj-radius-lg);
  background: var(--brj-white);
  color: inherit;
  text-decoration: none;

  &:hover {
    background: var(--brj-fake-white);
  }

  &:focus-visible {
    outline: 2px solid var(--brj-flag-blue);
    outline-offset: 2px;
  }
}

.logo {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 40px;
  height: 40px;

  img {
    width: 100%;
    height: 100%;
    min-height: 0;
    object-fit: contain;
  }
}

.text {
  min-width: 0;

  strong {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.sub {
  display: flex;
  flex-wrap: wrap;
  gap: 0 10px;
  color: var(--brj-smoke);
  font-size: var(--brj-text-caption);
}

.live {
  color: #c40000;
  font-weight: var(--brj-weight-bold);
}

[data-theme="dark"] .teams-page {
  color: var(--brj-white);

  .team,
  .search {
    background: rgb(255 255 255 / 8%);
  }

  .team:hover {
    background: rgb(255 255 255 / 12%);
  }

  /* Many logos are black. */
  .logo {
    padding: 4px;
    border-radius: var(--brj-radius-md);
    background: var(--brj-white);
    color: var(--brj-alt-blue);
  }

  .crumbs a,
  .lede,
  .sub {
    color: var(--brj-fog);
  }

  .live {
    color: #ff8a8a;
  }
}
</style>
