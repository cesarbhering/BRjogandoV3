<!-- A game's page: /jogos/<page> (Portuguese) or /en/jogos/<page> (English), e.g. /jogos/counter-strike.
     The header's "Jogos" menu leads here.

     Rendered on the server (crawlers and AI agents read the HTML): the game's live matches, the next
     ones (Brasília time until hydration, see useClientTime) and recent results, which join the live
     lists with the match archive, so the page keeps its results after they leave the home page. Two
     sentences answer "what's on" and "when is the next one" on their own. While open, the lists refresh
     every minute and the live list shows viewer counts. -->
<template>
  <div class="game-page" :style="{ '--game': game.color }">
    <header class="hero">
      <img class="hero-art" :src="gameImage(game.slug)" alt="" width="1200" height="400" />
      <div class="hero-inner">
        <nav class="crumbs" :aria-label="$t('matchPage.breadcrumb')">
          <NuxtLinkLocale to="/">{{ $t("nav.home") }}</NuxtLinkLocale>
          <span aria-hidden="true">›</span>
          <NuxtLinkLocale to="/jogos">{{ $t("nav.games") }}</NuxtLinkLocale>
        </nav>
        <h1>{{ game.name }}</h1>
        <p class="lede">{{ $t(game.tournaments ? "gamePage.ledePlayers" : "gamePage.lede") }}</p>
        <p class="answer">{{ answer }}</p>
      </div>
    </header>

    <div class="body">
      <div class="main">
        <!-- Only while something is live; the sentence above says when nothing is. -->
        <v-expand-transition>
          <section v-if="data.running.length" class="is-live" aria-labelledby="game-live">
            <h2 id="game-live" class="block-title"><span class="live-dot" aria-hidden="true" />{{ $t("gamePage.live") }}</h2>
            <HomeLiveList :matches="running" class="game-live" />
          </section>
        </v-expand-transition>

        <section aria-labelledby="game-upcoming">
          <h2 id="game-upcoming" class="block-title">{{ $t("gamePage.upcoming") }}</h2>
          <HomeUpcomingAgenda v-if="data.upcoming.length" :matches="data.upcoming" />
          <p v-else class="empty">{{ game.tournaments ? $t("gamePage.calledOnTheDay") : $t("gamePage.noUpcoming", { game: game.name }) }}</p>
        </section>

        <!-- Fighting games: the tournaments, since their matches seldom have a time of their own. -->
        <section v-if="game.tournaments" class="tournaments" aria-labelledby="game-tournaments">
          <h2 id="game-tournaments" class="block-title">{{ $t("gamePage.tournaments") }}</h2>
          <p v-if="!data.tournaments?.length" class="empty">{{ $t("gamePage.noTournaments") }}</p>
          <ul v-else>
            <li v-for="event in data.tournaments" :key="event.id">
              <a :href="event.url" target="_blank" rel="noopener">
                <time :datetime="event.start"><strong>{{ onDay(event, { day: "2-digit" }) }}</strong>{{ onDay(event, { month: "short" }) }}</time>
                <span class="event-text">
                  <strong>{{ event.name }}</strong>
                  <span>{{ placeOf(event) }}<template v-if="event.entrants"> · {{ $t("gamePage.entrants", event.entrants) }}</template></span>
                </span>
                <span v-if="event.live" class="event-live">{{ $t("gamePage.live") }}</span>
                <span v-else-if="event.tier === 's'" class="event-tier">★ {{ $t("cards.sTier") }}</span>
              </a>
            </li>
          </ul>
        </section>
      </div>

      <aside class="side">
        <HomeRecentMatches :matches="data.past" :rows="15" :title="$t('gamePage.results')" natural />

        <nav class="others" :aria-label="$t('gamePage.otherGames')">
          <h2 class="block-title">{{ $t("gamePage.otherGames") }}</h2>
          <ul>
            <li v-for="other in otherGames" :key="other.slug">
              <NuxtLinkLocale :to="`/jogos/${other.page}`" :style="{ '--game': other.color }">{{ other.name }}</NuxtLinkLocale>
            </li>
          </ul>
        </nav>
      </aside>
    </div>
  </div>
</template>

<script setup>
import { FEATURED_GAMES, findGameByPage } from "#shared/utils/games";
import { translateRound } from "#shared/utils/rounds";
import { gameImage } from "~/utils/games";
import { BRT } from "~/composables/useClientTime";
import { isSTier } from "~/utils/liveMatch";

const route = useRoute();
const { t, locale } = useI18n();
const localePath = useLocalePath();
const game = findGameByPage(String(route.params.game));
if (!game) throw createError({ statusCode: 404, statusMessage: "Game not found" });

const { data, refresh } = await useAsyncData(`game-${game.page}`, () => $fetch(`/api/games/${game.page}`), {
  default: () => ({ running: [], upcoming: [], past: [] }),
});

// Fresh scores and new matches while the page is open (paused while the tab is hidden), and viewer counts.
const { matchViewers, watchViewers } = useViewers();
let timer = null;
let stopViewers = null;
onMounted(() => {
  timer = setInterval(() => !document.hidden && refresh(), 60_000);
  stopViewers = watchViewers();
});
onBeforeUnmount(() => {
  clearInterval(timer);
  stopViewers?.();
});

// Live: S-tier first, then most watched, as on the home page.
const running = computed(() => {
  const byAudience = (list) => list.map((m) => [m, matchViewers(m) ?? -1]).sort((a, b) => b[1] - a[1]).map(([m]) => m);
  return [...byAudience(data.value.running.filter(isSTier)), ...byAudience(data.value.running.filter((m) => !isSTier(m)))];
});

const otherGames = FEATURED_GAMES.filter((other) => other.slug !== game.slug);

// ---- The answer sentences (search snippets, AI answers): always in Brasília time, and said so ----
const when = (match) => {
  const at = new Date(match.begin_at || match.scheduled_at);
  return {
    date: at.toLocaleDateString(locale.value, { timeZone: BRT, weekday: "long", day: "numeric", month: "long" }),
    time: at.toLocaleTimeString(locale.value, { timeZone: BRT, hour: "2-digit", minute: "2-digit", hour12: false }),
  };
};
// A tournament's day is the one where it happens.
const onDay = (event, options) => new Date(event.start).toLocaleDateString(locale.value, { timeZone: event.timeZone || BRT, ...options });
const placeOf = (event) => {
  if (event.online) return t("gamePage.online");
  const country = event.country ? new Intl.DisplayNames([locale.value], { type: "region" }).of(event.country) : null;
  return [event.city, country].filter(Boolean).join(", ") || t("gamePage.placeUnknown");
};
const teamsOf = (match) => (match.opponents || []).map((o) => o?.opponent?.name).filter(Boolean);
const eventOf = (match) => {
  const stage = match.name?.includes(":") ? translateRound(match.name.split(":")[0].trim(), locale.value) : null;
  return [match.league?.name, match.serie?.full_name || match.serie?.name, stage].filter(Boolean).join(" · ");
};
const answer = computed(() => {
  const counts = `${t("gamePage.liveCount", data.value.running.length)}; ${t("gamePage.upcomingCount", data.value.upcoming.length)}.`;
  const next = data.value.upcoming.find((m) => teamsOf(m).length === 2 && (m.begin_at || m.scheduled_at));
  const nextBr = data.value.upcoming.find((m) => m.brazilian && teamsOf(m).length === 2 && (m.begin_at || m.scheduled_at));
  const sentences = [counts];
  if (next) {
    const [a, b] = teamsOf(next);
    sentences.push(t("gamePage.next", { a, b, ...when(next), event: eventOf(next) }));
  }
  if (nextBr && nextBr !== next) {
    const [a, b] = teamsOf(nextBr);
    sentences.push(t("gamePage.nextBrazilian", { a, b, ...when(nextBr) }));
  }
  const event = data.value.tournaments?.find((e) => !e.live);
  if (event) sentences.push(t("gamePage.nextTournament", { name: event.name, date: onDay(event, { day: "numeric", month: "long", year: "numeric" }), place: placeOf(event) }));
  return sentences.join(" ");
});

// ---- Title, description and structured data ------------------------------------------------
const config = useRuntimeConfig();
const origin = (config.public.siteUrl || useRequestURL().origin).replace(/\/$/, "");
useSimplePageSeo({
  title: () => t("gamePage.title", { game: game.name }),
  description: () => t("gamePage.description", { game: game.name }),
});
useSeoMeta({ ogImage: `${origin}/og-home.png?v=2`, twitterCard: "summary_large_image" });
useHead({
  script: computed(() => [
    {
      key: "ld-game",
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "CollectionPage",
            name: t("gamePage.title", { game: game.name }),
            url: origin + localePath(`/jogos/${game.page}`),
            inLanguage: locale.value,
            about: { "@type": "VideoGame", name: game.name },
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: t("nav.home"), item: origin + localePath("/") },
              { "@type": "ListItem", position: 2, name: t("nav.games"), item: origin + localePath("/jogos") },
              { "@type": "ListItem", position: 3, name: game.name, item: origin + localePath(`/jogos/${game.page}`) },
            ],
          },
          {
            "@type": "ItemList",
            itemListElement: [...data.value.running, ...data.value.upcoming].map((match, index) => ({
              "@type": "ListItem",
              position: index + 1,
              url: origin + localePath(`/partida/${match.id}`),
              name: teamsOf(match).join(" vs ") || match.name,
            })),
          },
        ],
      }),
    },
  ]),
});
</script>

<style lang="scss" scoped>
/* Grey behind the white cards, as on the home page. */
.game-page {
  background: var(--brj-cold-gray);
  font-family: var(--brj-font);
  color: var(--brj-black-piano);
}

/* ---- Hero: the game's artwork under a navy veil, the game's colour as a bottom rule ---- */
.hero {
  position: relative;
  overflow: hidden;
  border-bottom: 4px solid var(--game);
  background: var(--brj-black-piano);
  color: var(--brj-white);
}

.hero-art {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0.35;
}

.hero-inner {
  position: relative;
  max-width: 1180px;
  margin: 0 auto;
  padding: 28px var(--brj-gutter, 16px) 32px;
}

.crumbs {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
  font-size: var(--brj-text-small);

  a {
    color: rgb(255 255 255 / 80%);
  }
}

h1 {
  margin: 0;
  font-size: clamp(2rem, 5vw, 3.25rem);
  font-weight: var(--brj-weight-black);
  line-height: 1.05;
}

.lede {
  margin: 8px 0 0;
  font-size: var(--brj-text-subtitle);
  opacity: 0.9;
}

.answer {
  max-width: 760px;
  margin: 16px 0 0;
  padding-left: 12px;
  border-left: 3px solid var(--brj-flag-yellow);
  line-height: 1.5;
}

/* ---- Body: matches on the left, results and other games on the right ---- */
.body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 32px;
  max-width: 1180px;
  margin: 0 auto;
  padding: 32px var(--brj-gutter, 16px) 48px;
}

.is-live {
  padding-bottom: 32px;
}

.block-title {
  display: flex;
  gap: 8px;
  align-items: center;
  margin: 0 0 12px;
  font-size: var(--brj-text-h2);
  font-weight: var(--brj-weight-black);
  color: var(--brj-alt-blue);
}

.live-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--brj-error);
}

/* The live list brings the phone layout's side margins; here it sits in a column already. */
.game-live {
  margin: 0;
}

.empty {
  margin: 0;
  padding: 16px;
  border-radius: var(--brj-radius-md);
  background: var(--brj-white);
  color: var(--brj-smoke);
}

.tournaments {
  margin-top: 32px;

  ul {
    overflow: hidden;
    margin: 0;
    padding: 0;
    border-radius: var(--brj-radius-lg);
    background: var(--brj-white);
    box-shadow: 0 4px 14px rgb(4 12 45 / 7%);
    list-style: none;
  }

  li + li {
    border-top: 1px solid var(--brj-cold-gray);
  }

  a {
    display: flex;
    gap: 14px;
    align-items: center;
    padding: 12px 16px;
    color: inherit;
    text-decoration: none;

    &:hover {
      background: var(--brj-fake-white);
    }

    &:focus-visible {
      outline: 2px solid var(--brj-flag-blue);
      outline-offset: -2px;
    }
  }

  time {
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    align-items: center;
    width: 48px;
    font-size: 12px;
    line-height: 1.2;
    text-transform: uppercase;

    strong {
      font-size: 22px;
      font-weight: var(--brj-weight-black);
    }
  }
}

.event-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;

  span {
    color: var(--brj-smoke);
    font-size: var(--brj-text-small);
  }
}

.event-tier,
.event-live {
  flex-shrink: 0;
  padding: 2px 8px;
  border-radius: var(--brj-radius-sm);
  background: var(--brj-flag-yellow);
  color: var(--brj-alt-blue);
  font-size: 11px;
  font-weight: var(--brj-weight-bold);
}

.event-live {
  background: var(--brj-error);
  color: var(--brj-white);
}

.side {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.others {
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  a {
    display: inline-block;
    padding: 8px 14px;
    border-left: 4px solid var(--game);
    border-radius: var(--brj-radius-sm);
    background: var(--brj-white);
    color: inherit;
    font-weight: var(--brj-weight-bold);
    text-decoration: none;

    &:hover {
      background: var(--brj-fake-white);
    }
  }
}

[data-theme="dark"] .game-page {
  background: none;
  color: var(--brj-white);

  .tournaments ul {
    background: rgb(255 255 255 / 8%);
  }

  .tournaments li + li {
    border-color: rgb(255 255 255 / 12%);
  }

  .tournaments a:hover {
    background: rgb(255 255 255 / 6%);
  }

  .event-text span {
    color: var(--brj-fog);
  }

  .block-title {
    color: var(--brj-white);
  }

  .empty,
  .others a {
    background: rgb(255 255 255 / 8%);
    color: var(--brj-white);
  }
}

@media (max-width: 960px) {
  .body {
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
    padding-top: 24px;
  }
}
</style>
