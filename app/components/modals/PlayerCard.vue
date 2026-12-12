<template>
  <!-- A player's profile, recent matches and chat. Opens on top of the match modal when a player is
       clicked in the rosters (MatchModal.vue); a recent match opens its result on top of this one. -->
  <v-card class="player-card" :class="{ mobile }">
    <button type="button" class="player-close" :aria-label="$t('match.close')" :title="$t('match.close')" @click="emit('close')">
      <v-icon size="22">mdi-close</v-icon>
    </button>

    <!-- Profile: the roster entry shows at once; the server adds the photo, team and matches. -->
    <header class="player-header">
      <img v-if="player.imageUrl" :src="player.imageUrl" alt="" class="player-photo" />
      <div v-else class="player-photo is-empty"><v-icon size="40">mdi-account</v-icon></div>
      <div class="player-identity">
        <h3 class="player-name">
          {{ player.name }}
          <img v-if="player.nationality" :src="teamLogoThumb(false, player.nationality)" :alt="player.nationality" :title="player.nationality" class="player-flag" />
        </h3>
        <p v-if="realName" class="player-real-name">{{ realName }}</p>
        <ul class="player-facts">
          <li v-if="player.team" class="player-team">
            <img v-if="player.team.imageUrl" :src="player.team.imageUrl" alt="" />
            {{ player.team.name }}
          </li>
          <li v-if="player.videogame?.name">{{ player.videogame.name }}</li>
          <li v-if="player.age">{{ $t("match.age", { n: player.age }) }}</li>
          <li v-if="player.role">{{ player.role }}</li>
          <li v-if="player.active === false" class="is-inactive">{{ $t("match.inactive") }}</li>
        </ul>
      </div>
    </header>

    <div v-if="loading" class="player-loading">
      <v-progress-circular indeterminate color="primary" size="28" width="2" />
    </div>
    <p v-else-if="failed && !details" class="player-muted">{{ $t("match.playerError") }}</p>

    <!-- Recent matches -->
    <section v-if="details" class="player-section">
      <h4>
        {{ details.matchesSource === "team" && player.team ? $t("match.recentTeamMatches", { team: player.team.name }) : $t("match.recentMatches") }}
      </h4>
      <p v-if="!details.matches.length" class="player-muted">{{ $t("match.noRecentMatches") }}</p>
      <ul v-else class="recent-list">
        <li v-for="past in details.matches" :key="past.id">
          <button type="button" class="recent-row" @click="pastMatchId = past.id">
            <span
              v-if="past.teamId && past.winnerId"
              class="recent-result"
              :class="past.winnerId === past.teamId ? 'is-win' : 'is-loss'"
              :title="past.winnerId === past.teamId ? $t('match.winLong') : $t('match.lossLong')"
            >
              {{ past.winnerId === past.teamId ? $t("match.win") : $t("match.loss") }}
            </span>
            <span v-else class="recent-result is-unknown" aria-hidden="true">·</span>
            <span class="recent-date">{{ formatDay(past.beginAt) }}</span>
            <span class="recent-teams">
              <span :class="{ won: past.winnerId === past.opponents[0]?.id }">{{ teamLabel(past.opponents[0]) }}</span>
              {{ past.scores[past.opponents[0]?.id] ?? "–" }} : {{ past.scores[past.opponents[1]?.id] ?? "–" }}
              <span :class="{ won: past.winnerId === past.opponents[1]?.id }">{{ teamLabel(past.opponents[1]) }}</span>
            </span>
            <span class="recent-event">{{ past.league }}</span>
          </button>
        </li>
      </ul>
    </section>

    <!-- Chat: a room per player. Nothing is stored for it until someone sends a message. -->
    <section v-if="!isApp" class="player-section">
      <div class="player-chat-header">
        <h4>{{ $t("match.playerChat", { name: player.name }) }}</h4>
        <button
          v-if="!mobile && !chatDetached"
          type="button"
          class="player-icon-button"
          :title="$t('chat.detach')"
          :aria-label="$t('chat.detach')"
          @click="detach(chatRoom)"
        >
          <v-icon size="18">mdi-open-in-new</v-icon>
        </button>
      </div>
      <div v-if="chatDetached" class="player-detached">
        <p>{{ $t("chat.detachedHere") }}</p>
        <button type="button" class="player-bring-back" @click="bringBack(chatRoom)">{{ $t("chat.bringBack") }}</button>
      </div>
      <div v-else class="player-chat">
        <ChatRoom :room="chatRoom" fit />
      </div>
    </section>

    <v-dialog
      :model-value="pastMatchId != null"
      :max-width="mobile ? undefined : 560"
      :fullscreen="mobile"
      :transition="mobile ? 'dialog-bottom-transition' : undefined"
      scrollable
      @update:model-value="(open) => !open && (pastMatchId = null)"
      @after-leave="settlePastMatch"
    >
      <ModalsPastMatch v-if="shownPastMatchId != null" :match-id="shownPastMatchId" :mobile="mobile" @close="pastMatchId = null" />
    </v-dialog>
  </v-card>
</template>

<script setup>
const props = defineProps({
  playerId: { type: Number, required: true },
  // The player's roster entry, shown while the rest loads (it has the age, which the profile lacks).
  initial: { type: Object, default: null },
  mobile: { type: Boolean, default: false },
});
const emit = defineEmits(["close"]);

const { teamLogoThumb } = useLogos();
const { locale } = useI18n();
const { isDetached, detach, bringBack } = useChatWindow();

const details = ref(null);
const loading = ref(true);
const failed = ref(false);
const pastMatchId = ref(null);
// Stays set while the result's dialog closes, so it shrinks away with its content (useLingering).
const { shown: shownPastMatchId, settle: settlePastMatch } = useLingering(pastMatchId);

onMounted(async () => {
  try {
    details.value = await $fetch(`/api/players/${props.playerId}`);
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
});

// Roster entry first, then the server's profile on top (keeping the roster's age and birthday).
const player = computed(() => {
  const fromRoster = props.initial || {};
  const fromServer = details.value?.player || {};
  return {
    name: fromServer.name || fromRoster.name || "",
    firstName: fromServer.firstName || fromRoster.first_name?.trim(),
    lastName: fromServer.lastName || fromRoster.last_name?.trim(),
    nationality: fromServer.nationality || fromRoster.nationality,
    age: fromServer.age ?? fromRoster.age,
    role: fromServer.role || fromRoster.role,
    active: fromServer.active ?? fromRoster.active,
    imageUrl: fromServer.imageUrl || fromRoster.image_url,
    team: fromServer.team || null,
    videogame: fromServer.videogame || null,
  };
});

const realName = computed(() => [player.value.firstName, player.value.lastName].filter(Boolean).join(" "));

const chatRoom = computed(() => `player:${props.playerId}`);
const chatDetached = computed(() => isDetached(chatRoom.value));

const teamLabel = (team) => team?.acronym || team?.name || "–";
const formatDay = (value) =>
  value ? new Date(value).toLocaleDateString(locale.value, { day: "2-digit", month: "2-digit", year: "2-digit" }) : "";
</script>

<style lang="scss" scoped>
.player-card {
  position: relative;
  padding: 20px 24px 24px;
  font-family: var(--brj-font);

  &.mobile {
    padding: 16px;
  }
}

.player-close {
  position: absolute;
  top: 8px;
  right: 8px;
}

.player-close,
.player-icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--brj-smoke);
  cursor: pointer;

  .v-icon {
    color: inherit;
  }

  &:hover,
  &:focus-visible {
    background: var(--brj-cold-gray);
  }
}

.player-header {
  display: flex;
  gap: 16px;
  align-items: center;
  padding-right: 36px;
}

.player-photo {
  flex-shrink: 0;
  width: 88px;
  height: 88px;
  border-radius: 50%;
  background: var(--brj-cold-gray);
  object-fit: cover;

  &.is-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--brj-fog);
  }
}

.player-identity {
  min-width: 0;
}

.player-name {
  display: flex;
  gap: 8px;
  align-items: center;
  margin: 0;
  font-size: 22px;
  font-weight: var(--brj-weight-black);
}

.player-flag {
  width: 22px;
  height: auto;
  border-radius: 2px;
}

.player-real-name {
  margin: 2px 0 0;
  color: var(--brj-smoke);
  font-size: var(--brj-text-small);
}

.player-facts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;

  li {
    display: inline-flex;
    gap: 4px;
    align-items: center;
    padding: 2px 10px;
    border: 1px solid var(--brj-cold-gray);
    border-radius: var(--brj-radius-pill);
    color: var(--brj-smoke);
    font-size: var(--brj-text-caption);
  }

  img {
    width: 16px;
    height: 16px;
    object-fit: contain;
  }

  .is-inactive {
    color: var(--brj-error);
  }
}

.player-loading {
  display: flex;
  justify-content: center;
  padding: 16px 0;
}

.player-muted {
  margin: 0;
  color: var(--brj-fog);
  font-size: var(--brj-text-caption);
}

.player-section {
  margin-top: 20px;

  h4 {
    margin: 0 0 8px;
    font-size: var(--brj-text-body);
  }
}

.recent-list {
  margin: 0;
  padding: 0;
  list-style: none;

  li:not(:last-child) {
    border-bottom: 1px solid var(--brj-cold-gray);
  }
}

.recent-row {
  display: grid;
  grid-template-columns: 24px auto auto minmax(0, 1fr);
  gap: 10px;
  align-items: center;
  width: 100%;
  padding: 8px 4px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-size: var(--brj-text-caption);
  text-align: left;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: var(--brj-cold-gray);
  }

  .mobile & {
    grid-template-columns: 24px auto minmax(0, 1fr);

    .recent-event {
      display: none;
    }
  }
}

.recent-result {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: var(--brj-radius-sm);
  color: var(--brj-white);
  font-weight: var(--brj-weight-bold);

  &.is-win {
    background: var(--brj-flag-green);
  }

  &.is-loss {
    background: var(--brj-error);
  }

  &.is-unknown {
    color: var(--brj-fog);
  }
}

.recent-date {
  color: var(--brj-fog);
}

.recent-teams {
  white-space: nowrap;

  .won {
    font-weight: var(--brj-weight-bold);
  }
}

.recent-event {
  overflow: hidden;
  color: var(--brj-smoke);
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.player-chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;

  h4 {
    margin: 0;
  }
}

.player-chat {
  --chat-fit-max: 320px;
  margin-top: 8px;
  border: 1px solid var(--brj-cold-gray);
  border-radius: var(--brj-radius-md);

  > .chat-room {
    border-radius: inherit;
  }

  .mobile & {
    --chat-fit-max: 50vh;
  }
}

.player-detached {
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: center;
  margin-top: 8px;
  padding: 20px 16px;
  border: 1px dashed var(--brj-cold-gray);
  border-radius: var(--brj-radius-md);
  color: var(--brj-smoke);
  font-size: var(--brj-text-small);
  text-align: center;

  p {
    margin: 0;
  }
}

.player-bring-back {
  border: 0;
  background: none;
  color: var(--brj-flag-blue);
  font: inherit;
  font-weight: var(--brj-weight-bold);
  cursor: pointer;
}

[data-theme="dark"] {
  .player-facts li,
  .player-chat,
  .player-detached {
    border-color: #2f2f2f;
  }

  .recent-list li:not(:last-child) {
    border-color: #2f2f2f;
  }

  .player-close:hover,
  .player-close:focus-visible,
  .player-icon-button:hover,
  .player-icon-button:focus-visible,
  .recent-row:hover,
  .recent-row:focus-visible {
    background: #2a2a2a;
  }
}
</style>
