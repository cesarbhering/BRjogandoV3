<!-- A match's own page: /partida/<id> (Portuguese) or /en/partida/<id> (English). The address shared
     links and match cards point at.

     The server renders a summary for crawlers, AI agents and the first paint: teams, score or start
     time, the event, where to watch, and one sentence that answers "when and where" on its own. Visitors
     see this page too; "open the full match" opens the modal over it (?match=), and closing it comes
     back here.

     Matches that ended are read from the archive (server/live/archive.js), so the page outlives the
     live lists; it then also shows the lineups the match was played with.

     Indexing: only matches with substance (a Brazilian side, X posts, or known lineups; see
     isIndexable in the archive) are indexed; the rest are noindex (thin, near-identical pages by the
     hundred would weigh on the whole site). -->
<template>
  <v-container class="match-page py-8">
    <nav class="crumbs" :aria-label="$t('matchPage.breadcrumb')">
      <NuxtLinkLocale to="/">{{ $t("nav.home") }}</NuxtLinkLocale>
      <span aria-hidden="true">›</span>
      <NuxtLinkLocale v-if="featured" :to="gamePagePath(d.game.value.slug)">{{ d.game.value.name }}</NuxtLinkLocale>
      <span v-else>{{ d.game.value.name }}</span>
    </nav>

    <p v-if="d.eventTitle.value" class="eyebrow">{{ d.eventTitle.value }}</p>
    <h1>{{ d.teams.value[0].name }} <span class="vs">vs</span> {{ d.teams.value[1].name }}</h1>

    <section class="board" :aria-label="$t('matchPage.scoreboard')">
      <div v-for="(team, index) in d.teams.value" :key="index" class="side" :class="[`side-${index}`, { winner: d.winnerIndex.value === index }]">
        <span class="crest">
          <img v-if="logos[index]" :src="logos[index]" alt="" width="56" height="56" />
          <span v-else class="initials">{{ teamInitials(team.name) }}</span>
        </span>
        <TeamLink :slug="team.isPlayer ? null : team.slug" :name="team.name" :game="d.match.value.videogame?.slug" class="side-name">{{ team.acronym }}</TeamLink>
        <FollowButton :match="match" :index="index" />
      </div>
      <div class="center">
        <span class="state" :class="`is-${state}`">{{ $t(`matchPage.state.${state}`) }}</span>
        <span v-if="d.isLive.value || d.isFinished.value" class="score">{{ d.scores.value[0] }} – {{ d.scores.value[1] }}</span>
        <span v-else class="score is-pending">VS</span>
        <span v-if="d.bestOf.value" class="best-of">{{ $t("matchView.bestOf", { n: d.bestOf.value }) }}</span>
      </div>
    </section>

    <p class="summary">{{ summary }}</p>

    <MatchPrediction :match="match" class="page-prediction" />

    <!-- Opens the match modal over this page (?match=); closing it comes back here. -->
    <button type="button" class="open-full" @click="openModal(d.match.value.id)">
      {{ $t("matchPage.openFull") }}
    </button>

    <section class="block" aria-labelledby="watch-title">
      <h2 id="watch-title">{{ $t(state === "finished" ? "matchPage.broadcastOn" : "matchPage.whereToWatch") }}</h2>
      <ul v-if="d.streams.value.length" class="streams">
        <li v-for="stream in d.streams.value" :key="stream.url">
          <a :href="stream.url" target="_blank" rel="noopener">
            <strong>{{ stream.platform }}</strong>
            <span v-if="stream.channel" class="channel">{{ stream.channel }}</span>
            <span v-if="stream.language" class="tag">{{ stream.language.toUpperCase() }}</span>
            <span v-if="stream.official" class="tag">{{ $t("matchPage.official") }}</span>
            <span v-if="stream.viewers != null" class="viewers">{{ $t("match.viewers", { n: formatViewers(stream.viewers, locale) }) }}</span>
          </a>
        </li>
      </ul>
      <p v-else class="muted">{{ $t("matchPage.noStreams") }}</p>
    </section>

    <section v-if="gameDetails.games.length || gameDetails.live" class="block" aria-labelledby="games-title">
      <h2 id="games-title">{{ $t("match.gameByGame") }}</h2>
      <GameDetails :match="match" :details="gameDetails" />
    </section>

    <section v-if="lineups" class="block" aria-labelledby="lineups-title">
      <h2 id="lineups-title">{{ $t("matchPage.lineups") }}</h2>
      <div class="lineups">
        <div v-for="team in lineups" :key="team.id" class="lineup">
          <h3><TeamLink :slug="d.teams.value.find((side) => side.id === team.id)?.slug" :name="d.teams.value.find((side) => side.id === team.id)?.name" :game="d.match.value.videogame?.slug">{{ team.name }}</TeamLink></h3>
          <ul>
            <li v-for="player in team.players" :key="player.id">
              <strong>{{ player.name }}</strong>
              <span v-if="player.firstName || player.lastName" class="muted">{{ [player.firstName, player.lastName].filter(Boolean).join(" ") }}</span>
              <span v-if="player.nationality" class="tag" :title="player.nationality">{{ player.nationality }}</span>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <section v-if="extras?.posts?.length" class="block" aria-labelledby="posts-title">
      <h2 id="posts-title">{{ $t("matchPage.posts") }}</h2>
      <ul class="posts">
        <li v-for="post in extras.posts" :key="post.url">
          <blockquote v-if="post.text">{{ post.text }}</blockquote>
          <p class="post-meta">
            <span v-if="post.author">{{ post.author.name }} <span class="muted">@{{ post.author.handle }}</span></span>
            <span v-if="post.postedLabel" class="muted">· {{ post.postedLabel }}</span>
            <a :href="post.url" target="_blank" rel="noopener">{{ $t("matchPage.viewOnX") }}</a>
          </p>
        </li>
      </ul>
    </section>

    <section class="block" aria-labelledby="details-title">
      <h2 id="details-title">{{ $t("matchPage.details") }}</h2>
      <dl class="details">
        <template v-for="row in details" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd>{{ row.value }}</dd>
        </template>
      </dl>
    </section>

    <MatchSource :match="match" />

    <NuxtLinkLocale to="/" class="back">← {{ $t("matchPage.allMatches") }}</NuxtLinkLocale>
  </v-container>
</template>

<script setup>
import { translateRound } from "#shared/utils/rounds";
import { BRT } from "~/composables/useClientTime";
import { findGame, gamePagePath } from "#shared/utils/games";
import { hasBrazilianConnection } from "~/utils/brazil";

const route = useRoute();
const { t, locale } = useI18n();
const localePath = useLocalePath();
const id = Number(route.params.id);
if (!Number.isSafeInteger(id) || id <= 0) throw createError({ statusCode: 404, statusMessage: "Match not found" });

// Links shared before each language had its own address carry ?lang=; an English one goes to /en.
if (route.query.lang === "en" && locale.value !== "en") {
  await navigateTo(localePath(`/partida/${id}`, "en"), { redirectCode: 301, replace: true });
}

// Title, share tags, canonical/hreflang and SportsEvent data; also loads the match (from the live
// lists, or PandaScore cached for a minute).
const { match } = await usePageSeo({ matchId: () => id });
if (!match.value) throw createError({ statusCode: 404, statusMessage: "Match not found" });

const d = useMatchDetails(match);
const { open: openModal } = useMatchModal();
const { opponentImage } = useLogos();

// Lineups, X posts and whether the page is indexed (never a PandaScore request; see the route).
const { data: extras } = await useAsyncData(`match-page-${id}`, () => $fetch(`/api/matches/${id}/page`).catch(() => null));
// Dota 2 game by game: what we already have goes in the page; the browser asks for what is missing.
const { data: knownGames } = await useAsyncData(`match-games-${id}`, () => (hasGameDetails(match.value) ? $fetch(`/api/matches/${id}/games`).catch(() => null) : Promise.resolve(null)));
const gameDetails = useGameDetails(match, knownGames.value);
const lineups = computed(() => extras.value?.lineups?.filter(Boolean) || null);
const indexable = computed(() => extras.value?.indexable ?? hasBrazilianConnection(match.value));
useSeoMeta({ robots: () => (indexable.value ? undefined : "noindex, follow") });

const featured = computed(() => !!findGame(d.game.value.slug));
const logos = computed(() => [0, 1].map((index) => opponentImage(match.value.opponents?.[index])));
const state = computed(() => {
  const status = match.value.status;
  if (status === "running") return "live";
  if (status === "finished") return "finished";
  if (status === "canceled" || status === "postponed") return status;
  return "upcoming";
});

// Always Brasília time, and said so: the same text on the server and in the browser, and the time
// most readers (and searches like "que horas joga a FURIA") mean.
const when = computed(() => {
  const date = match.value.begin_at || match.value.scheduled_at;
  if (!date) return null;
  const at = new Date(date);
  return {
    date: at.toLocaleDateString(locale.value, { timeZone: BRT, weekday: "long", day: "numeric", month: "long" }),
    time: at.toLocaleTimeString(locale.value, { timeZone: BRT, hour: "2-digit", minute: "2-digit", hour12: false }),
  };
});
const stage = computed(() => (match.value.name?.includes(":") ? translateRound(match.value.name.split(":")[0].trim(), locale.value) : null));
const event = computed(() => [d.eventTitle.value, stage.value || d.stage.value].filter(Boolean).join(" · "));

// One sentence that answers the question on its own (search snippets, AI answers).
const summary = computed(() => {
  const [a, b] = d.teams.value.map((team) => team.name);
  const score = `${d.scores.value[0]}–${d.scores.value[1]}`;
  const stream = d.primaryStream.value;
  const watch = stream ? " " + t("matchPage.sentence.watch", { channel: stream.channel || stream.platform, platform: stream.platform }) : "";
  switch (state.value) {
    case "live":
      return t("matchPage.sentence.live", { a, b, score, event: event.value }) + watch;
    case "finished": {
      const winner = d.winnerIndex.value;
      if (winner === -1) return t("matchPage.sentence.draw", { a, b, score, event: event.value });
      const scores = d.scores.value;
      return t("matchPage.sentence.won", {
        winner: d.teams.value[winner].name,
        loser: d.teams.value[1 - winner].name,
        score: `${scores[winner]}–${scores[1 - winner]}`,
        event: event.value,
      });
    }
    case "canceled":
    case "postponed":
      return t(`matchPage.sentence.${state.value}`, { a, b, event: event.value });
    default:
      return when.value
        ? t("matchPage.sentence.upcoming", { a, b, date: when.value.date, time: when.value.time, event: event.value }) + watch
        : t("matchPage.sentence.upcomingNoDate", { a, b, event: event.value });
  }
});

const details = computed(() =>
  [
    { label: t("matchPage.game"), value: d.game.value.name },
    { label: t("matchPage.league"), value: match.value.league?.name },
    { label: t("matchPage.event"), value: match.value.serie?.full_name || match.value.serie?.name },
    { label: t("matchPage.stage"), value: [match.value.tournament?.name, stage.value].filter(Boolean).join(" · ") },
    { label: t("matchPage.format"), value: d.bestOf.value ? t("matchView.bestOf", { n: d.bestOf.value }) : null },
    { label: t("matchPage.start"), value: when.value ? `${when.value.date}, ${when.value.time}` : null },
  ].filter((row) => row.value)
);
</script>

<style lang="scss" scoped>
.match-page {
  max-width: 820px;
  font-family: var(--brj-font);
  color: var(--brj-black-piano);
}

.crumbs {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
  color: var(--brj-smoke);
  font-size: var(--brj-text-small);

  a {
    color: inherit;
  }
}

.eyebrow {
  margin: 0 0 4px;
  color: var(--brj-smoke);
  font-size: var(--brj-text-small);
  font-weight: var(--brj-weight-bold);
}

h1 {
  margin: 0 0 20px;
  font-size: var(--brj-text-h1);
  line-height: 1.15;

  .vs {
    color: var(--brj-smoke);
    font-weight: var(--brj-weight-regular);
  }
}

.board {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 16px;
  padding: 20px;
  border-radius: var(--brj-radius-lg);
  background: var(--brj-black-piano);
  color: var(--brj-white);
}

/* Template order is team, team, centre (one v-for); the grid shows team, centre, team. */
.side-0 {
  order: 1;
}

.center {
  order: 2;
}

.side-1 {
  order: 3;
}

.side {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  font-weight: var(--brj-weight-bold);
  text-align: center;

  &.winner .side-name {
    color: var(--brj-flag-yellow);
  }
}

.crest {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  border-radius: var(--brj-radius-md);
  background: var(--brj-white);

  img {
    width: 48px;
    height: 48px;
    object-fit: contain;
  }
}

.initials {
  color: var(--brj-black-piano);
  font-weight: var(--brj-weight-black);
}

.center {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.state {
  padding: 2px 10px;
  border-radius: var(--brj-radius-pill);
  background: rgb(255 255 255 / 12%);
  font-size: var(--brj-text-caption);
  font-weight: var(--brj-weight-bold);
  text-transform: uppercase;

  &.is-live {
    background: var(--brj-error);
  }
}

.score {
  font-size: 2.25rem;
  font-weight: var(--brj-weight-black);
  line-height: 1.1;

  &.is-pending {
    color: var(--brj-fog);
  }
}

.best-of {
  color: var(--brj-fog);
  font-size: var(--brj-text-small);
}

.summary {
  margin: 20px 0;
  font-size: var(--brj-text-subtitle);
  line-height: 1.5;
}

.page-prediction {
  margin: 0 0 20px;
}

.open-full {
  display: inline-block;
  padding: 10px 18px;
  border-radius: var(--brj-radius-pill);
  background: var(--brj-flag-yellow);
  color: var(--brj-black-piano);
  font-family: inherit;
  font-size: var(--brj-text-body);
  font-weight: var(--brj-weight-bold);
  text-decoration: none;
  border: 0;
  cursor: pointer;

  &:hover {
    filter: brightness(0.95);
  }

  &:focus-visible {
    outline: 2px solid var(--brj-flag-blue);
    outline-offset: 2px;
  }
}

.block {
  margin-top: 32px;

  h2 {
    margin: 0 0 12px;
    font-size: var(--brj-text-h2);
  }
}

.streams {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 0;
  list-style: none;

  li {
    min-width: 0;
    max-width: 100%;
  }

  a {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    box-sizing: border-box;
    max-width: 100%;
    padding: 8px 12px;
    white-space: nowrap;
    border: 1px solid var(--brj-cold-gray);
    border-radius: var(--brj-radius-md);
    color: inherit;
    text-decoration: none;

    &:hover {
      border-color: var(--brj-flag-blue);
    }
  }
}

/* A long channel name is cut, so the tags after it stay on the screen. */
.channel {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Live viewer count (Twitch and Kick), loaded in the browser after the page renders. */
.viewers {
  color: var(--brj-error);
  font-size: var(--brj-text-caption);
  font-weight: var(--brj-weight-bold);
}

.tag {
  padding: 0 6px;
  border-radius: var(--brj-radius-sm);
  background: var(--brj-fake-white);
  font-size: var(--brj-text-caption);
}

.details {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 8px 24px;
  margin: 0;

  dt {
    color: var(--brj-smoke);
  }

  dd {
    margin: 0;
  }
}

.muted {
  color: var(--brj-smoke);
}

.lineups {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 16px 32px;

  h3 {
    margin: 0 0 8px;
    font-size: var(--brj-text-subtitle);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 8px;
    padding: 6px 0;
    border-bottom: 1px solid var(--brj-cold-gray);
  }
}

.posts {
  display: grid;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    padding: 12px 16px;
    border: 1px solid var(--brj-cold-gray);
    border-radius: var(--brj-radius-md);
  }

  blockquote {
    margin: 0 0 8px;
    white-space: pre-line;
  }

  a {
    color: var(--brj-flag-blue);
  }
}

.post-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0 8px;
  margin: 0;
  font-size: var(--brj-text-small);
}

.back {
  display: inline-block;
  margin-top: 32px;
  color: inherit;
  font-weight: var(--brj-weight-bold);
}

[data-theme="dark"] .match-page {
  color: var(--brj-white);

  .crumbs,
  .eyebrow,
  dt,
  .muted,
  h1 .vs {
    color: var(--brj-fog);
  }

  .board {
    background: #0b1022;
  }

  .streams a,
  .lineups li,
  .posts li {
    border-color: rgb(255 255 255 / 20%);
  }

  .posts a {
    color: inherit;
  }

  .tag {
    background: rgb(255 255 255 / 10%);
  }
}

@media (max-width: 600px) {
  .board {
    padding: 16px 12px;
  }

  .crest {
    width: 52px;
    height: 52px;

    img {
      width: 40px;
      height: 40px;
    }
  }

  .score {
    font-size: 1.75rem;
  }
}
</style>
