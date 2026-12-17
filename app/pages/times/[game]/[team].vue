<!-- A team's page: /times/<game>/<team> (Portuguese) or /en/times/<game>/<team> (English), e.g. /times/cs2/furia
     (shared/utils/teams.js). One organisation's team in one
     game, as PandaScore has them: FURIA's Counter-Strike and Valorant teams are two pages.

     Rendered on the server: two sentences that answer "when does it play" and "how did it go", what is live
     and coming up, the squad, the latest results and, for Counter-Strike, its place in Valve's ranking.
     Data: /api/teams/<game>/<team> (server/live/teamPage.js). Teams that aren't Brazilian have a page too, reached
     from matches, but stay out of search (noindex). -->
<template>
  <div class="team-page" :style="{ '--game': gameColor(team.videogame) }">
    <header class="hero">
      <img v-if="gameArt(team.videogame)" class="hero-art" :src="gameArt(team.videogame)" alt="" width="1200" height="400" />
      <div class="hero-inner">
        <nav class="crumbs" :aria-label="$t('matchPage.breadcrumb')">
          <NuxtLinkLocale to="/">{{ $t("nav.home") }}</NuxtLinkLocale>
          <span aria-hidden="true">›</span>
          <NuxtLinkLocale to="/times">{{ $t("nav.teams") }}</NuxtLinkLocale>
          <template v-if="featured">
            <span aria-hidden="true">›</span>
            <NuxtLinkLocale :to="`/times/${featured.teams}`">{{ featured.short }}</NuxtLinkLocale>
          </template>
        </nav>
        <div class="identity">
          <span class="crest">
            <img v-if="logo" :src="logo" alt="" />
            <TeamInitials v-else :name="team.name" />
          </span>
          <div class="identity-text">
            <h1>{{ team.name }}</h1>
            <p class="facts">
              <img v-if="team.location" :src="teamLogoThumb(false, team.location)" :alt="countryName" :title="countryName" class="flag" />
              <NuxtLinkLocale v-if="gamePath" :to="gamePath">{{ team.videogame.name }}</NuxtLinkLocale>
              <span v-else>{{ team.videogame.name }}</span>
            </p>
          </div>
          <FollowButton :match="{ opponents: [{ type: 'Team', opponent: team }], videogame: team.videogame }" :index="0" class="hero-follow" />
        </div>
        <p class="answer">{{ answer }}</p>
      </div>
    </header>

    <!-- The team in three numbers, over the edge of the hero. -->
    <dl v-if="data.ranking || form.length" class="numbers">
      <div v-if="data.ranking" class="number">
        <dt>{{ $t("teamPage.rank") }}</dt>
        <dd>
          <strong>{{ $t("teamPage.rankPlace", { n: data.ranking.rank }) }}</strong>
          <span v-if="data.ranking.moved != null" class="moved" :class="{ up: data.ranking.moved > 0, down: data.ranking.moved < 0 }">{{ movedText }}</span>
          <a :href="data.ranking.url" target="_blank" rel="noopener" class="source">{{ $t("teamPage.rankSource", { date: rankingDate }) }}</a>
        </dd>
      </div>
      <div v-if="results.length" class="number">
        <dt>{{ $t("teamPage.record", { n: results.length }) }}</dt>
        <dd><strong>{{ wins }}</strong></dd>
      </div>
      <div v-if="form.length" class="number">
        <dt>{{ $t("teamPage.form") }}</dt>
        <dd>
          <ol class="form">
            <li v-for="item in form" :key="item.id" class="outcome" :class="`is-${item.outcome}`" :title="`${$t(`teamPage.${item.outcome}`)} · ${item.other}`">
              <span aria-hidden="true">{{ $t(`teamPage.${item.outcome}Short`) }}</span>
              <span class="sr-only">{{ $t(`teamPage.${item.outcome}`) }}</span>
            </li>
          </ol>
        </dd>
      </div>
    </dl>

    <div class="body">
      <div class="main">
        <v-expand-transition>
          <section v-if="data.running.length" class="is-live" aria-labelledby="team-live">
            <h2 id="team-live" class="block-title"><span class="live-dot" aria-hidden="true" />{{ $t("teamPage.live") }}</h2>
            <HomeLiveList :matches="data.running" class="team-live" />
          </section>
        </v-expand-transition>

        <section aria-labelledby="team-upcoming">
          <h2 id="team-upcoming" class="block-title">{{ $t("teamPage.upcoming") }}</h2>
          <HomeUpcomingAgenda v-if="data.upcoming.length" :matches="data.upcoming" />
          <p v-else class="empty">{{ $t("teamPage.noUpcoming") }}</p>
        </section>

        <section aria-labelledby="team-squad">
          <h2 id="team-squad" class="block-title">{{ $t("teamPage.squad") }}</h2>
          <p v-if="!data.players" class="empty">{{ $t("teamPage.loading") }}</p>
          <p v-else-if="!data.players.length" class="empty">{{ $t("teamPage.noSquad") }}</p>
          <ul v-else class="squad">
            <li v-for="player in data.players" :key="player.id || player.name">
              <!-- A player PandaScore doesn't know has no card to open. -->
              <component
                :is="player.id ? 'button' : 'div'"
                :type="player.id ? 'button' : undefined"
                class="player"
                :aria-label="player.id ? $t('match.openPlayer', { name: player.name }) : undefined"
                @click="player.id && (selected = player)"
              >
                <img v-if="player.image_url" :src="player.image_url" alt="" class="photo" loading="lazy" />
                <span v-else class="photo is-empty"><v-icon size="22" aria-hidden="true">mdi-account</v-icon></span>
                <span class="player-text">
                  <strong>{{ player.name }}</strong>
                  <span class="muted">{{ [player.first_name, player.last_name].filter(Boolean).join(" ") }}</span>
                </span>
                <img v-if="player.nationality" :src="teamLogoThumb(false, player.nationality)" :alt="player.nationality" class="flag" loading="lazy" />
              </component>
            </li>
          </ul>
          <p v-if="data.valveSquad && data.ranking" class="muted squad-source">{{ $t("teamPage.squadSource", { date: rankingDate }) }}</p>
        </section>

        <section v-if="data.news.length" class="news" aria-labelledby="team-news">
          <h2 id="team-news" class="block-title">{{ $t("teamPage.news") }}</h2>
          <ul>
            <li v-for="article in data.news" :key="article.id">
              <a :href="article.link" target="_blank" rel="noopener">{{ article.title }}</a>
              <span class="muted">{{ article.source }}</span>
            </li>
          </ul>
        </section>
      </div>

      <aside class="side">
        <section class="results" aria-labelledby="team-results">
          <h2 id="team-results" class="block-title">{{ $t("teamPage.results") }}</h2>
          <p v-if="!results.length" class="empty">{{ data.players ? $t("teamPage.noResults") : $t("teamPage.loading") }}</p>
          <template v-else>
            <!-- All of them are in the page (crawlers read it); the older ones fold away. -->
            <v-expand-transition v-for="(list, part) in resultParts" :key="part">
              <div v-show="!part || allResults" class="result-part">
              <ul>
                <li v-for="item in list" :key="item.id">
                  <a :href="matchPath(item.id)" class="result" @click="openFromLink($event, item.id)">
                    <span class="outcome" :class="`is-${item.outcome}`">
                      <span aria-hidden="true">{{ $t(`teamPage.${item.outcome}Short`) }}</span>
                      <span class="sr-only">{{ $t(`teamPage.${item.outcome}`) }}</span>
                    </span>
                    <span class="result-text">
                      <strong>{{ item.other }}</strong>
                      <span class="muted">{{ item.league }}</span>
                    </span>
                    <span class="result-end">
                      <strong>{{ item.score }}</strong>
                      <time class="muted" :datetime="item.at">{{ day(item.at) }}</time>
                    </span>
                  </a>
                </li>
              </ul>
              </div>
            </v-expand-transition>
            <button v-if="resultParts.length > 1" type="button" class="more" :aria-expanded="allResults" @click="allResults = !allResults">
              {{ allResults ? $t("teamPage.fewerResults") : $t("teamPage.allResults", { n: results.length }) }}
            </button>
          </template>
        </section>
      </aside>
    </div>

    <v-dialog
      :model-value="selected != null"
      :max-width="mobile ? undefined : 640"
      :fullscreen="mobile"
      :transition="mobile ? 'dialog-bottom-transition' : undefined"
      scrollable
      @update:model-value="(open) => !open && (selected = null)"
      @after-leave="settle"
    >
      <ModalsPlayerCard v-if="shown" :key="shown.id" :player-id="shown.id" :initial="shown" :mobile="mobile" @close="selected = null" />
    </v-dialog>
  </div>
</template>

<script setup>
import { useDisplay } from "vuetify";
import { findGame, gamePagePath } from "#shared/utils/games";
import { translateRound } from "#shared/utils/rounds";
import { gameArt, gameColor } from "~/utils/games";
import { scoreOf } from "~/utils/schedule";
import { BRT } from "~/composables/useClientTime";

const FORM = 5;
const RESULTS = 8; // shown before "all results"
// The score stays on one line.
const scoreText = (a, b) => `${a}\u2060–\u2060${b}`;

const route = useRoute();
const { t, locale } = useI18n();
const localePath = useLocalePath();
const { mobile } = useDisplay();
const { teamLogoThumb } = useLogos();
const { matchPath, openFromLink } = useMatchModal();
const { timeZone } = useClientTime();

const path = `/times/${route.params.game}/${route.params.team}`;
const { data, error, refresh } = await useAsyncData(`team-${path}`, () => $fetch(`/api/teams/${encodeURIComponent(route.params.game)}/${encodeURIComponent(route.params.team)}`));
if (!data.value) {
  const statusCode = error.value?.statusCode === 404 ? 404 : 503;
  throw createError({ statusCode, statusMessage: statusCode === 404 ? "Team not found" : "Could not load the team", fatal: true });
}
const team = computed(() => data.value.team);
// The address changed since this link was made (a new name, say).
if (team.value.path && team.value.path !== path) await navigateTo(localePath(team.value.path), { redirectCode: 301, replace: true });
// The game's crumb, for a featured game: its teams' list.
const featured = computed(() => findGame(team.value.videogame.slug));

// Fresh scores while the page is open; sooner when the squad was still being read (first visit to a team).
const { watchViewers } = useViewers();
let timer = null;
let soon = null;
let stopViewers = null;
onMounted(() => {
  timer = setInterval(() => !document.hidden && refresh(), 60_000);
  if (!data.value.players) soon = setTimeout(refresh, 8000);
  stopViewers = watchViewers();
});
onBeforeUnmount(() => {
  clearInterval(timer);
  clearTimeout(soon);
  stopViewers?.();
});

const selected = ref(null);
const { shown, settle } = useLingering(selected);

const logo = computed(() => teamLogoThumb(team.value.image_url, team.value.location));
const gamePath = computed(() => gamePagePath(team.value.videogame.slug));
const countryName = computed(() => {
  try {
    return new Intl.DisplayNames([locale.value], { type: "region" }).of(team.value.location);
  } catch {
    return team.value.location;
  }
});

// ---- Results, seen from this team -----------------------------------------------------------
const results = computed(() =>
  data.value.past.map((match) => {
    const mine = match.opponents.findIndex((o) => o.opponent?.id === team.value.id);
    const other = match.opponents[1 - mine]?.opponent;
    const walkover = match.forfeit;
    return {
      id: match.id,
      outcome: match.winner_id === team.value.id ? "win" : match.winner_id ? "loss" : "draw",
      other: other?.name || t("match.tbd"),
      league: match.league?.name,
      score: walkover ? t("teamPage.forfeit") : scoreText(scoreOf(match, mine), scoreOf(match, 1 - mine)),
      at: match.end_at || match.begin_at || match.scheduled_at,
      match,
    };
  })
);
const allResults = ref(false);
const resultParts = computed(() => [results.value.slice(0, RESULTS), results.value.slice(RESULTS)].filter((list) => list.length));
const wins = computed(() => results.value.filter((r) => r.outcome === "win").length);
// Read left to right, the latest last, as on league tables.
const form = computed(() => results.value.slice(0, FORM).reverse());

const day = (at) => (at ? new Date(at).toLocaleDateString(locale.value, { timeZone: timeZone.value, day: "2-digit", month: "2-digit" }) : "");
const rankingDate = computed(() => new Date(`${data.value.ranking.date}T12:00:00Z`).toLocaleDateString(locale.value, { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" }));
const movedText = computed(() => {
  const n = data.value.ranking.moved;
  if (!n) return t("teamPage.rankSame");
  return n > 0 ? t("teamPage.rankUp", n) : t("teamPage.rankDown", -n);
});

// ---- The answer sentences (search snippets, AI answers): always in Brasília time, and said so ----
const namesOf = (match) => match.opponents.map((o) => o.opponent?.name || t("match.tbd"));
const eventOf = (match) => {
  const stage = match.name?.includes(":") ? translateRound(match.name.split(":")[0].trim(), locale.value) : null;
  return [match.league?.name, match.serie?.full_name || match.serie?.name, stage].filter(Boolean).join(" · ");
};
const brt = (at, options) => new Date(at).toLocaleString(locale.value, { timeZone: BRT, ...options });
const answer = computed(() => {
  const { running, upcoming } = data.value;
  const sentences = [];
  if (running[0]) {
    const [a, b] = namesOf(running[0]);
    sentences.push(t("teamPage.liveNow", { a, b, event: eventOf(running[0]) }));
  }
  const next = upcoming.find((m) => m.begin_at || m.scheduled_at);
  if (next) {
    const [a, b] = namesOf(next);
    const at = next.begin_at || next.scheduled_at;
    sentences.push(
      t("teamPage.next", {
        a, b,
        date: brt(at, { weekday: "long", day: "numeric", month: "long" }),
        time: brt(at, { hour: "2-digit", minute: "2-digit", hour12: false }),
        event: eventOf(next),
      })
    );
  } else if (!running.length) sentences.push(t("teamPage.noNext", { team: team.value.name, game: team.value.videogame.name }));
  const last = results.value[0];
  if (last?.at) {
    const [a, b] = namesOf(last.match);
    sentences.push(
      t("teamPage.last", {
        a, b,
        score: last.match.forfeit ? t("teamPage.forfeit") : scoreText(scoreOf(last.match, 0), scoreOf(last.match, 1)),
        date: brt(last.at, { day: "numeric", month: "long" }),
        event: eventOf(last.match),
      })
    );
  }
  return sentences.join(" ");
});

// ---- Title, description and structured data ------------------------------------------------
const config = useRuntimeConfig();
const origin = (config.public.siteUrl || useRequestURL().origin).replace(/\/$/, "");
const names = computed(() => ({ team: team.value.name, game: team.value.videogame.name }));
useSimplePageSeo({
  title: () => t("teamPage.title", names.value),
  description: () => `${t("teamPage.description", names.value)} ${answer.value}`.slice(0, 300),
});
useSeoMeta({
  ogImage: `${origin}/og-home.png?v=2`,
  twitterCard: "summary_large_image",
  robots: () => (data.value.indexable ? undefined : "noindex, follow"),
});
useHead({
  script: computed(() => [
    {
      key: "ld-team",
      type: "application/ld+json",
      // "<" is escaped, so nothing in a name can end the script tag.
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "SportsTeam",
            name: team.value.name,
            alternateName: team.value.acronym || undefined,
            sport: team.value.videogame.name,
            url: origin + localePath(team.value.path),
            logo: team.value.image_url || undefined,
            location: team.value.location ? { "@type": "Country", name: countryName.value } : undefined,
            athlete: (data.value.players || []).map((p) => ({
              "@type": "Person",
              name: [p.first_name, p.last_name].filter(Boolean).join(" ") || p.name,
              alternateName: p.name,
              nationality: p.nationality || undefined,
            })),
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: t("nav.home"), item: origin + localePath("/") },
              { "@type": "ListItem", position: 2, name: t("nav.teams"), item: origin + localePath("/times") },
              ...(featured.value ? [{ "@type": "ListItem", position: 3, name: featured.value.short, item: origin + localePath(`/times/${featured.value.teams}`) }] : []),
              { "@type": "ListItem", position: featured.value ? 4 : 3, name: team.value.name, item: origin + localePath(team.value.path) },
            ],
          },
        ],
      }).replaceAll("<", "\\u003c"),
    },
  ]),
});
</script>

<style lang="scss" scoped>
.team-page {
  min-height: 60vh;
  background: var(--brj-cold-gray);
  font-family: var(--brj-font);
  color: var(--brj-black-piano);
}

.sr-only {
  position: absolute;
  overflow: hidden;
  width: 1px;
  height: 1px;
  clip-path: inset(50%);
  white-space: nowrap;
}

.muted {
  color: var(--brj-smoke);
  font-size: var(--brj-text-small);
}

.flag {
  flex-shrink: 0;
  width: 24px;
  height: 17px;
  border-radius: 3px;
  object-fit: cover;
}

/* ---- Hero: as on game pages, with the team's crest ---- */
.hero {
  position: relative;
  overflow: hidden;
  border-bottom: 4px solid var(--game);
  background: var(--brj-alt-blue);
  color: var(--brj-white);
}

.hero-art {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0.22;
}

.hero-inner {
  position: relative;
  max-width: 1180px;
  margin: 0 auto;
  padding: 28px var(--brj-gutter, 16px) 56px;
}

.crumbs {
  display: flex;
  gap: 8px;
  margin-bottom: 20px;
  font-size: var(--brj-text-small);

  a {
    color: rgb(255 255 255 / 80%);
  }
}

.identity {
  display: flex;
  flex-wrap: wrap;
  gap: 16px 24px;
  align-items: center;
}

.crest {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 112px;
  height: 112px;
  padding: 16px;
  border-radius: var(--brj-radius-2xl);
  background: var(--brj-white);
  color: var(--brj-alt-blue);

  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
}

.identity-text {
  min-width: 0;
}

h1 {
  margin: 0;
  font-size: clamp(2rem, 5vw, 3.25rem);
  font-weight: var(--brj-weight-black);
  line-height: 1.05;
  overflow-wrap: anywhere;
}

.facts {
  display: flex;
  gap: 10px;
  align-items: center;
  margin: 8px 0 0;
  font-size: var(--brj-text-subtitle);

  a {
    color: inherit;
  }
}

/* The page's main action: bigger than on a match's scoreboard. */
.hero-follow {
  height: 44px;
  margin-left: auto;
  padding: 0 22px 0 16px;
  font-size: var(--brj-text-button);

  &:not(.is-on) {
    border-color: var(--brj-flag-yellow);
    color: var(--brj-flag-yellow);
  }
}

.answer {
  max-width: 820px;
  margin: 24px 0 0;
  padding-left: 12px;
  border-left: 3px solid var(--brj-flag-yellow);
  line-height: 1.5;
}

/* ---- The numbers: one card over the edge of the hero ---- */
.numbers {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  max-width: calc(1180px - 2 * var(--brj-gutter, 16px));
  margin: -32px auto 0;
  border-radius: var(--brj-radius-lg);
  background: var(--brj-white);
  box-shadow: 0 6px 18px rgb(4 12 45 / 12%);
}

.number {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column-reverse; /* the number first, its label under it; read the other way round */
  justify-content: flex-end;
  gap: 2px;
  padding: 16px 24px;

  & + & {
    border-left: 1px solid var(--brj-cold-gray);
  }

  dt {
    color: var(--brj-smoke);
    font-size: var(--brj-text-small);
  }

  dd {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    align-items: baseline;
    min-height: 40px;
    margin: 0;
  }

  strong {
    font-size: 30px;
    font-weight: var(--brj-weight-black);
    line-height: 40px;
  }
}

.moved {
  font-size: var(--brj-text-small);
  font-weight: var(--brj-weight-bold);

  &.up {
    color: #007a2e;
  }

  &.down {
    color: #c40000;
  }
}

.source {
  color: var(--brj-smoke);
  font-size: var(--brj-text-caption);
}

.form {
  display: flex;
  gap: 6px;
  align-self: center;
  margin: 0;
  padding: 0;
  list-style: none;
}

.outcome {
  position: relative;
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: var(--brj-radius-md);
  background: var(--brj-smoke);
  color: var(--brj-white);
  font-size: var(--brj-text-small);
  font-weight: var(--brj-weight-bold);

  &.is-win {
    background: #007a2e;
  }

  &.is-loss {
    background: #c40000;
  }
}

/* ---- Body ---- */
.body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 32px;
  max-width: 1180px;
  margin: 0 auto;
  padding: 32px var(--brj-gutter, 16px) 48px;
}

.main,
.side {
  display: flex;
  flex-direction: column;
  gap: 32px;
  min-width: 0;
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
.team-live {
  margin: 0;
}

.empty {
  margin: 0;
  padding: 16px;
  border-radius: var(--brj-radius-md);
  background: var(--brj-white);
  color: var(--brj-smoke);
}

.squad {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.player {
  display: flex;
  gap: 12px;
  align-items: center;
  width: 100%;
  padding: 8px 14px 8px 8px;
  border: 0;
  border-radius: var(--brj-radius-lg);
  background: var(--brj-white);
  color: inherit;
  font: inherit;
  text-align: left;

  &:is(button) {
    cursor: pointer;

    &:hover {
      background: var(--brj-fake-white);
    }
  }

  &:focus-visible {
    outline: 2px solid var(--brj-flag-blue);
    outline-offset: 2px;
  }
}

.squad-source {
  margin: 8px 0 0;
}

.photo {
  flex-shrink: 0;
  width: 56px;
  height: 56px;
  border-radius: var(--brj-radius-md);
  background: var(--brj-cold-gray);
  object-fit: cover;
  object-position: top;

  &.is-empty {
    display: grid;
    place-items: center;
    color: var(--brj-smoke);
  }
}

.player-text,
.result-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;

  > * {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.results ul,
.news ul {
  overflow: hidden;
  margin: 0;
  padding: 0;
  border-radius: var(--brj-radius-lg);
  background: var(--brj-white);
  list-style: none;
}

.results li + li,
.news li + li {
  border-top: 1px solid var(--brj-cold-gray);
}

.result-part + .result-part ul {
  margin-top: 8px;
}

.more {
  width: 100%;
  min-height: 44px;
  margin-top: 8px;
  border: 1px solid currentcolor;
  border-radius: var(--brj-radius-pill);
  background: none;
  color: var(--brj-flag-blue);
  font: inherit;
  font-size: var(--brj-text-small);
  font-weight: var(--brj-weight-bold);
  cursor: pointer;

  &:hover {
    background: rgb(0 39 118 / 8%);
  }
}

.result {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 10px 14px;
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

.result-end {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.news li {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px 14px;
}

.news a {
  color: inherit;
  font-weight: var(--brj-weight-bold);
  line-height: 1.35;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}

/* ---- Dark mode ---- */
[data-theme="dark"] .team-page {
  background: none;
  color: var(--brj-white);

  .more {
    color: var(--brj-white);
  }

  .block-title {
    color: var(--brj-white);
  }

  .numbers {
    background: #1b1f30;
  }

  .empty,
  .player,
  .results ul,
  .news ul {
    background: rgb(255 255 255 / 8%);
    color: var(--brj-white);
  }

  button.player:hover,
  .result:hover {
    background: rgb(255 255 255 / 12%);
  }

  .number + .number,
  .results li + li,
  .news li + li {
    border-color: rgb(255 255 255 / 12%);
  }

  .muted,
  .number dt,
  .source {
    color: var(--brj-fog);
  }

  .moved.up {
    color: #4ade80;
  }

  .moved.down {
    color: #ff8a8a;
  }
}

@media (max-width: 960px) {
  .body {
    grid-template-columns: minmax(0, 1fr);
    padding-top: 24px;
  }

  .numbers {
    margin-right: var(--brj-gutter, 16px);
    margin-left: var(--brj-gutter, 16px);
  }
}

@media (max-width: 600px) {
  .crest {
    width: 76px;
    height: 76px;
    padding: 10px;
    border-radius: var(--brj-radius-xl);
  }

  .identity {
    gap: 14px;
  }

  .identity-text {
    flex: 1;
  }

  .hero-follow {
    justify-content: center;
    width: 100%;
    margin: 0;
  }

  h1 {
    font-size: 1.6rem;
  }

  .number {
    flex: 1 1 0;
    padding: 12px 16px;
  }

  /* The ranking takes a row of its own; the other two share the next. */
  .number:first-child:nth-last-child(3) {
    flex-basis: 100%;
    border-bottom: 1px solid var(--brj-cold-gray);

    + .number {
      border-left: 0;
    }
  }
}

[data-theme="dark"] .team-page .number {
  border-color: rgb(255 255 255 / 12%);
}
</style>
