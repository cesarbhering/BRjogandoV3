<template>
  <div class="matches">
    <div class="segments" role="group" :aria-label="$t('app.matches')">
      <button type="button" class="segment" :class="{ 'is-on': view === 'next' }" :aria-pressed="view === 'next'" @click="view = 'next'">{{ $t("app.upcomingAndLive") }}</button>
      <button type="button" class="segment" :class="{ 'is-on': view === 'past' }" :aria-pressed="view === 'past'" @click="view = 'past'">{{ $t("app.results") }}</button>
    </div>

    <div v-if="loading" class="loading"><v-progress-circular indeterminate size="32" width="3" /></div>
    <LoadFailed v-else-if="failed" />

    <HomeRecentMatches v-else-if="view === 'past'" :matches="past" :rows="12" natural :title="$t('app.results')" />

    <template v-else>
      <!-- Surf and UFC, as on the site's home page: what's on now, above the filters; a game hides them. -->
      <v-expand-transition>
        <div v-if="surfLive.length || ufcStrip">
          <div class="strips">
            <SurfLiveStrip v-for="event in surfLive" :key="event.key" :event="event" />
            <UfcStrip v-if="ufcStrip" :event="ufcStrip" />
          </div>
        </div>
      </v-expand-transition>

      <!-- The games that have matches now; one at a time. -->
      <div class="chips" role="group" :aria-label="$t('home.filtersLabel')">
        <button type="button" class="chip" :class="{ 'is-on': brazilians }" :aria-pressed="brazilians" @click="brazilians = !brazilians">
          <img src="~/assets/image/br-flag.svg" alt="" class="chip-flag" />{{ $t("app.brazilians") }}
        </button>
        <span class="chips-rule" aria-hidden="true" />
        <button type="button" class="chip" :class="{ 'is-on': !game }" :aria-pressed="!game" @click="game = null">{{ $t("app.allGames") }}</button>
        <button v-for="g in games" :key="g.slug" type="button" class="chip" :class="{ 'is-on': game === g.slug }" :aria-pressed="game === g.slug" @click="game = g.slug">{{ g.name }}</button>
      </div>

      <section v-if="shownLive.length">
        <h2 class="title">{{ $t("home.liveMatches") }}</h2>
        <HomeLiveList :matches="shownLive" />
      </section>
      <section v-if="shownUpcoming.length || surfUpcoming.length">
        <h2 class="title">{{ $t("home.upcomingMatches") }}</h2>
        <HomeUpcomingAgenda :matches="listed" :events="surfUpcoming" />
        <button v-if="shownUpcoming.length > limit" type="button" class="more" @click="limit += PAGE">{{ $t("home.loadMore") }}</button>
      </section>
      <Empty v-if="!shownLive.length && !shownUpcoming.length && !surfUpcoming.length" icon="mdi-filter-off-outline" :title="$t('app.noMatches')" />
    </template>
  </div>
</template>

<script setup>
import { hasBrazilianConnection } from "~/utils/brazil";
import { useMatchLists } from "../useMatchLists";
import Empty from "../components/Empty.vue";
import LoadFailed from "../components/LoadFailed.vue";

const PAGE = 20;
const SURF_WINDOW_MS = 72 * 60 * 60 * 1000; // like the site's home page
const { loading, failed, live, upcoming, past } = useMatchLists();
const view = ref("next");
const brazilians = ref(false);
const game = ref(null);
const limit = ref(PAGE);
watch([brazilians, game], () => (limit.value = PAGE));

// Most matches first. The chosen game stays listed even when its last match ends.
const games = computed(() => {
  const bySlug = new Map();
  for (const { videogame } of [...live.value, ...upcoming.value]) {
    const entry = bySlug.get(videogame.slug) || { slug: videogame.slug, name: videogame.name, count: 0 };
    entry.count++;
    bySlug.set(videogame.slug, entry);
  }
  return [...bySlug.values()].sort((a, b) => b.count - a.count);
});
watch(games, (list) => {
  if (game.value && !list.some((g) => g.slug === game.value)) game.value = null;
});

const filter = (list) =>
  list.filter((m) => (!game.value || m.videogame.slug === game.value) && (!brazilians.value || hasBrazilianConnection(m)));
const shownLive = computed(() => filter(live.value));
const shownUpcoming = computed(() => filter(upcoming.value));
const listed = computed(() => shownUpcoming.value.slice(0, limit.value));

// Both always have Brazilians, so that filter keeps them.
const surf = useSurf();
const { data: ufc } = useUfc();
const surfLive = computed(() => (game.value ? [] : surf.value.live));
const ufcStrip = computed(() => (game.value ? null : ufc.value.strip));
// Up to the last match listed, so "Load more" brings later ones in order.
const surfUpcoming = computed(() => {
  if (game.value) return [];
  const last = shownUpcoming.value.length > limit.value ? listed.value.at(-1) : null;
  const until = last ? new Date(last.begin_at || last.scheduled_at).toISOString().slice(0, 10) : "9999";
  return surf.value.upcoming.filter((event) => event.start <= until && Date.parse(`${event.start}T00:00:00Z`) - Date.now() <= SURF_WINDOW_MS);
});
</script>

<style lang="scss" scoped>
.matches {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* Its own box, so the expand transition measures no margin. */
.strips {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.loading {
  display: flex;
  justify-content: center;
  padding: 64px 0;
}

.segments {
  display: grid;
  grid-template-columns: 1fr 1fr;
  padding: 3px;
  border-radius: 12px;
  background: rgb(4 12 45 / 8%);
}

.segment {
  min-height: 38px;
  border: 0;
  border-radius: 9px;
  background: none;
  color: var(--brj-smoke);
  font: inherit;
  font-size: 14px;
  font-weight: var(--brj-weight-bold);

  &.is-on {
    background: var(--brj-white);
    box-shadow: 0 1px 4px rgb(4 12 45 / 15%);
    color: var(--brj-alt-blue);
  }
}

/* Swiped sideways, to the edges of the screen. */
.chips {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  align-items: center;
  margin: 0 -16px;
  padding: 2px 16px;
  overflow-x: auto;
}

.chip {
  display: inline-flex;
  flex-shrink: 0;
  gap: 6px;
  align-items: center;
  height: 38px;
  padding: 0 14px;
  border: 1px solid rgb(4 12 45 / 20%);
  border-radius: 999px;
  background: var(--brj-white);
  color: var(--brj-alt-blue);
  font: inherit;
  font-size: 13px;
  font-weight: var(--brj-weight-bold);

  &.is-on {
    border-color: var(--brj-flag-blue);
    background: var(--brj-flag-blue);
    color: var(--brj-white);
  }
}

.chip-flag {
  width: 18px;
  border-radius: 2px;
}

.chips-rule {
  flex-shrink: 0;
  width: 1px;
  height: 22px;
  background: rgb(4 12 45 / 20%);
}

.title {
  margin: 4px 0 10px;
  color: var(--brj-alt-blue);
  font-size: 19px;
  font-weight: var(--brj-weight-black);
}

.more {
  display: block;
  width: 100%;
  min-height: 46px;
  margin-top: 12px;
  border: 0;
  border-radius: 999px;
  background: var(--brj-flag-blue);
  color: var(--brj-white);
  font: inherit;
  font-size: 15px;
  font-weight: var(--brj-weight-bold);
}

[data-theme="dark"] {
  .segments {
    background: rgb(255 255 255 / 8%);
  }

  .segment {
    color: #9aa3bd;

    &.is-on {
      background: #1a2240;
      color: #eef2ff;
    }
  }

  .chip:not(.is-on) {
    border-color: rgb(255 255 255 / 18%);
    background: #0b1022;
    color: #eef2ff;
  }

  .chips-rule {
    background: rgb(255 255 255 / 20%);
  }

  .title {
    color: #eef2ff;
  }
}
</style>
