<template>
  <!-- Upcoming match card ("Próximas partidas"). A button can't hold another button, so the card is a
       box with two: one covering it that opens the match (with a single spoken label for the whole
       card) and the bookmark toggle on top. What the card shows is hidden from screen readers. -->
  <div class="big-card">
    <a class="card-hit" :href="matchPath(matchInfo.id)" :aria-label="cardLabel + pickSplitLabel(matchInfo)" @click="openFromLink($event, matchInfo.id)" />
    <BookmarkButton :match="matchInfo" variant="card" class="card-bookmark" />
    <div class="card-header" :class="{ 'has-band': specialMatchName }" aria-hidden="true">
      <img v-if="gameArt" class="game-image" :class="{ 'is-lol': matchInfo.videogame.name === 'LoL' }" :src="gameArt" :alt="matchInfo.videogame.name" />
      <!-- No artwork for this game yet: a plain black strip, so missing ones are easy to spot. -->
      <span v-else class="game-image is-blank" />
      <div class="header-tags">
        <img v-if="national" class="national-flag" src="~/assets/image/br-flag.svg" :alt="$t('cards.national')" :title="$t('cards.national')" />
        <CardsTierTag :match-info="matchInfo" />
      </div>
      <div v-if="specialMatchName" class="stage-band">
        <span class="stage-name">{{ specialMatchName }}</span>
        <span v-if="waiting" class="stage-countdown is-waiting">{{ $t("cards.waitingToStart") }}</span>
        <span v-else-if="countdown" class="stage-countdown" :aria-label="countdown">
          <!-- Poppins has no tabular digits, so each digit gets a fixed-width slot and the clock stays still. -->
          <span v-for="(char, i) in countdown" :key="i" :class="{ digit: char !== ':' }" aria-hidden="true">{{ char }}</span>
        </span>
      </div>
      <span v-if="matchInfo.status === 'running'" class="live-indicator">
        <span class="live-dot" aria-hidden="true" />{{ $t("cards.live") }}
      </span>
    </div>

    <div class="card-body" aria-hidden="true">
      <div class="match-info">
        <p class="match-league">
          {{ matchInfo.league.name }}
        </p>
        <p>
          {{ formatDate(matchInfo.begin_at) }}
          <span v-if="movedFrom" class="rescheduled" :title="$t('matchView.rescheduledFrom', { time: formatDate(movedFrom) })">
            {{ $t("cards.rescheduled") }}
          </span>
        </p>
      </div>

      <div v-if="matchInfo.opponents.length === 2" class="opponents" :style="{ '--chars': slugLength }">
        <span v-for="(opponent, index) in matchInfo.opponents" :key="index" class="team" :class="`team-${index}`">
          <img
            v-if="opponentImage(opponent)"
            class="team-logo"
            :src="opponentImage(opponent)"
            alt=""
          />
          <TeamInitials v-else class="team-logo" :name="opponent.opponent.name" />
          <span class="acronym">{{ opponent.opponent.acronym || opponent.opponent.name }}</span>
        </span>
        <span class="versus" aria-hidden="true">x</span>
      </div>
      <PickSplit :match="matchInfo" class="card-split" />
    </div>
  </div>
</template>

<script setup>
import { hasBrazilianConnection } from "~/utils/brazil";
import { rescheduledFrom } from "~/utils/schedule";

const props = defineProps({
  matchInfo: { type: Object, required: true },
});

const { opponentImage } = useLogos();
const { formatDate } = useFormatDate();
const { matchPath, openFromLink } = useMatchModal();
const { t } = useI18n();
const { pickSplitLabel } = usePickSplits();

const national = computed(() => hasBrazilianConnection(props.matchInfo));
// One spoken label for the card: teams, game, league, date, stage (utils/upcomingMatch.js).
const upcomingView = useUpcomingView();
const cardLabel = computed(() => upcomingView(props.matchInfo).label);
const movedFrom = computed(() => rescheduledFrom(props.matchInfo));

// Letters of the longer team slug: the slugs are as big as it allows (see .acronym).
const slugLength = computed(() => {
  const lengths = props.matchInfo.opponents.map(({ opponent }) => (opponent.acronym || opponent.name || "").length);
  return Math.min(6, Math.max(3, ...lengths));
});

// Playoff stage, shown in the yellow band ("Grande final" in the design).
const specialMatchName = computed(() => {
  const name = props.matchInfo.name.toLowerCase();
  if (name.includes("semifinal")) return t("cards.semifinal");
  if (name.includes("quarterfinal")) return t("cards.quarterfinal");
  if (name.includes("playoffs")) return t("cards.playoffs");
  if (name.includes("final")) return t("cards.final");
  return null;
});

// Countdown to the start (hh:mm:ss), only while the stage band is shown. Once the scheduled time has
// passed and the match still has not started (delays are common), a short text replaces the clock.
// Starts from the server's render time, so the first render matches the server's HTML (useClientTime).
const { initialNow } = useClientTime();
const now = ref(initialNow());
let timer = null;
onMounted(() => {
  if (!specialMatchName.value) return;
  now.value = Date.now();
  timer = setInterval(() => (now.value = Date.now()), 1000);
});
onBeforeUnmount(() => clearInterval(timer));

const diff = computed(() => new Date(props.matchInfo.begin_at) - now.value);
const waiting = computed(() => props.matchInfo.status === "not_started" && !(diff.value > 0));

const countdown = computed(() => {
  if (props.matchInfo.status !== "not_started" || !(diff.value > 0)) return null;
  const total = Math.floor(diff.value / 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
});

const gameArt = computed(() => videoGameImage(props.matchInfo.videogame?.name));

/**
 * Image at the top of the card for each game (its white logo is part of the image), or null when we have none (the card shows a black strip).
 * @param {String} videogameName
 * @returns {URL|String|null} URL of the locally hosted image.
 */
function videoGameImage(videogameName) {
  switch (videogameName) {
    case "LoL":
      return new URL("~/assets/image/LoLBg.png", import.meta.url);
    case "Counter-Strike":
      return new URL("~/assets/image/counterStrikeBg.png", import.meta.url);
    case "Dota 2":
      return new URL("~/assets/image/dota2Bg.png", import.meta.url);
    case "Valorant":
      return new URL("~/assets/image/valorantBg.png", import.meta.url);
    case "Rainbow 6 Siege":
      return new URL("~/assets/image/rb6Bg.png", import.meta.url);
    case "Rocket League":
      return new URL("~/assets/image/rocketLeagueBg.webp", import.meta.url);
    case "StarCraft 2":
      return new URL("~/assets/image/starcraft2Bg.webp", import.meta.url);
    case "King of Glory":
      return new URL("~/assets/image/kingOfGloryBg.webp", import.meta.url);
    case "Arena of Valor":
      return new URL("~/assets/image/arenaOfValorBg.webp", import.meta.url);
    case "Overwatch":
      return new URL("~/assets/image/overwatchBg.webp", import.meta.url);
    case "Call of Duty":
      return new URL("~/assets/image/callOfDutyBg.webp", import.meta.url);
    case "EA Sports FC":
      return new URL("~/assets/image/eaFcBg.webp", import.meta.url);
    case "PUBG":
      return new URL("~/assets/image/pubgBg.webp", import.meta.url);
    case "Mobile Legends: Bang Bang":
      return new URL("~/assets/image/mobileLegendsBg.webp", import.meta.url);
    case "LoL Wild Rift":
      return new URL("~/assets/image/wildRiftBg.webp", import.meta.url);
    case "Street Fighter 6":
      return new URL("~/assets/image/streetFighter6Bg.webp", import.meta.url);
    case "Tekken 8":
      return new URL("~/assets/image/tekken8Bg.webp", import.meta.url);
    case "StarCraft Brood War":
      return new URL("~/assets/image/broodWarBg.webp", import.meta.url);
    default:
      return null;
  }
}
</script>

<style lang="scss" scoped>
.big-card {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--brj-cold-gray);
  border-radius: var(--brj-radius-md);
  background: var(--brj-white);
  box-shadow: var(--brj-shadow-md);
  font-family: var(--brj-font);
  text-align: center;
  transition: box-shadow 0.15s;

  &:hover {
    box-shadow: var(--brj-shadow);
  }

  // The keyboard ring shows on the whole card when its open button has focus.
  &:has(.card-hit:focus-visible) {
    outline: 2px solid var(--brj-flag-blue);
    outline-offset: 2px;
  }
}

// Covers the card and opens the match; the bookmark sits above it.
.card-hit {
  position: absolute;
  inset: 0;
  z-index: 1;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;

  &:focus-visible {
    outline: none; // drawn on the card instead
  }
}

.card-bookmark {
  position: absolute;
  top: 0;
  right: 6px;
  z-index: 2;
}

.card-header {
  --band-height: 30px;

  position: relative;
  flex-shrink: 0;
  height: 88px;
  background: var(--brj-gradient-azul);
}

.game-image {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;

  &.is-blank {
    background: var(--brj-black-piano);
  }

  /* The game's logo is part of the art, in its middle; only LoL's sits higher. */
  &.is-lol {
    object-position: 50% 25%;
  }
}

/* The art takes only the space above the stage band, or the band would cover the game's logo. */
.has-band .game-image {
  height: calc(100% - var(--band-height));
}

.header-tags {
  position: absolute;
  top: 8px;
  left: 8px;
  display: flex;
  gap: 6px;
  align-items: center;
}

.national-flag {
  display: block;
  width: 24px;
  height: auto;
  border-radius: 2px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
}

.stage-band {
  position: absolute;
  inset: auto 0 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: var(--band-height);
  padding: 0 12px;
  background: var(--brj-flag-yellow);
}

.stage-name {
  color: var(--brj-white);
  font-size: var(--brj-text-body);
  font-weight: var(--brj-weight-bold);
  text-transform: uppercase;
}

.stage-countdown {
  color: var(--brj-smoke);
  font-size: var(--brj-text-body);
  white-space: nowrap;

  .digit {
    display: inline-block;
    width: 0.62em;
    text-align: center;
  }
}

.card-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  flex: 1;
  min-height: 0;
  padding: 8px 12px;
}

.match-info {
  width: 100%;
  color: var(--brj-fog);
  font-size: var(--brj-text-body);
  line-height: 1.5;

  p {
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.card-split {
  flex-shrink: 0;
  color: var(--brj-smoke);
}

/* Team 0 · x · team 1, with the "x" centered whatever the name lengths. */
.opponents {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  flex: 1;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 0;
  container-type: inline-size;
}

.team {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;

  &.team-0 {
    grid-column: 1;
    justify-content: flex-end;
  }

  &.team-1 {
    grid-column: 3;
    justify-content: flex-start;
  }
}

.team-logo {
  flex-shrink: 0;
  width: 40px;
  height: 44px;
  object-fit: contain;
}

/* As big as the longer slug allows: half the row, less the logo, gaps and half the "x" (58px), shared by
   its letters (about 0.74em each in Poppins Bold). Never under 20px: what still doesn't fit is cut. */
.acronym {
  min-width: 0;
  overflow: hidden;
  color: var(--brj-black-piano);
  font-size: clamp(20px, (50cqi - 58px) / (var(--chars) * 0.74), 28px);
  font-weight: var(--brj-weight-bold);
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.versus {
  grid-column: 2;
  grid-row: 1;
  color: var(--brj-fog);
  font-size: var(--brj-text-subtitle);
  font-weight: var(--brj-weight-bold);
  line-height: 1;
}

// Badge on the header image, so the body stays the same height.
.live-indicator {
  position: absolute;
  top: 8px;
  right: 36px; // left of the bookmark
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: var(--brj-radius-pill);
  background: var(--brj-white);
  color: var(--brj-error);
  font-size: var(--brj-text-caption);
}

.live-dot {
  position: relative;
  width: 16px;
  height: 16px;
  border: 1px solid currentColor;
  border-radius: 50%;

  &::after {
    content: "";
    position: absolute;
    inset: 3px;
    border-radius: 50%;
    background: currentColor;
  }
}

/* Dark mode (not part of the design system yet) */
[data-theme="dark"] .big-card {
  border-color: var(--border, #333333);
  background: var(--bg-secondary, #1a1a1a);

  .acronym {
    color: #ffffff;
  }

  .match-info,
  .card-split {
    color: #e0e0e0;
  }
}

/* Moved by half an hour or more; the original time is in the tooltip. */
.rescheduled {
  display: inline-block;
  margin-left: 6px;
  padding: 0 6px;
  border-radius: 999px;
  background: rgb(255 193 7 / 22%);
  color: inherit;
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;
  vertical-align: 1px;
}

/* One column beside the sidebar: the widest cards (up to 475px), so the art is scaled up the most. A
   taller header keeps the whole game logo in view above the stage band. */
@media (min-width: 701px) and (max-width: 999px) {
  .card-header {
    height: 100px;
  }
}

/* Phones: two cards per row (about 170px wide each). Smaller header and text, and the two teams one
   per line, centered, with a small "x" between them (side by side the names wouldn't fit). */
@media (max-width: 700px) {
  .card-header {
    --band-height: 22px;

    height: 62px;
  }

  .header-tags {
    top: 6px;
    left: 6px;
  }

  .stage-band {
    gap: 6px;
    padding: 0 8px;
  }

  .stage-name,
  .stage-countdown {
    overflow: hidden;
    font-size: 11px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* "Waiting to start" doesn't fit beside the stage at this width; the countdown digits do. */
  .stage-countdown.is-waiting {
    display: none;
  }

  .live-indicator {
    top: 6px;
    right: 34px;
    padding: 1px 6px;
    font-size: 11px;
  }

  .live-dot {
    width: 12px;
    height: 12px;

    &::after {
      inset: 2px;
    }
  }

  .card-body {
    gap: 4px;
    padding: 8px 10px;
  }

  .match-info {
    font-size: 12px;
    line-height: 1.4;
  }

  .rescheduled {
    margin-left: 4px;
    padding: 0 5px;
    font-size: 10px;
    line-height: 16px;
  }

  .opponents {
    grid-template-columns: minmax(0, 1fr);
    flex: none;
    gap: 1px;
    margin: auto 0 0;
  }

  .team.team-0,
  .team.team-1 {
    grid-column: 1;
    justify-content: center;
  }

  .team.team-0 {
    grid-row: 1;
  }

  .team.team-1 {
    grid-row: 3;
  }

  .team-logo {
    width: 22px;
    height: 18px;
  }

  .acronym {
    font-size: 15px;
  }

  .versus {
    grid-column: 1;
    grid-row: 2;
    justify-self: center;
    font-size: 11px;
    font-weight: var(--brj-weight-regular);
  }
}
</style>
