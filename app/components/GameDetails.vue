<template>
  <!-- A series game by game (Dota 2, League of Legends): who won, kills, gold, bans and each player's hero and numbers. In the match modal and on
       a match's page; takes the colours of where it is. Data: useGameDetails, its source credited at the end. -->
  <div class="games" :class="{ 'is-lol': isLol }">
    <div v-if="tabs.length > 1" class="tabs" role="tablist" :aria-label="$t('match.gameByGame')">
      <button
        v-for="item in tabs"
        :id="`${uid}-tab-${item.position}`"
        :key="item.position"
        type="button"
        role="tab"
        :aria-selected="item === game"
        :aria-controls="`${uid}-panel`"
        :tabindex="item === game ? 0 : -1"
        :class="{ on: item === game }"
        @click="position = item.position"
        @keydown.right.prevent="move(1)"
        @keydown.left.prevent="move(-1)"
      >
        <strong>{{ $t("match.gameNumber", { n: item.position }) }}</strong>
        <span v-if="item.playing" class="live"><span class="live-dot" aria-hidden="true" />{{ $t("gameDetails.live") }}</span>
        <span v-else>{{ [item.winnerId && teamOf(item.winnerId).short, item.seconds ? length(item.seconds) : null].filter(Boolean).join(" · ") || "–" }}</span>
      </button>
    </div>

    <div :id="`${uid}-panel`" :role="tabs.length > 1 ? 'tabpanel' : undefined" :aria-labelledby="tabs.length > 1 ? `${uid}-tab-${game.position}` : undefined" class="panel">
      <!-- The game being played: what Valve or OpenDota (Dota 2) or LoL Esports has of it, about once a minute. -->
      <!-- A game without details: they're on their way, or the source doesn't have it. It still happened. -->
      <template v-if="game.bare">
        <p v-if="game.winnerId" class="result">{{ game.seconds ? $t("gameDetails.resultBare", { team: teamOf(game.winnerId).name, time: length(game.seconds) }) : $t("gameDetails.resultForfeit", { team: teamOf(game.winnerId).name }) }}</p>
        <p class="muted">{{ $t(game.playing ? "gameDetails.noLive" : details.pending && game.seconds ? "gameDetails.onItsWay" : "gameDetails.noDetails") }}</p>
      </template>

      <template v-else-if="game.playing">
        <LiveDuel
          :game="game"
          :teams="game.sides.map((side) => teamOf(side.teamId))"
          :heroes="details.heroes"
          :hero-image="heroImage"
          :gold="gold(Math.abs(game.lead))"
          :text="liveText"
          :square="isLol"
        />
        <GoldChart v-if="game.gold.values.length > 2" :values="game.gold.values" :start="game.gold.start" :teams="game.sides.map((side) => teamOf(side.teamId).name)" />
      </template>

      <template v-else>
        <p class="result">{{ $t("gameDetails.result", { team: teamOf(game.winnerId).name, time: length(game.seconds), a: game.sides[0].kills, b: game.sides[1].kills }) }}</p>

        <GoldChart v-if="game.gold" :values="game.gold" :teams="game.sides.map((side) => teamOf(side.teamId).name)" />
        <p v-else-if="!isLol" class="muted">{{ $t("gameDetails.noGold") }}</p>
      </template>

      <!-- League of Legends: what each team took, in a game that's over or the one being played. -->
      <dl v-if="isLol && !game.bare && (!game.playing || liveNumbers) && totals.length" class="totals">
        <div v-for="total in totals" :key="total.key">
          <dt>{{ $t(`gameDetails.${total.key}`) }}</dt>
          <dd><span :class="{ more: total.a > total.b }">{{ total.show(total.a) }}</span><span :class="{ more: total.b > total.a }">{{ total.show(total.b) }}</span></dd>
        </div>
      </dl>

      <!-- Each player's numbers: of a game that's over, or of the one being played when Valve gives them (not while picking). -->
      <div v-if="!game.bare && (!game.playing || liveNumbers)" class="sides">
        <section v-for="side in game.sides" :key="side.teamId" class="side">
          <table>
            <caption>
              {{ teamOf(side.teamId).name }}
              <span class="muted">{{ sideName(side) }}</span>
              <span v-if="side.teamId === game.winnerId" class="won">{{ $t("gameDetails.won") }}</span>
            </caption>
            <thead>
              <tr>
                <th scope="col">{{ $t(isLol ? "gameDetails.playerChampion" : "gameDetails.player") }}</th>
                <th scope="col"><abbr :title="$t('gameDetails.kdaLong')">{{ $t("gameDetails.kda") }}</abbr></th>
                <th scope="col">{{ $t(isLol ? "gameDetails.goldTotal" : "gameDetails.netWorth") }}</th>
                <th v-if="!isLol" scope="col" class="extra">{{ $t("gameDetails.goldPerMin") }}</th>
                <th scope="col" class="extra">{{ $t(isLol ? "gameDetails.cs" : "gameDetails.lastHits") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(player, i) in side.players" :key="i">
                <th scope="row">
                  <span class="player">
                    <img v-if="heroImage(player.hero)" :src="heroImage(player.hero)" alt="" width="64" height="36" loading="lazy" />
                    <span v-else class="no-image" aria-hidden="true">?</span>
                    <span class="player-text">
                      <strong>{{ player.name || "–" }}</strong>
                      <span class="muted">{{ heroName(player.hero) }}<template v-if="player.level"> · {{ $t("gameDetails.level", { n: player.level }) }}</template></span>
                    </span>
                  </span>
                </th>
                <td>{{ player.kills }}/{{ player.deaths }}/{{ player.assists }}</td>
                <td>{{ gold(player.netWorth) }}</td>
                <td v-if="!isLol" class="extra">{{ player.goldPerMin ?? "–" }}</td>
                <td class="extra">{{ player.lastHits ?? "–" }}</td>
              </tr>
            </tbody>
          </table>
          <p v-if="side.bans?.length" class="bans">
            <span class="muted">{{ $t("gameDetails.bans") }}</span>
            <img v-for="hero in side.bans.filter(heroImage)" :key="hero" :src="heroImage(hero)" :alt="heroName(hero)" :title="heroName(hero)" width="43" height="24" loading="lazy" />
          </p>
        </section>
      </div>

      <p v-if="game.playing && game.credit" class="muted credit">
        {{ $t("gameDetails.liveSource") }}
        <a :href="game.credit.url" target="_blank" rel="noopener">{{ game.credit.name }}</a>
      </p>
      <p v-else-if="details.source && !game.bare" class="muted credit">
        {{ $t("gameDetails.source") }}
        <a :href="sourceUrl" target="_blank" rel="noopener">{{ details.source.name }}</a>
        <template v-if="details.source.license"> (<a :href="details.source.license.url" target="_blank" rel="noopener license">{{ details.source.license.name }}</a>)</template>
      </p>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  match: { type: Object, required: true },
  details: { type: Object, required: true }, // with at least one game, over or being played
});

const { t, locale } = useI18n();
const uid = useId();
const { opponentImage } = useLogos();

// Every game that was or is being played gets its tab, in order, whether or not its details are there: a missing number
// in the middle of a series reads as a mistake. bare: without details. playing: now.
const tabs = computed(() => {
  const byPosition = new Map();
  for (const g of props.match.games || [])
    if (["finished", "running"].includes(g.status)) byPosition.set(g.position, { bare: true, playing: g.status === "running", position: g.position, seconds: g.length || null, winnerId: g.winner?.id || null });
  for (const g of props.details.games) byPosition.set(g.position, g);
  const { live } = props.details;
  // PandaScore may say it's over a moment before the live data goes away.
  if (live && (byPosition.get(live.position)?.playing ?? true)) byPosition.set(live.position, { ...live, playing: true });
  return [...byPosition.values()].sort((a, b) => a.position - b.position);
});

// The game being played, or the newest one of a live series; the first one of a match that's over.
const position = ref(null);
const game = computed(
  () => {
    const chosen = tabs.value.find((g) => g.position === position.value);
    if (chosen) return chosen;
    const full = tabs.value.filter((g) => !g.bare);
    return (props.match.status === "running" ? full.at(-1) : full[0]) || tabs.value[0];
  }
);
function move(by) {
  const all = tabs.value;
  position.value = all[(all.indexOf(game.value) + by + all.length) % all.length].position;
  nextTick(() => document.getElementById(`${uid}-tab-${position.value}`)?.focus());
}

const teamOf = (id) => {
  const entry = props.match.opponents.find((o) => o.opponent?.id === id);
  return { name: entry?.opponent.name || "?", short: entry?.opponent.acronym || entry?.opponent.name || "?", image: opponentImage(entry) };
};
const heroName = (id) => props.details.heroes[id]?.name || "?";
const heroImage = (id) => props.details.heroes[id]?.image || null;

const gold = (n) => (n == null ? "–" : new Intl.NumberFormat(locale.value, { notation: "compact", maximumFractionDigits: 1 }).format(n));

const isLol = computed(() => props.match.videogame?.slug === "league-of-legends");
// Valve's live Dota game and LoL Esports' have each player's numbers once the game clock runs.
const liveNumbers = computed(() => game.value.playing && game.value.seconds > 0 && game.value.sides.some((side) => side.players.some((p) => p.kills != null)));
const sideName = (side) => (isLol.value ? t(side.blue ? "gameDetails.blueSide" : "gameDetails.redSide") : side.radiant ? "Radiant" : "Dire");
const totals = computed(() =>
  [["goldTotal", "gold", gold], ["towers", "towers"], ["dragons", "dragons"], ["barons", "barons"]]
    .map(([key, field, show = String]) => ({ key, show, a: game.value.sides[0][field], b: game.value.sides[1][field] }))
    .filter((total) => total.a != null && total.b != null)
);
// A Dota game's own page; for LoL, the event's page on the wiki.
const sourceUrl = computed(() => props.details.source.url + encodeURI(String(game.value.sourceId || "").replaceAll(" ", "_")));
const length = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
// "52 min. Team Liquid +22,6 mil de ouro. Abates: 26–39."
const liveText = computed(() => {
  const { seconds, lead, sides } = game.value;
  if (!seconds) return t("gameDetails.drafting");
  const leader = lead ? t("gameDetails.liveLead", { team: teamOf(sides[lead > 0 ? 0 : 1].teamId).name, gold: gold(Math.abs(lead)) }) : t("gameDetails.liveEven");
  return t("gameDetails.liveText", { n: Math.floor(seconds / 60), leader, a: sides[0].kills, b: sides[1].kills });
});
</script>

<style lang="scss" scoped>
.games {
  --g-line: color-mix(in srgb, currentcolor 12%, transparent);

  container-type: inline-size;
  font-family: var(--brj-font);
  font-size: 13px;
}

.muted {
  font-size: 12px;
  font-weight: var(--brj-weight-regular);
  opacity: 0.7;
}

.tabs {
  display: flex;
  gap: 6px;
  margin-bottom: 14px;
  overflow-x: auto;
  scrollbar-width: none;

  button {
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    min-height: 44px;
    padding: 5px 14px;
    border: 1px solid var(--g-line);
    border-radius: 8px;
    color: inherit;
    font: inherit;
    font-size: 12px;
    line-height: 1.4;
    text-align: left;

    &.on {
      border-color: currentcolor;
      background: color-mix(in srgb, currentcolor 8%, transparent);
    }

    &:focus-visible {
      outline: 2px solid var(--brj-flag-green);
      outline-offset: -2px;
    }
  }
}

.result {
  margin: 0 0 12px;
  font-size: 15px;
  font-weight: var(--brj-weight-bold);
}

.live {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  color: var(--a-live, #d4001a);
  font-weight: var(--brj-weight-bold);
}

.live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentcolor;
}

.sides {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 22px;
  margin-top: 20px;
}

table {
  width: 100%;
  border-collapse: collapse;
}

caption {
  padding-bottom: 6px;
  font-size: 15px;
  font-weight: var(--brj-weight-bold);
  text-align: left;
}

.won {
  margin-left: 6px;
  padding: 1px 8px;
  border-radius: 999px;
  background: #007a2e;
  color: var(--brj-white);
  font-size: 11px;
}

thead th {
  padding: 4px 6px;
  border-bottom: 1px solid var(--g-line);
  font-size: 11px;
  font-weight: var(--brj-weight-regular);
  opacity: 0.75;
}

abbr {
  text-decoration: none;
}

th,
td {
  padding: 5px 6px;
  text-align: right;
  white-space: nowrap;
}

th:first-child {
  width: 100%;
  max-width: 0; /* the name gives way to the numbers */
  padding-left: 0;
  text-align: left;
}

td {
  font-variant-numeric: tabular-nums;
}

tbody tr + tr > * {
  border-top: 1px solid var(--g-line);
}

.player {
  display: flex;
  gap: 10px;
  align-items: center;

  img {
    flex-shrink: 0;
    width: 57px;
    height: 32px;
    border-radius: 4px;
    object-fit: cover;
  }
}

.player-text {
  display: flex;
  flex-direction: column;
  min-width: 0;

  > * {
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

/* Each team's number on its side of the label. */
.totals {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 8px;
  margin: 0;

  div {
    display: flex;
    flex-direction: column;
    padding: 8px 12px;
    border-radius: 8px;
    background: color-mix(in srgb, currentcolor 5%, transparent);
  }

  dt {
    font-size: 11px;
    opacity: 0.7;
  }

  dd {
    display: flex;
    justify-content: space-between;
    margin: 0;
    font-size: 15px;
    font-variant-numeric: tabular-nums;
  }

  .more {
    font-weight: var(--brj-weight-bold);
  }
}

.no-image {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 4px;
  background: var(--g-line);
}

/* Champions have square pictures. */
.is-lol {
  .player img {
    width: 36px;
    height: 36px;
  }

  .bans img {
    width: 28px;
    height: 28px;
  }
}

.bans {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin: 8px 0 0;

  img {
    width: 43px;
    height: 24px;
    border-radius: 3px;
    filter: grayscale(1);
    object-fit: cover;
    opacity: 0.65;
  }
}

.credit {
  margin: 16px 0 0;

  a {
    color: inherit;
  }
}

/* Side by side when there is room for both. */
@container (min-width: 900px) {
  .sides {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@container (max-width: 480px) {
  .extra {
    display: none;
  }
}
</style>
