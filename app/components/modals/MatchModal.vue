<template>
  <!-- The match modal ("Arena"): a broadcast scoreboard over the game's artwork, the tournament as a
       lower third, every detail in one scrolling column, and the live chat beside it. Light or dark,
       following the site's theme switch. Opened by MatchModalHost.vue; logic in useMatchDetails. -->
  <div class="arena" :class="{ mobile, 'is-live': d.isLive.value }">
    <!-- Top bar -->
    <div class="arena-bar" :class="{ solid: scrolled }">
      <span class="arena-game">
        <Icon v-if="d.game.value.icon" :icon="d.game.value.icon" class="arena-game-icon" />
        <span class="arena-event">{{ d.eventTitle.value }}</span>
      </span>
      <span class="arena-actions">
        <BookmarkButton :match="d.match.value" variant="bar" class="arena-icon-btn" />
        <button type="button" class="arena-icon-btn" :title="$t('match.share')" :aria-label="$t('match.share')" @click="d.share">
          <v-icon size="20">mdi-share-variant</v-icon>
        </button>
        <button type="button" class="arena-icon-btn" :title="$t('match.close')" :aria-label="$t('match.close')" @click="emit('close')">
          <v-icon size="22">mdi-close</v-icon>
        </button>
      </span>
    </div>

    <div class="arena-scroll" @scroll.passive="onScroll">
      <!-- Scoreboard -->
      <section class="scoreboard" :style="d.game.value.art ? { '--art': `url(${d.game.value.art})` } : null">
        <div
          v-for="(team, index) in d.teams.value"
          :key="index"
          class="side"
          :class="[`side-${index}`, { winner: d.winnerIndex.value === index, loser: d.isFinished.value && d.winnerIndex.value !== -1 && d.winnerIndex.value !== index }]"
        >
          <div class="crest" :class="{ 'is-player': team.isPlayer && team.imageUrl }">
            <img v-if="team.imageUrl || team.country" :src="teamLogoThumb(team.imageUrl, team.country)" alt="" />
            <span v-else class="crest-initials">{{ teamInitials(team.name) }}</span>
            <!-- The organisation's country (a player's nationality in one-on-one games). -->
            <img
              v-if="team.country && team.imageUrl"
              :src="teamLogoThumb(false, team.country)"
              :alt="team.country"
              :title="team.country"
              class="crest-flag"
            />
          </div>
          <div class="side-text">
            <TeamLink :slug="team.isPlayer ? null : team.slug" :name="team.name" :game="d.match.value.videogame?.slug" class="side-acronym">{{ team.acronym }}</TeamLink>
            <span class="side-name">{{ team.name }}</span>
            <span
              v-if="team.id && d.match.value.game_advantage === team.id"
              class="side-advantage"
              :title="$t('matchView.mapAdvantage')"
              :aria-label="$t('matchView.mapAdvantage')"
            >+1</span>
            <FollowButton :match="d.match.value" :index="index" class="side-follow" />
          </div>
        </div>

        <div class="center">
          <template v-if="d.isLive.value || d.isFinished.value">
            <span v-if="d.isLive.value" class="live-chip"><span class="live-dot" />{{ $t("matchView.live") }}</span>
            <span v-else class="state-chip">{{ finalLabel }}</span>
            <div class="score" :aria-label="`${d.scores.value[0]} – ${d.scores.value[1]}`">
              <span :class="{ lead: d.scores.value[0] > d.scores.value[1] }">{{ d.scores.value[0] }}</span>
              <span class="score-sep" aria-hidden="true" />
              <span :class="{ lead: d.scores.value[1] > d.scores.value[0] }">{{ d.scores.value[1] }}</span>
            </div>
          </template>
          <template v-else>
            <span class="state-chip is-soft">{{ d.awaitingStart.value ? $t("matchView.startingSoon") : $t("matchView.startsIn") }}</span>
            <div v-if="d.startsIn.value" class="countdown">
              <span v-for="unit in countdownUnits" :key="unit.key" class="cd-cell">
                <span class="cd-value">{{ unit.value }}</span>
                <span class="cd-label">{{ unit.label }}</span>
              </span>
            </div>
            <div v-else class="score is-pending">VS</div>
          </template>
          <StakeLine :match="d.match.value" pill class="center-stake" />
          <span class="center-meta">
            <span v-if="d.bestOf.value">{{ $t("matchView.bestOf", { n: d.bestOf.value }) }}</span>
            <span>{{ formatDate(d.match.value.begin_at) }}</span>
            <span v-if="movedFrom" class="center-moved">{{ $t("matchView.rescheduledFrom", { time: formatDate(movedFrom) }) }}</span>
          </span>
        </div>
      </section>

      <!-- Lower third: the tournament -->
      <div class="lower-third">
        <span v-if="d.tier.value" class="lt-tier" :class="`tier-${d.tier.value.toLowerCase()}`">{{ $t("match.tier", { tier: d.tier.value }) }}</span>
        <ModalsTournamentInfo :match-info="{ tournament: { ...d.match.value.tournament, tier: null }, league: d.match.value.league }" class="lt-facts" />
      </div>

      <!-- Who wins? Not in the phone app yet. -->
      <MatchPrediction v-if="!isApp" :match="d.match.value" class="arena-prediction" />

      <div class="arena-body">
        <!-- Everything about the match, in one column. Each section is an accordion, open at first
             (the lineups and the road to the title start closed). -->
        <div class="arena-main">
          <!-- Watch: streams grouped by platform, as compact chips; the highlighted one (a Portuguese stream
               for Portuguese visitors, else the official one; see useMatchDetails) first, with an accent. -->
          <ModalsMatchSection class="block">
            <template #title>
              <span>{{ d.isLive.value ? $t("matchView.liveOn") : $t("matchView.willStreamOn") }}</span>
              <!-- Everyone watching on the streams we count (Twitch and Kick). -->
              <span v-if="d.totalViewers.value != null" class="viewers-total">
                <v-icon size="14" aria-hidden="true">mdi-eye</v-icon>{{ $t("match.viewers", { n: formatViewers(d.totalViewers.value, locale) }) }}
              </span>
            </template>
            <p v-if="!d.streams.value.length" class="muted">{{ $t("matchView.noStreams") }}</p>
            <div v-else class="stream-groups">
              <div v-for="group in d.streamGroups.value" :key="group.platform" class="stream-group">
                <span class="stream-provider"><i :class="group.icon" aria-hidden="true" />{{ group.platform }}</span>
                <ul class="stream-chips">
                  <li v-for="stream in group.streams" :key="stream.url">
                    <a
                      :href="stream.url"
                      target="_blank"
                      rel="noopener"
                      class="stream-chip"
                      :class="{ primary: stream === d.primaryStream.value }"
                      :title="`${group.platform}${stream.channel ? `/${stream.channel}` : ''}`"
                    >
                      <v-icon v-if="stream === d.primaryStream.value" size="15" class="chip-play" aria-hidden="true">mdi-play</v-icon>
                      <span class="chip-label">{{ stream.channel || (stream.language ? stream.language.toUpperCase() : $t("matchView.open")) }}</span>
                      <span v-if="stream.channel && stream.language" class="stream-tag">{{ stream.language.toUpperCase() }}</span>
                      <span v-if="stream.official" class="stream-tag">{{ $t("match.official") }}</span>
                      <span v-if="stream.viewers != null" class="stream-viewers" :title="$t('match.viewers', { n: stream.viewers.toLocaleString(locale) })">
                        <v-icon size="13" aria-hidden="true">mdi-eye</v-icon>{{ formatViewers(stream.viewers, locale) }}
                      </span>
                      <v-icon size="13" class="chip-go" aria-hidden="true">mdi-arrow-top-right</v-icon>
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </ModalsMatchSection>

          <!-- Game by game, when there is more than the score (Dota 2). -->
          <v-expand-transition>
            <div v-if="gameDetails.games.length || gameDetails.live">
              <ModalsMatchSection class="block" :title="$t('match.gameByGame')">
                <GameDetails :match="d.match.value" :details="gameDetails" />
              </ModalsMatchSection>
            </div>
          </v-expand-transition>

          <!-- Lineups -->
          <!-- One against one has no lineups. Nor does a live game whose source gives each player's numbers (Valve's Dota,
               LoL Esports): "game by game" above already lists them, with more (owner, 2026-12-15). The match's own page
               keeps its squads: search engines read them. -->
          <ModalsMatchSection v-if="!d.teams.value[0].isPlayer && !liveRoster" class="block lineups-block" :start-open="false" :title="$t('matchView.tabLineups')">
            <div v-if="!d.rosters.value" class="block-loading"><v-progress-circular indeterminate size="24" width="2" /></div>
            <div v-else class="lineups">
              <div v-for="index in [0, 1]" :key="index" class="lineup">
                <h4 class="lineup-team"><TeamLink :slug="d.teams.value[index].slug" :name="d.teams.value[index].name" :game="d.match.value.videogame?.slug">{{ d.teams.value[index].name }}</TeamLink></h4>
                <p v-if="!d.activePlayers(index).length" class="muted">{{ $t("matchView.noLineup") }}</p>
                <button
                  v-for="(player, n) in d.activePlayers(index)"
                  :key="player.id"
                  type="button"
                  class="player-tile"
                  :style="{ '--i': n }"
                  :aria-label="$t('match.openPlayer', { name: player.name })"
                  @click="d.openPlayer(player)"
                >
                  <img v-if="player.image_url" :src="player.image_url" alt="" class="tile-photo" loading="lazy" />
                  <span v-else class="tile-photo is-empty"><v-icon size="18">mdi-account</v-icon></span>
                  <span class="tile-text">
                    <span class="tile-nick">{{ player.name }}</span>
                    <span class="tile-real">{{ [player.first_name, player.last_name].filter(Boolean).join(" ").trim() }}</span>
                  </span>
                  <img v-if="player.nationality" :src="teamLogoThumb(false, player.nationality)" :alt="player.nationality" class="tile-flag" />
                </button>
              </div>
            </div>
          </ModalsMatchSection>

          <ModalsMatchSection class="block" :title="$t('match.headToHead')">
            <ModalsHeadToHead :match-info="d.match.value" :mobile="mobile" />
          </ModalsMatchSection>

          <ModalsMatchSection class="block" :title="$t('match.peopleSaying')">
            <ModalsMatchPosts :match-id="d.match.value.id" :mobile="mobile" />
          </ModalsMatchSection>

          <!-- Road to the title: an accordion, closed at first. The tournament is only fetched the
               first time it's opened (and stays mounted after), which spares PandaScore requests. -->
          <ModalsMatchSection v-if="d.match.value.tournament_id" :start-open="false" @open="roadOpened = true" class="block road-block" :title="$t('road.title')">
            <ModalsRoadToTitle v-if="roadOpened" :match-info="d.match.value" />
          </ModalsMatchSection>

          <ModalsMatchSection class="block" :title="$t('match.relevantLinks')">
            <ModalsMatchLinks :match-info="d.match.value" :mobile="mobile" />
          </ModalsMatchSection>

          <MatchSource :match="d.match.value" />
        </div>

        <!-- Live chat. Beside the column on desktop; on phones it sits above the lineups (CSS order) and
             "detaches" into a layer over the modal instead of a new window. -->
        <aside v-if="!isApp" class="arena-chat" :aria-label="$t('chat.matchTitle')">
          <header class="chat-head">
            <span><span class="live-dot" :class="{ idle: !d.isLive.value }" />{{ $t("matchView.liveChat") }}</span>
            <button v-if="!mobile && !d.chatDetached.value" type="button" class="arena-icon-btn small" :title="$t('chat.detach')" :aria-label="$t('chat.detach')" @click="d.detachChat">
              <v-icon size="16">mdi-open-in-new</v-icon>
            </button>
            <button v-if="mobile && !chatOverModal" type="button" class="arena-icon-btn small" :title="$t('chat.expand')" :aria-label="$t('chat.expand')" @click="chatOverModal = true">
              <v-icon size="16">mdi-arrow-expand</v-icon>
            </button>
          </header>
          <div v-if="d.chatDetached.value" class="chat-away">
            <v-icon size="28">mdi-dock-window</v-icon>
            <p>{{ $t("chat.detachedHere") }}</p>
            <button type="button" @click="d.bringChatBack">{{ $t("chat.bringBack") }}</button>
          </div>
          <!-- One chat at a time: while the layer is open, this spot only says where the chat went. -->
          <div v-else-if="chatOverModal" class="chat-away">
            <v-icon size="28">mdi-arrow-expand</v-icon>
            <p>{{ $t("chat.overModal") }}</p>
            <button type="button" @click="chatOverModal = false">{{ $t("chat.bringBack") }}</button>
          </div>
          <ChatRoom v-else :room="d.chatRoom.value" :match="d.match.value" :fit="mobile" class="arena-chat-room" />
        </aside>
      </div>
    </div>

    <!-- Phones: the chat over the match modal, nearly full screen. The small margin and rounded corners
         show it's a layer on top, which closes back to the match. -->
    <v-dialog v-if="mobile && !isApp" v-model="chatOverModal" class="chat-layer-dialog" :scrim="true" transition="dialog-bottom-transition">
      <section class="arena chat-layer" :class="{ 'is-live': d.isLive.value }" :aria-label="$t('chat.matchTitle')">
        <header class="chat-head">
          <span><span class="live-dot" :class="{ idle: !d.isLive.value }" />{{ $t("matchView.liveChat") }}</span>
          <button type="button" class="arena-icon-btn small" :title="$t('chat.close')" :aria-label="$t('chat.close')" @click="chatOverModal = false">
            <v-icon size="18">mdi-close</v-icon>
          </button>
        </header>
        <ChatRoom :room="d.chatRoom.value" :match="d.match.value" class="chat-layer-room" />
      </section>
    </v-dialog>

    <v-dialog
      :model-value="d.selectedPlayer.value != null"
      :max-width="mobile ? undefined : 640"
      :fullscreen="mobile"
      :transition="mobile ? 'dialog-bottom-transition' : undefined"
      scrollable
      @update:model-value="(open) => !open && (d.selectedPlayer.value = null)"
      @after-leave="settlePlayer"
    >
      <ModalsPlayerCard
        v-if="shownPlayer"
        :key="shownPlayer.id"
        :player-id="shownPlayer.id"
        :initial="shownPlayer"
        :mobile="mobile"
        @close="d.selectedPlayer.value = null"
      />
    </v-dialog>

    <v-snackbar v-model="d.linkCopied.value" :timeout="2500" location="bottom" color="#040c2d">
      <v-icon size="18" class="mr-2">mdi-check-circle</v-icon>{{ $t("match.linkCopiedToast") }}
    </v-snackbar>
  </div>
</template>

<script setup>
import { useDisplay } from "vuetify";
import { rescheduledFrom } from "~/utils/schedule";

const props = defineProps({
  matchInfo: { type: Object, required: true },
});
const emit = defineEmits(["close"]);

const { mobile } = useDisplay();
const { t, locale } = useI18n();
const { teamLogoThumb } = useLogos();
const { formatDate } = useFormatDate();
const d = useMatchDetails(() => props.matchInfo);
const gameDetails = useGameDetails(() => props.matchInfo);
// The game being played comes with each player and their numbers: the lineups would only repeat the names.
const liveRoster = computed(() => {
  const live = gameDetails.value.live;
  return props.matchInfo.status === "running" && !!live?.sides?.every((side) => side.players.length && side.players.some((p) => p.kills != null));
});
// The player card stays on screen while its dialog closes (useLingering).
const { shown: shownPlayer, settle: settlePlayer } = useLingering(d.selectedPlayer);
// Phones: the chat opened as a layer over the modal (the "detach" of small screens).
const chatOverModal = ref(false);

// The road to the title loads on its first opening.
const roadOpened = ref(false);

// The top bar floats over the scoreboard, and turns solid once the content scrolls under it.
const scrolled = ref(false);
const onScroll = (event) => (scrolled.value = event.target.scrollTop > 24);

const movedFrom = computed(() => rescheduledFrom(d.match.value));
const finalLabel = computed(() => {
  if (d.match.value.forfeit) return t("matchView.forfeitWin");
  if (d.match.value.draw) return t("matchView.draw");
  return t("matchView.final");
});


const pad = (n) => String(n).padStart(2, "0");
const countdownUnits = computed(() => {
  const s = d.startsIn.value;
  if (!s) return [];
  const units = [
    { key: "h", value: pad(s.hours), label: t("matchView.hours") },
    { key: "m", value: pad(s.minutes), label: t("matchView.minutes") },
    { key: "s", value: pad(s.seconds), label: t("matchView.seconds") },
  ];
  return s.days ? [{ key: "d", value: s.days, label: t("matchView.days") }, ...units] : units;
});
</script>

<style lang="scss" scoped>
/* ---- Palette. Light: daylight arena; dark: night stadium. Brand blue, Brazil yellow highlights. ---- */
.arena {
  --a-bg: #f3f5fa;
  --a-panel: #ffffff;
  --a-tile: rgb(11 21 48 / 4%);
  --a-tile-hover: rgb(11 21 48 / 8%);
  --a-line: rgb(11 21 48 / 10%);
  --a-text: #0b1530;
  --a-muted: #5b6582;
  --a-lead: var(--brj-flag-green);
  --a-art-opacity: 0.32;
  --a-wash: rgb(243 245 250 / 25%);
  --a-scan: rgb(11 21 48 / 3%);
  --a-blue: var(--brj-flag-blue);
  --a-live: #e5172f;
  --a-display: "Saira Condensed", "Poppins", sans-serif;

  position: relative;
  display: flex;
  flex-direction: column;
  height: min(92dvh, 900px);
  overflow: hidden;
  border-radius: 18px;
  background: var(--a-bg);
  color: var(--a-text);
  font-family: var(--brj-font);
  box-shadow: 0 30px 80px rgb(0 0 0 / 35%), 0 0 0 1px var(--a-line);

  &.mobile {
    height: 100dvh;
    border-radius: 0;
  }
}

[data-theme="dark"] .arena {
  --a-bg: #05070f;
  --a-panel: #0b1022;
  --a-tile: rgb(255 255 255 / 4%);
  --a-tile-hover: rgb(255 255 255 / 9%);
  --a-line: rgb(255 255 255 / 9%);
  --a-text: #eef2ff;
  --a-muted: #8e98b8;
  --a-lead: var(--brj-flag-yellow);
  --a-art-opacity: 0.55;
  --a-wash: rgb(5 7 15 / 15%);
  --a-scan: rgb(255 255 255 / 3%);
  --a-blue: #3d7bff;
  --a-live: #ff3b4f;
}

.muted {
  margin: 0;
  color: var(--a-muted);
  font-size: 13px;
}

.arena-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  scrollbar-color: var(--a-line) transparent;

  /* Phones scroll by touch: no scrollbar eating into the full-screen modal's width. */
  .mobile & {
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }
}

/* ---- Top bar (floats over the scoreboard) ---- */
.arena-bar {
  position: absolute;
  inset: 0 0 auto;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  height: 58px;
  padding: 0 14px 0 20px;
  border-bottom: 1px solid transparent;
  pointer-events: none;
  transition: background 0.2s, border-color 0.2s;

  > * {
    pointer-events: auto;
  }

  &.solid {
    border-bottom-color: var(--a-line);
    background: color-mix(in srgb, var(--a-bg) 88%, transparent);
    backdrop-filter: blur(12px);
    pointer-events: auto;
  }
}

.arena-game {
  display: inline-flex;
  gap: 10px;
  align-items: center;
  min-width: 0;
  color: var(--a-muted);
  font-size: 12px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.arena-game-icon {
  flex-shrink: 0;
  width: 30px;
  height: 22px;
  color: var(--a-text);
}

.arena-event {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.arena-actions {
  display: inline-flex;
  gap: 4px;
}

.arena-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border: 0;
  border-radius: 50%;
  background: var(--a-tile);
  color: var(--a-text);
  cursor: pointer;
  backdrop-filter: blur(6px);
  transition: background 0.15s;

  .v-icon {
    color: inherit;
  }

  &:hover,
  &:focus-visible {
    background: var(--a-tile-hover);
  }

  &.small {
    width: 30px;
    height: 30px;
  }
}

/* ---- Scoreboard ---- */
.scoreboard {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  gap: 24px;
  align-items: center;
  padding: 44px 40px 0;
  isolation: isolate;
  overflow: hidden;

  /* The game's artwork, washed into the page colour. */
  &::before {
    position: absolute;
    inset: 0;
    z-index: -2;
    background: var(--art, none) center 30% / cover no-repeat;
    content: "";
    filter: saturate(1.15);
    opacity: var(--a-art-opacity);
    transform: scale(1.06);
    animation: arena-drift 18s ease-in-out infinite alternate;
  }

  /* Broadcast scanlines and a fade into the page. */
  &::after {
    position: absolute;
    inset: 0;
    z-index: -1;
    background:
      repeating-linear-gradient(0deg, var(--a-scan) 0 1px, transparent 1px 3px),
      radial-gradient(ellipse 70% 90% at 50% 40%, var(--a-wash), var(--a-bg) 85%),
      linear-gradient(180deg, rgb(0 39 118 / 22%), transparent 40%, var(--a-bg));
    content: "";
  }

  .mobile & {
    gap: 10px;
    /* Clears the top bar, which spans the whole width on phones. */
    padding: 58px 16px 0;
  }
}

@keyframes arena-drift {
  to {
    transform: scale(1.12) translate(-1.5%, 1%);
  }
}

@keyframes arena-in {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
}

.side {
  display: flex;
  gap: 18px;
  align-items: center;
  min-width: 0;
  animation: arena-in 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both;

  /* Crests sit next to the score: after the name on the left team, before it on the right. */
  &.side-0 {
    grid-column: 1;
    grid-row: 1;
    justify-content: flex-end;
    text-align: right;

    .crest {
      order: 2;
    }
  }

  &.side-1 {
    grid-column: 3;
    grid-row: 1;
    justify-content: flex-start;
    text-align: left;
    animation-delay: 0.08s;
  }

  &.loser {
    opacity: 0.45;
  }

  .mobile & {
    flex-direction: column;
    gap: 8px;

    &.side-0,
    &.side-1 {
      justify-content: center;
      text-align: center;
    }

    &.side-0 .crest {
      order: 0;
    }
  }
}

.crest {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 108px;
  height: 108px;
  padding: 16px;
  border-radius: 24px;
  background: var(--a-panel);
  box-shadow: inset 0 0 0 1px var(--a-line), 0 18px 40px rgb(0 0 0 / 18%);

  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .winner & {
    box-shadow: inset 0 0 0 2px var(--a-lead), 0 0 40px rgb(255 223 0 / 20%);
  }

  .mobile & {
    width: 72px;
    height: 72px;
    padding: 10px;
    border-radius: 18px;
  }
}

[data-theme="dark"] .crest {
  background: linear-gradient(145deg, rgb(255 255 255 / 12%), rgb(255 255 255 / 3%));
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 14%), 0 18px 40px rgb(0 0 0 / 45%);
  backdrop-filter: blur(8px);
}

.crest {
  position: relative;

  /* A player's photo fills the tile instead of floating in it like a logo. */
  /* (No overflow: hidden, or the corner flag would be cut; the photo rounds itself.) */
  &.is-player {
    padding: 0;

    > img:first-child {
      border-radius: inherit;
      object-fit: cover;
    }
  }
}

.crest-flag {
  position: absolute;
  right: -8px;
  bottom: -6px;
  width: 34px !important;
  height: 25px !important;
  border-radius: 5px;
  box-shadow: 0 0 0 2px var(--a-panel), 0 4px 10px rgb(0 0 0 / 25%);
  object-fit: cover !important;

  .mobile & {
    right: -6px;
    bottom: -4px;
    width: 26px !important;
    height: 19px !important;
  }
}

.crest-initials {
  font-family: var(--a-display);
  font-size: 34px;
  font-weight: 800;
}

.side-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.side-acronym {
  font-family: var(--a-display);
  font-size: clamp(34px, 5vw, 56px);
  font-weight: 800;
  line-height: 0.95;
  letter-spacing: 0.01em;
  text-transform: uppercase;

  .mobile & {
    font-size: 26px;
  }
}

.side-name {
  overflow: hidden;
  color: var(--a-muted);
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* The team that starts a map up (PandaScore game_advantage), e.g. an upper-bracket finalist. */
.side-advantage {
  align-self: flex-end;
  margin-top: 4px;
  padding: 0 7px;
  border-radius: 999px;
  background: var(--a-lead);
  color: #0b1530;
  font-size: 11px;
  font-weight: 700;
  line-height: 18px;

  .side-1 & {
    align-self: flex-start;
  }

  .mobile & {
    align-self: center;
  }
}

.side-follow {
  align-self: flex-end;
  margin: 8px 0 10px; /* the tournament strip starts right below */

  .side-1 & {
    align-self: flex-start;
  }

  .mobile & {
    align-self: center;
  }
}

.center {
  grid-column: 2;
  grid-row: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: center;
  animation: arena-in 0.6s 0.15s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

.live-chip,
.state-chip {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 3px 12px;
  border-radius: 4px;
  font-family: var(--a-display);
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
}

.live-chip {
  background: var(--a-live);
  color: #fff;
}

.state-chip {
  background: var(--a-tile-hover);

  &.is-soft {
    background: none;
    color: var(--a-muted);
  }
}

.live-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 6px;
  border-radius: 50%;
  background: var(--a-live);
  animation: arena-pulse 1.4s ease-in-out infinite;

  .live-chip & {
    margin-right: 0;
    background: #fff;
  }

  &.idle {
    background: var(--a-muted);
    animation: none;
  }
}

@keyframes arena-pulse {
  50% {
    opacity: 0.25;
  }
}

.score {
  display: flex;
  gap: 18px;
  align-items: center;
  font-family: var(--a-display);
  font-size: clamp(64px, 9vw, 104px);
  font-weight: 800;
  line-height: 0.9;
  font-variant-numeric: tabular-nums;

  .lead {
    color: var(--a-lead);
  }

  &.is-pending {
    color: var(--a-line);
    font-size: 64px;
  }

  .mobile & {
    gap: 10px;
    font-size: 54px;
  }
}

.score-sep {
  width: 14px;
  height: 4px;
  border-radius: 2px;
  background: var(--a-muted);
  opacity: 0.5;
}

.countdown {
  display: flex;
  gap: 6px;
}

.cd-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 62px;
  padding: 8px 6px 6px;
  border-radius: 10px;
  background: var(--a-panel);
  box-shadow: inset 0 0 0 1px var(--a-line);

  .mobile & {
    min-width: 48px;
  }
}

[data-theme="dark"] .cd-cell {
  background: rgb(255 255 255 / 6%);
}

.cd-value {
  font-family: var(--a-display);
  font-size: 40px;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;

  .mobile & {
    font-size: 28px;
  }
}

.cd-label {
  color: var(--a-muted);
  font-size: 10px;
  letter-spacing: 0.15em;
  text-transform: uppercase;
}

.center-meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  color: var(--a-muted);
  font-size: 12px;
  letter-spacing: 0.06em;

  span + span::before {
    margin-right: 10px;
    content: "•";
  }

  .center-moved {
    color: var(--a-text);
  }

  .mobile & {
    flex-direction: column;
    gap: 0;
    align-items: center;
    font-size: 11px;

    span + span::before {
      display: none;
    }
  }
}

/* ---- Lower third ---- */
.lower-third {
  display: flex;
  align-items: stretch;
  margin: 0 20px;
  overflow: hidden;
  border-radius: 8px;
  background: var(--a-panel);
  box-shadow: inset 0 0 0 1px var(--a-line);

  .mobile & {
    margin: 0 12px;
  }
}

[data-theme="dark"] .lower-third {
  background: rgb(255 255 255 / 5%);
}

.lt-tier {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  padding: 0 18px 0 16px;
  background: var(--a-blue);
  color: #fff;
  font-family: var(--a-display);
  font-size: 16px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  clip-path: polygon(0 0, 100% 0, calc(100% - 10px) 100%, 0 100%);

  &.tier-s {
    background: var(--brj-flag-yellow);
    color: var(--brj-alt-blue);
  }
}

.lt-facts {
  flex-wrap: nowrap;
  justify-content: flex-start;
  margin: 0;
  padding: 8px 12px;
  overflow-x: auto;
  scrollbar-width: none;

  /* On phones the facts wrap to a second line instead of scrolling sideways (it hid the last ones). */
  .mobile & {
    flex-wrap: wrap;
    overflow-x: visible;
  }

  /* (:not(.is-tier) outweighs the badges' own dark theme box.) */
  :deep(.badge:not(.is-tier)) {
    border: 0;
    background: none;
    color: var(--a-muted);
  }

  :deep(.badge:not(.is-tier) + .badge:not(.is-tier)) {
    border-left: 1px solid var(--a-line);
    border-radius: 0;
  }
}

/* ---- Body ---- */
.arena-prediction {
  margin: 12px 20px 0;
  padding: 14px 20px;
  border-radius: 8px;
  background: var(--a-panel);
  box-shadow: inset 0 0 0 1px var(--a-line);

  :deep(.sides) {
    max-width: 620px;
    margin: 0 auto;
  }

  .mobile & {
    margin: 12px 12px 0;
    padding: 12px;
  }
}

.arena-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 20px;
  align-items: start;
  padding: 20px;

  .mobile & {
    grid-template-columns: minmax(0, 1fr);
    padding: 12px;
  }
}

.arena-main {
  display: flex;
  flex-direction: column;
  gap: 26px;
  min-width: 0;
}

.block {
  min-width: 0;

  /* The embedded components' own titles are replaced by this block's. */
  :deep(.section-title) {
    display: none;
  }

  :deep(.match-posts),
  :deep(.h2h-section),
  :deep(.links-section) {
    margin-bottom: 0;
  }
}

.block-loading {
  display: flex;
  justify-content: center;
  padding: 16px 0;
}

/* Streams: quiet rows */
/* Streams: one line per platform, its streams as chips that wrap. */
.stream-groups {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.stream-group {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: 10px;
  align-items: start;

  .mobile & {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }
}

.stream-provider {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  min-height: 34px;
  color: var(--a-muted);
  font-size: 13px;
  font-weight: 600;

  i {
    width: 16px;
    text-align: center;
  }

  .mobile & {
    min-height: 0;
  }
}

.stream-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;

  /* Without a limit here the chip grows with its channel's name, past the screen, and never cuts it. */
  li {
    min-width: 0;
    max-width: 100%;
  }
}

.stream-chip {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  max-width: 100%;
  height: 34px;
  box-sizing: border-box;
  padding: 0 10px 0 12px;
  border-radius: 999px;
  background: var(--a-tile);
  box-shadow: inset 0 0 0 1px var(--a-line);
  color: var(--a-text);
  font-size: 13px;
  text-decoration: none;
  transition: background 0.15s, box-shadow 0.15s;

  &:hover,
  &:focus-visible {
    background: var(--a-tile-hover);
  }

  &.primary {
    padding-left: 8px;
    box-shadow: inset 0 0 0 2px var(--a-blue);
    font-weight: 700;

    .is-live & {
      box-shadow: inset 0 0 0 2px var(--a-live);
    }
  }
}

.chip-play {
  color: var(--a-blue);

  .is-live & {
    color: var(--a-live);
  }
}

.chip-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chip-play,
.chip-go {
  flex-shrink: 0;
}

.chip-go {
  color: var(--a-muted);
}

/* Viewer counts: the live red, so they read as "live now" at a glance. */
.stream-viewers,
.viewers-total {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 3px;
  color: var(--brj-error);
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.viewers-total {
  margin-left: auto;
  font-family: var(--brj-font);
  letter-spacing: 0;
  text-transform: none;
}

.stream-tag {
  flex-shrink: 0;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--a-tile-hover);
  color: var(--a-muted);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.06em;
}

/* Lineups */
.lineups {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;

  .mobile & {
    grid-template-columns: minmax(0, 1fr);
  }
}

.lineup-team {
  margin: 0 0 8px;
  color: var(--a-muted);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.player-tile {
  box-sizing: border-box; /* its width: 100% includes the padding (it overflowed on phones) */
  display: flex;
  gap: 12px;
  align-items: center;
  width: 100%;
  margin-bottom: 6px;
  padding: 6px 12px 6px 6px;
  border: 0;
  border-radius: 12px;
  background: var(--a-tile);
  box-shadow: inset 0 0 0 1px var(--a-line);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  animation: arena-in 0.45s calc(var(--i) * 0.05s) both;
  transition: background 0.15s, box-shadow 0.15s, transform 0.15s;

  &:hover,
  &:focus-visible {
    background: var(--a-tile-hover);
    box-shadow: inset 0 0 0 1px var(--a-lead);
    transform: translateX(3px);
  }
}

.tile-photo {
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: var(--a-tile-hover);
  object-fit: cover;

  &.is-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--a-muted);
  }
}

.tile-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.tile-nick {
  font-family: var(--a-display);
  font-size: 19px;
  font-weight: 700;
  line-height: 1.1;
}

.tile-real {
  overflow: hidden;
  color: var(--a-muted);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tile-flag {
  width: 22px;
  border-radius: 2px;
}

/* ---- Chat column ---- */
/* Sticks below the top bar (58px) while the details scroll. */
.arena-chat {
  position: sticky;
  top: 72px;
  display: flex;
  flex-direction: column;
  height: min(620px, calc(min(92dvh, 900px) - 92px));
  overflow: hidden;
  border-radius: 14px;
  background: var(--a-panel);
  box-shadow: inset 0 0 0 1px var(--a-line);

  .mobile & {
    --chat-fit-max: 60dvh;
    position: static;
    height: auto;
  }
}

.chat-head {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  padding: 10px 10px 10px 14px;
  border-bottom: 1px solid var(--a-line);
  font-family: var(--a-display);
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.arena-chat-room {
  flex: 1;
  min-height: 0;
}

/* Phones: one column where the chat comes right after the streams, above the lineups. The main
   column "dissolves" (display: contents) so its sections and the chat share one ordered list. */
.mobile .arena-body {
  display: flex;
  flex-direction: column;
  gap: 26px;
  align-items: stretch; // full width (the desktop grid's "start" would shrink the chat to its content)
}

.mobile .arena-main {
  display: contents;

  > * {
    order: 3;
  }

  > :first-child {
    order: 1;
  }
}

.mobile .arena-chat {
  order: 2;
}

/* The chat layer over the modal: 8px from every edge, rounded, so the match shows it's underneath. */
.chat-layer-dialog :deep(.v-overlay__content) {
  width: calc(100vw - 16px) !important;
  max-width: none !important;
  height: calc(100dvh - 16px) !important;
  max-height: none !important;
  margin: 8px !important;
}

.chat-layer {
  height: 100%;
  border-radius: 18px;
  box-shadow: 0 20px 60px rgb(0 0 0 / 45%), 0 0 0 1px var(--a-line);
}

.chat-layer-room {
  flex: 1;
  min-height: 0;
}

.chat-away {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  align-items: center;
  justify-content: center;
  padding: 16px;
  color: var(--a-muted);
  text-align: center;

  p {
    margin: 0;
  }

  button {
    border: 0;
    background: none;
    color: var(--a-blue);
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }
}

/* Phones: the modal slides in as one piece. Blurs and movements inside it would be redrawn at every frame
   of the slide, and there's nothing behind a full-screen modal worth blurring. */
.arena.mobile {
  .arena-icon-btn,
  .crest {
    backdrop-filter: none;
  }

  .arena-bar.solid {
    background: var(--a-bg);
    backdrop-filter: none;
  }

  .scoreboard::before,
  .side,
  .center,
  .player-tile {
    animation: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .scoreboard::before,
  .side,
  .center,
  .player-tile,
  .live-dot {
    animation: none;
  }
}
</style>
