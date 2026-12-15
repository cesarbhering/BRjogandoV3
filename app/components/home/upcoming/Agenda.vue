<template>
  <!-- Upcoming matches on phones (the cards stay on larger screens): grouped under day headings (Today,
       Tomorrow…) on a vertical timeline, each match a dot in its game's colour with the time beside it.
       Chosen on 2026-12-11 over minimal, brutalist, ticket and thumbnail layouts. -->
  <div class="agenda">
    <section v-for="group in groups" :key="group.key" class="day" :aria-label="group.label">
      <h3 class="day-title">{{ group.label }}</h3>
      <ol class="line">
        <!-- A surf event (useSurf): the whole event on its first day, opening its page. -->
        <li v-for="e in group.events" :key="e.key" class="slot" :style="{ '--game': SURF_COLOR }">
          <span class="time surf-time" aria-hidden="true">{{ $t("surf.sport") }}</span>
          <span class="dot" aria-hidden="true" />
          <a class="entry surf-entry" :href="surfPath(e.key)" :aria-label="$t('surf.cardLabel', { name: e.name, range: range(e.start, e.end), place: e.location || '' })" @click="openSurf($event, e.key)">
            <strong class="surf-name">{{ e.name }}</strong>
            <span class="meta"><span class="game">{{ $t("surf.tour") }}</span> · {{ range(e.start, e.end) }}</span>
            <span v-if="e.brazilians.length" class="tags">
              <span v-for="name in e.brazilians.slice(0, 3)" :key="name" class="surf-br"><img class="flag" :src="surfFlag(BRAZIL)" alt="" />{{ name }}</span>
              <span v-if="e.brazilians.length > 3">{{ $t("surf.more", { n: e.brazilians.length - 3 }) }}</span>
            </span>
          </a>
        </li>
        <li v-for="v in group.items" :key="v.id" class="slot" :style="{ '--game': v.color }">
          <span class="time" aria-hidden="true">{{ v.time }}</span>
          <span class="dot" aria-hidden="true" />
          <!-- The entry opens the match (one spoken label); the bookmark sits on its top right. -->
          <div class="entry-wrap">
          <a class="entry" :href="matchPath(v.id)" :aria-label="v.label + pickSplitLabel(v.match)" @click="openFromLink($event, v.id)">
            <span class="teams">
              <span class="team" :class="{ 'is-short': v.teams[0].short.length <= SHORT }">
                <span class="logo"><img v-if="v.teams[0].image" :src="v.teams[0].image" alt="" /><TeamInitials v-else :name="v.teams[0].name" /></span>
                <span class="team-name">{{ v.teams[0].short }}</span>
              </span>
              <span class="vs">x</span>
              <span class="team" :class="{ 'is-short': v.teams[1].short.length <= SHORT }">
                <span class="logo"><img v-if="v.teams[1].image" :src="v.teams[1].image" alt="" /><TeamInitials v-else :name="v.teams[1].name" /></span>
                <span class="team-name">{{ v.teams[1].short }}</span>
              </span>
            </span>
            <span class="meta"><span class="game">{{ v.game }}</span> · {{ v.league }}</span>
            <!-- The stage (playoffs, brackets) and the S-Tier mark get a line of their own. -->
            <span v-if="v.stage || v.sTier || v.brazilian" class="tags">
              <span v-if="v.stage" class="stage">{{ v.stage }}</span>
              <span v-if="v.sTier" class="tier">★ {{ $t("cards.sTier") }}</span>
              <img v-if="v.brazilian" src="~/assets/image/br-flag.svg" alt="" class="flag" />
            </span>
            <PickSplit :match="v.match" />
          </a>
            <BookmarkButton :match="v.match" class="entry-bookmark" />
          </div>
        </li>
      </ol>
    </section>
  </div>
</template>

<script setup>
import { BRAZIL, surfFlag } from "#shared/utils/surf";
import { dayKeyIn } from "~/composables/useClientTime";

const props = defineProps({
  matches: { type: Array, required: true },
  events: { type: Array, default: () => [] }, // upcoming surf events (useSurf), each under its first day
});
const SURF_COLOR = "#0a9bc7";
const { t, locale } = useI18n();
const { range, at } = useSurfDates();
const { timeZone, initialNow } = useClientTime();
const { surfPath, openFromLink: openSurf } = useSurfModal();
const view = useUpcomingView();
const { pickSplitLabel } = usePickSplits();
const { matchPath, openFromLink } = useMatchModal();

// Slugs up to this long are always shown whole; a longer name (often a team without a slug, shown by its
// full name) gives up the space and ends in an ellipsis.
const SHORT = 7;

// The matches arrive sorted by time; consecutive ones on the same day share a heading.
const groups = computed(() => {
  const list = [];
  for (const v of props.matches.map(view)) {
    const last = list.at(-1);
    if (last?.key === v.dayKey) last.items.push(v);
    else list.push({ key: v.dayKey, label: v.day, items: [v], events: [] });
  }
  // Surf events by their first day ("YYYY-MM-DD", like the matches' day keys): into that day, or a day of their own.
  const todayKey = dayKeyIn(new Date(initialNow()), timeZone.value);
  for (const e of props.events) {
    const group = list.find((g) => g.key === e.start);
    if (group) group.events.push(e);
    else {
      const label = e.start === todayKey ? t("road.today") : at(e.start).toLocaleDateString(locale.value, { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "UTC" });
      list.push({ key: e.start, label, items: [], events: [e] });
    }
  }
  list.sort((a, b) => a.key.localeCompare(b.key));
  return list;
});
</script>

<style lang="scss" scoped>
.agenda {
  display: flex;
  flex-direction: column;
  gap: 18px;
  color: var(--brj-alt-blue);
}

.day-title {
  position: sticky;
  top: 0;
  z-index: 1;
  margin: 0 0 6px;
  padding: 6px 0;
  background: var(--brj-cold-gray);
  font-size: 13px;
  font-weight: var(--brj-weight-bold);
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.line {
  position: relative;
  margin: 0;
  padding: 0;
  list-style: none;

  /* The timeline itself, through the middle of the dots. */
  &::before {
    position: absolute;
    top: 8px;
    bottom: 8px;
    left: 47px; // the centre of the dot column (38px + 10px − half the line)
    width: 2px;
    background: rgb(4 12 45 / 12%);
    content: "";
  }
}

.slot {
  position: relative;
  display: grid;
  /* Time (left-aligned, as narrow as "00:00"), dot, entry. */
  grid-template-columns: 38px 20px minmax(0, 1fr);
  align-items: start;
  padding: 4px 0;
}

.time {
  padding-top: 13px;
  font-size: 13px;
  font-weight: var(--brj-weight-bold);
  font-variant-numeric: tabular-nums;
  text-align: left;
}

.dot {
  justify-self: center;
  width: 12px;
  height: 12px;
  margin-top: 16px;
  border: 3px solid var(--brj-cold-gray);
  border-radius: 50%;
  background: var(--game);
  box-sizing: content-box;
  position: relative;
  z-index: 1;
}

.entry-wrap {
  position: relative;
  min-width: 0;
}

/* A surf event: the entry's card, with the event's name where the teams go. */
.surf-time {
  font-size: 10px;
  text-transform: uppercase;
}

.surf-entry {
  text-decoration: none;
}

.surf-name {
  font-size: 15px;
}

.surf-br {
  display: inline-flex;
  gap: 4px;
  align-items: center;

  .flag {
    width: 16px;
    height: 11px;
    border-radius: 2px;
    object-fit: cover;
  }
}

/* Hangs from the entry's top-right corner. */
.entry-bookmark {
  position: absolute;
  top: 0;
  right: 6px;
}

.entry {
  display: flex;
  box-sizing: border-box;
  width: 100%;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 10px 12px;
  border: 0;
  border-radius: 12px;
  background: var(--brj-white);
  box-shadow: 0 3px 10px rgb(4 12 45 / 6%);
  color: inherit;
  font: inherit;
  text-align: left;
  text-decoration: none;
}

.teams {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
  padding-right: 22px; // room for the bookmark
  font-size: 16px;
  font-weight: var(--brj-weight-bold);
}

.team {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  min-width: 0;

  &.is-short {
    flex-shrink: 0;
  }
}

.team-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.logo {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  overflow: hidden;

  // max-* against a fixed-size flex box: tall or wide logos stay inside.
  img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }
}

.vs {
  opacity: 0.4;
  font-size: 12px;
  font-weight: var(--brj-weight-regular);
}

// Plain inline text, so the game name stays on the line with the league.
.meta {
  color: var(--brj-smoke);
  font-size: 12px;
  line-height: 1.5;
}

.game {
  color: var(--game);
  font-weight: var(--brj-weight-bold);
  filter: brightness(0.75);
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin-top: 2px;
}

.stage,
.tier {
  padding: 1px 7px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: var(--brj-weight-bold);
  line-height: 1.5;
}

/* The stage: navy outline; S-Tier: the site's yellow badge. */
.stage {
  box-shadow: inset 0 0 0 1px rgb(4 12 45 / 25%);
  color: var(--brj-alt-blue);
  text-transform: uppercase;
}

.tier {
  background: var(--brj-flag-yellow);
  color: var(--brj-alt-blue);
}

.flag {
  width: 16px;
}

[data-theme="dark"] {
  .agenda {
    color: #eef2ff;
  }

  .day-title {
    background: var(--bg-primary, #0a0a0a);
  }

  .line::before {
    background: rgb(255 255 255 / 12%);
  }

  .dot {
    border-color: var(--bg-primary, #0a0a0a);
  }

  .entry {
    background: #0b1022;
  }

  .meta {
    color: #9aa3bd;
  }

  .stage {
    box-shadow: inset 0 0 0 1px rgb(255 255 255 / 30%);
    color: #eef2ff;
  }

  .game {
    filter: none;
  }
}
</style>
