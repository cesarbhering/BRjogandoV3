<template>
  <div class="home">
    <!-- Development only, at /?demo: tries out the highlighted match. -->
    <ClientOnly v-if="HighlightDemo && 'demo' in route.query"><component :is="HighlightDemo" /></ClientOnly>

    <!-- HERO + GAME CARDS -->
    <HomeBanner
      size="hero"
      :heading-level="1"
      :title="$t('home.heroTitle')"
      :text="$t('home.heroText')"
      image="/images/home/hero.webp"
      compact-on-mobile
    >
      <!-- Phones: a game picker (button + dropdown) instead of the big cards below. -->
      <div class="mobile-picker"><HomeGamePickerDropdown /></div>
      <!-- Larger screens: the highlighted live match, when one earns it (shared/utils/highlight.js). -->
      <template #aside>
        <v-fade-transition mode="out-in">
          <div v-if="highlight" :key="highlight.id" class="hero-highlight">
            <!-- Why a match without Brazilians is here (owner's text, 2026-12-13). -->
            <p v-if="!hasBrazilianConnection(highlight)" class="highlight-note">{{ $t("home.noBrazilianLive") }}</p>
            <HomeLiveSpotlight :match="highlight" />
          </div>
        </v-fade-transition>
      </template>
    </HomeBanner>
    <div class="home-container game-row-wrap hide-on-mobile">
      <div class="game-row" role="group" :aria-label="$t('home.gamesLabel')">
        <HomeGameCard
          v-for="game in HERO_GAMES"
          :key="game.slug"
          :game="game"
          :count="upcomingCountBySlug[game.slug] || 0"
          :live-count="liveCountBySlug[game.slug] || 0"
          :selected="selectedGame === game.slug"
          @select="toggleGame"
          @unavailable="showUnavailable"
        />
      </div>
    </div>

    <v-snackbar v-model="toast.open" :timeout="3500" location="bottom" color="#040c2d">
      {{ toast.text }}
    </v-snackbar>

    <!-- Surf (useSurf): an event on now, above the filters (owner, 2026-12-15); not under a game or the bookmarks filter. -->
    <v-expand-transition>
      <div v-if="surfLive.length" class="home-container surf-live">
        <SurfLiveStrip v-for="event in surfLive" :key="event.key" :event="event" />
      </div>
    </v-expand-transition>

    <!-- UFC (useUfc): the event of the week, with Brazilians on the card; hidden by the same filters as surf. -->
    <v-expand-transition>
      <div v-if="ufcStrip" class="home-container ufc-week">
        <UfcStrip :event="ufcStrip" />
      </div>
    </v-expand-transition>

    <!-- PARTIDAS EM ALTA (live matches) -->
    <!-- Filters for both lists (live and upcoming), so they sit above the first one. -->
    <div class="filter-chips home-container" role="group" :aria-label="$t('home.filtersLabel')">
      <button
        type="button"
        class="filter-chip"
        :class="{ 'is-active': showOnlyBrazilian }"
        :aria-pressed="showOnlyBrazilian"
        @click="showOnlyBrazilian = !showOnlyBrazilian"
      >
        <img src="~/assets/image/br-flag.svg" alt="" class="chip-flag" />
        {{ $t("home.onlyBrazilian") }}
      </button>
      <!-- Bookmarked matches only, with those of followed teams. Disabled until something is bookmarked or
           followed; the hint says how. While it's on, the followed teams are listed below. -->
      <button
        type="button"
        class="filter-chip"
        :class="{ 'is-active': showOnlyBookmarked, 'is-disabled': !hasSaved }"
        :aria-pressed="showOnlyBookmarked"
        :aria-disabled="!hasSaved || undefined"
        :title="hasSaved ? undefined : $t('bookmarks.hint')"
        @click="hasSaved && (showOnlyBookmarked = !showOnlyBookmarked)"
      >
        <v-icon size="16" aria-hidden="true">{{ showOnlyBookmarked ? "mdi-bookmark" : "mdi-bookmark-outline" }}</v-icon>
        {{ $t("bookmarks.filter") }}
        <span v-if="bookmarkCount" class="chip-count">{{ bookmarkCount }}</span>
      </button>
      <!-- Only while something is filtered (these two or the game): clears everything at once. -->
      <v-expand-x-transition>
        <button v-if="hasFilters" type="button" class="filter-chip filter-reset" @click="resetFilters">
          <v-icon size="16" aria-hidden="true">mdi-close</v-icon>
          {{ $t("home.resetFilters") }}
        </button>
      </v-expand-x-transition>
    </div>
    <v-expand-transition>
      <div v-if="showOnlyBookmarked && followCount" class="home-container">
        <HomeFollowedTeams class="followed-teams" />
      </div>
    </v-expand-transition>

    <!-- Not there at all while nothing is live, or nothing live passes the filters (owner, 2026-12-12). -->
    <v-expand-transition>
      <div v-if="!gamesStore.loaded.running || (wide ? boardMatches : liveMatches).length" class="live-section">
        <section id="partidas-ao-vivo" class="home-section" aria-labelledby="live-title">
          <h2 id="live-title" class="section-title home-container">{{ $t("home.liveMatches") }}</h2>
          <!-- The board spans the whole window (not the content width), so big screens show more matches. -->
          <div v-if="!gamesStore.loaded.running" class="live-wide live-skeletons">
            <v-skeleton-loader class="live-skeleton is-hero" type="image" />
            <v-skeleton-loader v-for="n in 4" :key="n" class="live-skeleton" type="image" />
          </div>
          <template v-else>
            <!-- Phones: a live board, one row per match; larger screens: a spotlight and tiles. -->
            <div class="live-mobile">
              <HomeLiveList :matches="liveMatches" />
            </div>
            <div class="live-wide hide-on-mobile">
              <HomeLiveBoard v-if="boardMatches.length" :matches="boardMatches" :spotlight="!highlight" />
            </div>
          </template>
        </section>
      </div>
    </v-expand-transition>

    <!-- PRÓXIMAS PARTIDAS -->
    <section id="proximas-partidas" class="home-section home-container" aria-labelledby="upcoming-title">
      <h2 id="upcoming-title" class="section-title">{{ $t("home.upcomingMatches") }}</h2>


      <!-- The sidebar (chat + recent matches) sits in the right column; match cards fill the rest. -->
      <div ref="upcomingGrid" class="upcoming-grid">
        <aside class="upcoming-sidebar" :aria-label="$t('home.sidebarLabel')">
          <div class="sidebar-chat">
            <ChatDock />
          </div>
          <div class="sidebar-recent">
            <HomeRecentMatches :matches="gamesStore.pastMatches" :loading="!gamesStore.loaded.past" />
          </div>
        </aside>

        <template v-if="!gamesStore.loaded.upcoming">
          <v-skeleton-loader v-for="n in 6" :key="`s${n}`" class="upcoming-skeleton" type="image, article" />
        </template>
        <p v-else-if="!upcomingMatches.length" class="section-empty upcoming-empty">
          {{ showOnlyBookmarked ? $t("bookmarks.noneUpcoming") : $t("home.noUpcomingMatches") }}
        </p>
        <!-- Phones: an agenda (matches by day on a timeline) instead of the cards. -->
        <div v-else-if="phone" class="phone-upcoming">
          <HomeUpcomingAgenda :matches="visibleUpcoming" :events="surfUpcoming" />
        </div>
        <template v-for="(item, index) in upcomingCards" v-else :key="item.key">
          <SurfEventCard v-if="item.event" :event="item.event" :class="{ 'is-revealed': index >= revealedFrom }" />
          <CardsBig v-else :match-info="item.match" :class="{ 'is-revealed': index >= revealedFrom }" />
        </template>
        <!-- Inside the grid, so on phones it stays with the cards, before the chat and recent results. -->
        <div v-if="hiddenUpcomingCount > 0" class="load-more">
          <button
            type="button"
            class="load-more-button"
            :class="{ 'is-loading': loadingMore }"
            :aria-busy="loadingMore"
            :disabled="loadingMore"
            @click="loadMoreUpcoming"
          >
            <template v-if="loadingMore">
              <v-progress-circular size="18" width="2" indeterminate />
              {{ $t("home.loadingMore") }}
            </template>
            <template v-else>
              {{ $t("home.loadMore") }}
              <FaIcon name="chevron-down" />
            </template>
          </button>
        </div>
      </div>

    </section>

    <!-- NOTÍCIAS RECENTES -->
    <section v-if="articles.length" class="home-section home-container" aria-labelledby="news-title">
      <h2 id="news-title" class="section-title">{{ $t("home.news") }}</h2>
      <div class="news-grid">
        <HomeNewsCard v-for="article in articles" :key="article.id" :article="article" />
      </div>
    </section>

    <HomeBanner
      class="closing-banner"
      :title="$t('home.bannerTitle')"
      :text="$t('home.bannerText')"
      image="/images/home/banner.webp"
    />
  </div>
</template>

<script setup>
import { useDisplay } from "vuetify";
import { useGamesStore } from "~/stores/games";
import { gameSectionHash } from "~/utils/games";
import { HERO_GAMES, findGame } from "#shared/utils/games";
import { hasBrazilianConnection } from "~/utils/brazil";
import { isSTier } from "~/utils/liveMatch";
import { pickHighlight } from "#shared/utils/highlight";
import { cancelSmoothScroll } from "~/utils/smoothScroll";
import newsData from "~/data/news.json";
import { isApp } from "~/utils/platform";

// A constant in the production build, which then leaves the component out.
const HighlightDemo = import.meta.dev ? defineAsyncComponent(() => import("~/components/dev/HighlightDemo.vue")) : null;

const gamesStore = useGamesStore();
const { width } = useDisplay();
const route = useRoute();
const router = useRouter();
const { t } = useI18n();

// The server renders the lists into the HTML (search engines and AI agents read only that; people
// see matches before JavaScript runs). Only the first upcoming matches go in the page, enough for the
// first screen of cards (of the ?game= filter when there is one); the browser then loads the rest.
const UPCOMING_IN_PAGE = 24;
const serverLists = import.meta.server
  ? gamesStore.loadForServer((list) => {
      const game = findGame(route.query.game) ? route.query.game : null;
      return (game ? list.filter((m) => m.videogame?.slug === game) : list).slice(0, UPCOMING_IN_PAGE);
    })
  : null;

// Title and share tags: the home page, or the match in ?match= (links shared as /partida/<id>).
await Promise.all([usePageSeo(), serverLists]);

onMounted(() => gamesStore.fetchAll());

// Live scores, matches going live and new results arrive while the page is open.
let stopLiveUpdates = null;
onMounted(() => (stopLiveUpdates = gamesStore.startLiveUpdates()));
onBeforeUnmount(() => stopLiveUpdates?.());

// ---- Filters ---------------------------------------------------------------

const showOnlyBrazilian = ref(false);

// Bookmarked matches only (useBookmarks: kept in this browser). Switches itself off when the last
// bookmark goes (removed, or the match ended), so the lists don't stay empty for no visible reason; but not
// while a team is followed: it just has no match listed now, and the teams are shown under the filters.
const { isBookmarked, count: bookmarkCount } = useBookmarks();
const showOnlyBookmarked = ref(false);
const { count: followCount } = useFollows();
const hasSaved = computed(() => bookmarkCount.value > 0 || followCount.value > 0);
watch(hasSaved, (has) => !has && (showOnlyBookmarked.value = false));

// The game filter lives in the URL (?game=slug), so the header menu can link to it.
const selectedGame = computed(() => (findGame(route.query.game) ? route.query.game : null));

// The live matches in the section below the filters: without the one beside the banner.
const listedLive = () => (wide.value ? notHighlighted : (list) => list)(brazilFilter(gamesStore.runningMatches));

// Filtering scrolls to the game's live matches when it has some, to its upcoming matches otherwise.
function toggleGame(slug) {
  const query = { ...route.query };
  if (selectedGame.value === slug) delete query.game;
  else query.game = slug;
  router.replace({ query, hash: query.game ? gameSectionHash(query.game, listedLive()) : "#proximas-partidas" });
}

const hasFilters = computed(() => showOnlyBrazilian.value || showOnlyBookmarked.value || !!selectedGame.value);
function resetFilters() {
  cancelSmoothScroll(); // choosing a game holds the page on its section for a while; let go before the lists grow
  showOnlyBrazilian.value = false;
  showOnlyBookmarked.value = false;
  if (!selectedGame.value) return;
  const { game, ...query } = route.query;
  router.replace({ query, state: { keepScroll: true } }); // plugins/scroll.client.js: the page stays put
}

// Arriving with ?game= from another page (the header menu there can't know what is live): once the
// live list loads, retarget the scroll to the live matches if the game has some.
onMounted(() => {
  if (!selectedGame.value || !route.hash) return;
  const stopWatching = watch(
    () => gamesStore.loaded.running,
    (loaded) => {
      if (!loaded) return;
      queueMicrotask(() => stopWatching());
      const hash = gameSectionHash(selectedGame.value, listedLive());
      if (hash !== route.hash) router.replace({ query: route.query, hash });
    },
    { immediate: true }
  );
});

const brazilFilter = (matches) => {
  let list = showOnlyBrazilian.value ? matches.filter((match) => hasBrazilianConnection(match)) : matches;
  if (showOnlyBookmarked.value) list = list.filter((match) => isBookmarked(match));
  return list;
};

const byGame = (matches) => (selectedGame.value ? matches.filter((m) => m.videogame?.slug === selectedGame.value) : matches);

// Live matches: S-tier (the biggest events) first, then each group by audience, most watched first
// (useViewers; matches without a count keep the server's order, by start time, after the counted
// ones). Counts arrive after hydration, so the server's order is S-tier then start time.
const { matchViewers, watchViewers } = useViewers();
let stopViewers = null;
onMounted(() => (stopViewers = watchViewers()));
onBeforeUnmount(() => stopViewers?.());
const sortLive = (list) => {
  const byAudience = (matches) => matches.map((m) => [m, matchViewers(m) ?? -1]).sort((a, b) => b[1] - a[1]).map(([m]) => m);
  return [...byAudience(list.filter(isSTier)), ...byAudience(list.filter((match) => !isSTier(match)))];
};
const liveMatches = computed(() => sortLive(byGame(brazilFilter(gamesStore.runningMatches))));

// The match beside the banner: of everything live, whatever the filters say (they are below it), and then not
// repeated in the board. Phones have no such place, so their list keeps it.
const highlight = computed(() => pickHighlight(sortLive(gamesStore.runningMatches), { isBrazilian: (match) => hasBrazilianConnection(match), viewers: matchViewers }));
const notHighlighted = (matches) => matches.filter((match) => match.id !== highlight.value?.id);
const boardMatches = computed(() => notHighlighted(liveMatches.value));
const wide = computed(() => width.value > 960);

// ---- The next 72 hours (owner, 2026-12-15) --------------------------------------
// The upcoming list, its game counts and surf's events show only what starts within UPCOMING_WINDOW_MS: a match
// weeks away isn't news on the home page (game and team pages keep theirs). "now" is the server's render time until
// hydration, so both renders agree, then the visitor's clock, a minute at a time, so matches come in as time passes.
const UPCOMING_WINDOW_MS = 72 * 60 * 60 * 1000;
const { initialNow } = useClientTime();
const now = ref(initialNow());
let nowTimer = null;
onMounted(() => {
  now.value = Date.now();
  nowTimer = setInterval(() => (now.value = Date.now()), 60_000);
});
onBeforeUnmount(() => clearInterval(nowTimer));
const startsSoon = (match) => {
  const at = Date.parse(match.begin_at || match.scheduled_at || "");
  return at > 0 && at - now.value <= UPCOMING_WINDOW_MS;
};
const soonUpcoming = computed(() => gamesStore.upcomingMatches.filter(startsSoon));

const upcomingMatches = computed(() => {
  return byGame(brazilFilter(soonUpcoming.value));
});

// ---- Surf (option B, owner 2026-12-15) -----------------------------------------
// Events on now get a strip above the live matches; the next ones a card among the upcoming matches, by their first
// day. Surf always has Brazilians, so the Brazilian filter keeps it; a game or the bookmarks filter hides it.
// The phone app has its own home page (app/mobile/pages/index.vue), with the same rules.
const surf = useSurf();
const surfShown = computed(() => !isApp && !selectedGame.value && !showOnlyBookmarked.value);
const surfLive = computed(() => (surfShown.value ? surf.value.live : []));

// ---- UFC (owner, 2026-12-16) ---------------------------------------------------
// One strip: the event on now, just over, or the next of this week. It has no card among the upcoming matches: the
// strip already covers those 72 hours. /ufc lists the events further away.
const { data: ufc } = useUfc();
const ufcStrip = computed(() => (!isApp && !selectedGame.value && !showOnlyBookmarked.value ? ufc.value.strip : null));

// ---- Upcoming: load more ----------------------------------------------------
// The grid starts with the cards beside the sidebar plus one full row under it, so the news below
// isn't pushed far down; "Load more" adds three rows at a time. Columns follow the grid's CSS breakpoints.
const SIDEBAR_ROWS = 6;
const phone = computed(() => width.value <= 700);
const gridColumns = computed(() => (width.value > 1279 ? 4 : width.value > 999 ? 3 : 2));
const initialUpcoming = computed(() => {
  // Phones: two columns, the chat and recent results come after the cards; start with three rows.
  if (phone.value) return 6;
  return (gridColumns.value - 1) * SIDEBAR_ROWS + gridColumns.value;
});
const extraBatches = ref(0);
const upcomingLimit = computed(() => initialUpcoming.value + extraBatches.value * gridColumns.value * 3);
const visibleUpcoming = computed(() => upcomingMatches.value.slice(0, upcomingLimit.value));
// The events up to the last match shown (all of them once every match is): "Load more" brings later ones in order.
const surfUpcoming = computed(() => {
  if (!surfShown.value) return [];
  const last = hiddenUpcomingCount.value > 0 ? visibleUpcoming.value.at(-1) : null;
  const until = last ? new Date(last.begin_at || last.scheduled_at).toISOString().slice(0, 10) : "9999";
  return surf.value.upcoming.filter((event) => event.start <= until && Date.parse(`${event.start}T00:00:00Z`) - now.value <= UPCOMING_WINDOW_MS);
});
// Cards in time order: an event before the matches of its first day.
const upcomingCards = computed(() => {
  const cards = visibleUpcoming.value.map((match) => ({ key: match.id, match, day: new Date(match.begin_at || match.scheduled_at).toISOString().slice(0, 10) }));
  for (const event of surfUpcoming.value) {
    const at = cards.findIndex((card) => card.match && card.day >= event.start);
    cards.splice(at === -1 ? cards.length : at, 0, { key: `surf-${event.key}`, event });
  }
  return cards;
});
const hiddenUpcomingCount = computed(() => upcomingMatches.value.length - visibleUpcoming.value.length);
// A new filter starts from the first batch again.
watch([selectedGame, showOnlyBrazilian, showOnlyBookmarked], () => {
  extraBatches.value = 0;
  revealedFrom.value = Infinity;
});

// Cards from this index on fade in (the ones the last "Load more" revealed).
const revealedFrom = ref(Infinity);
const loadingMore = ref(false);
const upcomingGrid = ref(null);
const EXPAND_MS = 600;

// The matches are already loaded, so the short loading state is only feedback; then the grid
// grows from its old height to the new one instead of jumping.
async function loadMoreUpcoming() {
  if (loadingMore.value) return;
  loadingMore.value = true;
  await new Promise((resolve) => setTimeout(resolve, 450));

  const grid = upcomingGrid.value;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const from = grid.offsetHeight;
  revealedFrom.value = upcomingCards.value.length; // cards, surf events among them
  if (!reducedMotion) {
    grid.style.height = `${from}px`;
    grid.style.overflow = "hidden";
  }
  extraBatches.value++;
  await nextTick();
  loadingMore.value = false;
  if (reducedMotion) return;

  // Natural height (scrollHeight would include the revealed cards' slide-up offset).
  grid.style.height = "auto";
  const to = grid.offsetHeight;
  grid.style.height = `${from}px`;
  grid.offsetHeight; // apply the start height before transitioning
  grid.style.transition = `height ${EXPAND_MS}ms cubic-bezier(0.4, 0, 0.2, 1)`;
  requestAnimationFrame(() => (grid.style.height = `${to}px`));
  setTimeout(() => {
    grid.style.removeProperty("height");
    grid.style.removeProperty("overflow");
    grid.style.removeProperty("transition");
  }, EXPAND_MS + 50);
}

// Matches per game, for the game cards.
function countBySlug(matches) {
  const counts = {};
  for (const match of matches) {
    const slug = match.videogame?.slug;
    counts[slug] = (counts[slug] || 0) + 1;
  }
  return counts;
}
const upcomingCountBySlug = computed(() => countBySlug(soonUpcoming.value));
const liveCountBySlug = computed(() => countBySlug(gamesStore.runningMatches));

// A game card without live or upcoming matches can't filter; it explains why instead.
const toast = reactive({ open: false, text: "" });
function showUnavailable(game) {
  toast.text = t("home.noMatchesForGame", { game: game.name });
  toast.open = true;
}

// ---- News ------------------------------------------------------------------

// The newest articles from the external sites (server/news/sources.js), read on the server
// because of CORS. The API answers from its cache, so this never holds up the page; when the
// server rendered before the cache was filled, the browser asks again and waits for it.
const { data: externalNews } = useFetch("/api/news", {
  key: "external-news",
  default: () => ({ articles: [] }),
});
onMounted(async () => {
  if (externalNews.value.articles.length) return;
  externalNews.value = await $fetch("/api/news", { query: { wait: 1 } }).catch(() => externalNews.value);
});

// External articles plus our own published ones from data/news.json, newest first.
const articles = computed(() =>
  [...externalNews.value.articles, ...newsData.articles.filter((article) => article.published)]
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .slice(0, 8)
);
</script>

<style lang="scss" scoped>
/* Three card rows match the chat height (702px). */
$card-height: 218px;
$card-height-phone: 180px;
$gap: 24px;

.home {
  background-color: var(--brj-cold-gray);
  font-family: var(--brj-font);
}

.home-container {
  width: 100%;
  max-width: calc(var(--brj-content-width) + 2 * var(--brj-gutter));
  margin-right: auto;
  margin-left: auto;
  padding-right: var(--brj-gutter);
  padding-left: var(--brj-gutter);
}

.home-section {
  margin-top: 48px;
  scroll-margin-top: 96px;
}

/* UFC's strip, under surf's when both are on. */
.ufc-week {
  padding-top: 20px;
}

/* Surf's strip, above the live matches. */
.surf-live {
  display: grid;
  gap: 12px;
  margin-top: 24px;
}

/* Holds the section's top margin, so it grows and shrinks with it. */
.live-section {
  display: flow-root;
}

.section-title {
  margin: 0 auto $gap;
  color: var(--brj-flag-blue);
  font-size: var(--brj-text-hero);
  font-weight: var(--brj-weight-black);
  line-height: 1.5;
  text-align: center;
}

.section-empty {
  margin: 0;
  color: var(--brj-smoke);
  font-size: var(--brj-text-body);
  text-align: center;
}

/* ---- Mobile game picker (replaces the game cards on small screens) ---- */
.mobile-picker {
  @media (min-width: 961px) {
    display: none;
  }
}

.game-row-wrap.hide-on-mobile,
.live-wide.hide-on-mobile {
  @media (max-width: 960px) {
    display: none;
  }
}

.live-mobile {
  @media (min-width: 961px) {
    display: none;
  }
}

/* ---- The highlighted live match, beside the banner's text ---- */
.hero-highlight {
  position: relative;
  width: clamp(400px, 44vw, 580px);
  height: 284px;
  margin: -28px 0 -12px; /* keeps clear of the game cards, and never makes the banner taller */
}

/* In the space above the match, so the match stays in the same place with or without it. */
.highlight-note {
  position: absolute;
  right: 0;
  bottom: calc(100% + 8px);
  left: 0;
  margin: 0;
  color: var(--brj-white);
  font-size: 13px;
  line-height: 1.35;
  text-shadow: 0 1px 4px rgb(4 12 45 / 80%);
}

/* ---- Game cards, overlapping the bottom of the hero ---- */
.game-row-wrap {
  position: relative;
  margin-top: -149px;
}

.game-row {
  display: flex;
  justify-content: space-between;
  gap: $gap;

  @media (max-width: 1279px) {
    justify-content: flex-start;
    margin: 0 calc(-1 * var(--brj-gutter));
    padding: 8px var(--brj-gutter) 12px;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    scrollbar-width: none; /* swiped, not dragged */

    > * {
      scroll-snap-align: start;
    }
  }
}

/* ---- Partidas em alta ---- */
.live-wide {
  width: 100%;
  padding-right: var(--brj-gutter);
  padding-left: var(--brj-gutter);
}

/* Loading: the board's shape (a spotlight two columns wide and two rows tall, tiles beside it). */
.live-skeletons {
  display: grid;
  grid-auto-rows: 158px;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: $gap;
}

.live-skeleton {
  height: 100%;
  border-radius: var(--brj-radius-md);

  &.is-hero {
    grid-row: span 2;
    grid-column: span 2;
  }
}

/* ---- Filter chips (design: chip, Component 156) ---- */
/* Above the live matches (they filter both lists); the live section's own top margin follows. */
.filter-chips {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 13px;
  margin-top: 40px;
  margin-bottom: -16px;
}

.filter-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  padding: 6px 12px;
  border: 1px solid var(--brj-alt-blue);
  border-radius: var(--brj-radius-pill);
  background: transparent;
  color: var(--brj-alt-blue);
  font-family: var(--brj-font);
  font-size: var(--brj-text-small);
  cursor: pointer;

  .fa-icon {
    font-size: var(--brj-icon-sm);
  }

  &.is-active {
    background: var(--brj-alt-blue);
    color: var(--brj-white);
  }

  &.filter-reset {
    border-style: dashed;
    white-space: nowrap;
  }

  /* Nothing bookmarked yet: visible (so people learn it exists) but inert. */
  &.is-disabled {
    opacity: 0.45;
    cursor: default;
  }

  &:focus-visible {
    outline: 2px solid var(--brj-flag-blue);
    outline-offset: 2px;
  }
}

/* Padding, not margin, so the expand transition measures it; clears the chips' negative margin. */
.followed-teams {
  padding-top: 32px;
}

.chip-count {
  min-width: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--brj-flag-green);
  color: var(--brj-white);
  font-size: 11px;
  font-weight: var(--brj-weight-bold);
  line-height: 18px;
  text-align: center;
}

.chip-flag {
  width: 18px;
  height: auto;
}

/* ---- Próximas partidas: cards fill the space under the sidebar ---- */
.upcoming-grid {
  display: grid;
  /* Three cards per row beside the sidebar on desktop. Rows take their content's height: cards are */
  /* $card-height each, and "Load more" (also in the grid) only its own. */
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: $gap;

  > :deep(.big-card),
  > .upcoming-skeleton {
    height: $card-height;
  }

  @media (max-width: 1279px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  @media (max-width: 999px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  /* Phones: two narrower cards per row (Big.vue has a compact layout for this width). */
  @media (max-width: 700px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;

    > :deep(.big-card),
    > .upcoming-skeleton {
      height: $card-height-phone;
    }
  }
}

/* Right column, six card rows tall: chat (three rows) on top, recent matches (three rows) below. */
.upcoming-sidebar {
  display: flex;
  flex-direction: column;
  gap: $gap;
  grid-column: -2;
  grid-row: 1 / span 6;
  min-height: 0;

  /* One column (phones): after every card and "Load more", so the page reads live matches, upcoming */
  /* matches, chat, recent results, news. */
  @media (max-width: 700px) {
    grid-column: 1 / -1;
    grid-row: auto;
    order: 1;
  }
}

.sidebar-chat,
.sidebar-recent {
  flex-shrink: 0;
  height: calc(3 * #{$card-height} + 2 * #{$gap});
}

/* Phones: the chat a comfortable fixed height, recent results as tall as their rows. */
@media (max-width: 700px) {
  .sidebar-chat {
    height: 460px;
  }

  .sidebar-recent {
    height: auto;
  }
}

.upcoming-skeleton {
  border-radius: var(--brj-radius-md);
}

.upcoming-empty {
  grid-column: 1 / -2;
  align-self: center;

  @media (max-width: 700px) {
    grid-column: 1 / -1;
  }
}

.phone-upcoming {
  grid-column: 1 / -1;
}

.load-more {
  display: flex;
  grid-column: 1 / -1;
  justify-content: center;
  margin-top: 8px;
}

/* Cards revealed by "Load more" fade up as the grid expands. */
.upcoming-grid > .is-revealed {
  animation: reveal-card 0.5s ease both;
}

@keyframes reveal-card {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .upcoming-grid > .is-revealed {
    animation: none;
  }
}

.load-more-button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 48px;
  padding: 0 32px;
  border: 0;
  border-radius: var(--brj-radius-pill);
  background: var(--brj-flag-blue);
  color: var(--brj-white);
  font-family: var(--brj-font);
  font-size: var(--brj-text-body);
  font-weight: var(--brj-weight-bold);
  cursor: pointer;
  transition: background-color 0.15s;

  .fa-icon {
    font-size: var(--brj-icon-sm);
  }

  &:hover:not(:disabled) {
    background: var(--brj-alt-blue);
  }

  &.is-loading {
    cursor: progress;
    opacity: 0.85;
  }

  &:focus-visible {
    outline: 2px solid var(--brj-flag-yellow);
    outline-offset: 2px;
  }
}

[data-theme="dark"] .load-more-button {
  background: #1976d2;

  &:hover {
    background: #1565c0;
  }
}

/* ---- Notícias Recentes ---- */
.news-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: $gap;

  @media (max-width: 1100px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @media (max-width: 600px) {
    grid-template-columns: minmax(0, 1fr);
  }
}

.closing-banner {
  margin-top: 64px;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

/* ---- Dark mode (not part of the design system yet) ---- */
[data-theme="dark"] .home {
  background-color: var(--bg-primary, #0a0a0a) !important;
}

[data-theme="dark"] .section-title {
  color: var(--text-primary, #ffffff) !important;
}

[data-theme="dark"] .section-empty {
  color: #b0b0b0;
}

[data-theme="dark"] .filter-chip {
  border-color: #90caf9;
  color: #90caf9;

  &.is-active {
    background: #1976d2;
    border-color: #1976d2;
    color: #ffffff;
  }
}

[data-theme="dark"] .v-sheet,
[data-theme="dark"] .v-slide-group {
  background-color: transparent !important;
}
</style>
