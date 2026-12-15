<template>
  <!-- A game being played (Dota 2, League of Legends): the heroes or champions face to face, with the team ahead in gold lit up (owner, 2026-12-13: chosen over a TV
       scoreboard, tug-of-war bars, a sentence and three numbers). Always dark, like the game. Updated about once a minute. -->
  <section class="duel" :class="{ square }" :aria-label="text">
    <div v-for="(side, i) in game.sides" :key="side.teamId" class="team" :class="[`side-${i}`, { ahead: leader === i, behind: leader === 1 - i }]">
      <span class="logo">
        <img v-if="teams[i].image" :src="teams[i].image" alt="" />
        <TeamInitials v-else :name="teams[i].name" />
      </span>
      <span class="name">{{ teams[i].short }}</span>
      <strong class="kills" :title="$t('gameDetails.kills')">{{ side.kills }}</strong>
      <span class="lead">{{ leader === i ? $t("gameDetails.duelLead", { gold }) : "" }}</span>
    </div>

    <div class="middle">
      <span class="clock"><span class="dot" aria-hidden="true" />{{ game.seconds ? $t("gameDetails.duelClock", { n: Math.floor(game.seconds / 60) }) : $t("gameDetails.picking") }}</span>
      <ol class="lines">
        <li v-for="line in lines" :key="line">
          <template v-for="i in [0, 1]" :key="i">
            <span class="player" :class="`side-${i}`" :title="heroOf(i, line)?.name">{{ game.sides[i].players[line - 1]?.name || "–" }}</span>
            <img v-if="heroOf(i, line)" :class="`hero side-${i}`" :src="heroImage(game.sides[i].players[line - 1].hero)" :alt="heroOf(i, line).name" :title="heroOf(i, line).name" width="78" height="44" />
            <span v-else class="hero no-hero" :class="`side-${i}`" aria-hidden="true">?</span>
          </template>
        </li>
      </ol>
    </div>
  </section>
</template>

<script setup>
const props = defineProps({
  game: { type: Object, required: true }, // details.live (useGameDetails)
  teams: { type: Array, required: true }, // [{ name, short, image }], in the order of game.sides
  heroes: { type: Object, required: true },
  heroImage: { type: Function, required: true },
  gold: { type: String, required: true }, // the lead, written
  text: { type: String, required: true }, // all of it in a sentence, for screen readers
  square: { type: Boolean, default: false }, // square pictures: League of Legends' champions
});

const leader = computed(() => (props.game.lead ? (props.game.lead > 0 ? 0 : 1) : null));
const lines = computed(() => Math.max(...props.game.sides.map((side) => side.players.length)));
const heroOf = (i, line) => props.heroes[props.game.sides[i].players[line - 1]?.hero] || null;
</script>

<style lang="scss" scoped>
/* The same colours as the gold graph under it. */
.duel {
  --side-0: #3987e5;
  --side-1: #e8590c;

  display: grid;
  grid-template-columns: 130px minmax(0, 1fr) 130px;
  overflow: hidden;
  margin-bottom: 18px;
  border-radius: 12px;
  background: var(--brj-alt-blue);
  color: var(--brj-white);
}

.team {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: center;
  justify-content: center;
  min-width: 0;
  padding: 16px 8px;
  text-align: center;
  transition: opacity 0.4s, background 0.4s;

  &.side-0 {
    --side: var(--side-0);
  }

  &.side-1 {
    --side: var(--side-1);

    order: 3;
  }

  &.ahead {
    background: linear-gradient(180deg, color-mix(in srgb, var(--side) 72%, transparent), transparent);
  }

  &.behind {
    opacity: 0.65;
  }
}

.logo {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  padding: 6px;
  border-radius: 12px;
  background: var(--brj-white);
  color: var(--brj-alt-blue);

  img {
    width: 100%;
    height: 100%;
    min-height: 0;
    object-fit: contain;
  }
}

.name,
.kills {
  font-family: "Saira Condensed", "Poppins", sans-serif;
  font-weight: 800;
}

.name {
  overflow: hidden;
  max-width: 100%;
  font-size: 24px;
  line-height: 1.1;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.kills {
  font-size: 52px;
  line-height: 1;
}

.lead {
  min-height: 1.4em;
  font-size: 13px;
  font-weight: var(--brj-weight-bold);
}

.middle {
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: center;
  order: 2;
  min-width: 0;
  padding: 14px 4px;
}

.clock {
  display: inline-flex;
  gap: 7px;
  align-items: center;
  padding: 3px 14px;
  border-radius: 999px;
  background: rgb(255 255 255 / 14%);
  font-size: 15px;
  font-weight: var(--brj-weight-bold);
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ff3b4f;
}

.lines {
  display: grid;
  gap: 5px;
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto minmax(0, 1fr);
    gap: 4px;
    align-items: center;
  }
}

.player {
  overflow: hidden;
  padding: 0 6px;
  font-size: 12px;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;

  &.side-1 {
    order: 4;
    text-align: left;
  }
}

.hero {
  width: 78px;
  height: 40px;
  border-radius: 4px;
  object-fit: cover;

  &.side-0 {
    order: 2;
  }

  &.side-1 {
    order: 3;
  }
}

/* Champions are square, and their pictures aren't mirrored. */
.square .hero {
  width: auto;
  aspect-ratio: 1;
}

.square img.hero.side-1 {
  transform: none;
}

/* Faces the other one. */
img.hero.side-1 {
  transform: scaleX(-1);
}

.no-hero {
  display: grid;
  place-items: center;
  background: rgb(255 255 255 / 10%);
}

/* Narrow: the two teams on top, the heroes under them. */
@container (max-width: 560px) {
  .duel {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .team {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 2px 8px;
    padding: 12px 10px 8px;
    text-align: left;

    &.side-1 {
      order: 2;
    }
  }

  .logo {
    width: 36px;
    height: 36px;
    padding: 4px;
    border-radius: 8px;
  }

  .name {
    font-size: 20px;
  }

  .kills {
    font-size: 34px;
  }

  .lead {
    grid-column: 1 / -1;
    font-size: 12px;
  }

  .middle {
    grid-column: 1 / -1;
    order: 3;
    padding-top: 4px;
  }

  .hero {
    width: 64px;
    height: 34px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .team {
    transition: none;
  }
}
</style>
