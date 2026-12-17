<template>
  <div class="chat-room" :class="{ 'is-fit': fit }">
    <!-- MESSAGES -->
    <div ref="scroller" class="chat-messages" role="log" aria-live="polite" @scroll="onScroll">
      <div v-if="loading" class="chat-placeholder">
        <v-progress-circular size="20" width="2" indeterminate />
      </div>
      <template v-else>
        <button v-if="hasMore" type="button" class="chat-older" @click="showOlder">
          {{ $t("chat.loadOlder") }}
        </button>
        <p v-if="!messages.length" class="chat-placeholder">{{ emptyText }}</p>

        <template v-for="item in rows" :key="item.key">
          <div v-if="item.type === 'phase'" class="chat-phase" :class="`phase-${item.phase}`">
            <span>{{ $t(`chat.phase.${item.phase}`) }}</span>
          </div>
          <div
            v-else
            class="chat-message"
            :data-message-id="item.message.id"
            :class="{
              'is-own': item.message.user.id === user?.id,
              'is-followup': item.followup,
              'is-flashing': flashingId === item.message.id,
            }"
          >
            <button
              v-if="item.message.user.id !== user?.id"
              type="button"
              class="chat-reply-button"
              :title="$t('chat.reply')"
              :aria-label="$t('chat.replyTo', { name: item.message.user.nickname })"
              @click="startReply(item.message)"
            >
              <v-icon size="16">mdi-reply</v-icon>
            </button>
            <div v-if="!item.followup" class="chat-meta">
              <span class="chat-nick" :style="{ '--hue': nickHue(item.message.user.id) }">
                {{ item.message.user.nickname }}
              </span>
              <img
                v-if="item.message.user.country"
                class="chat-flag"
                :src="flagUrl(item.message.user.country)"
                :alt="countryName(item.message.user.country)"
                :title="countryName(item.message.user.country)"
                width="16"
                height="12"
                loading="lazy"
              />
              <!-- Who they had picked to win when they wrote (checked by the server). -->
              <span
                v-if="sideOf(item.message.pick)"
                class="chat-pick"
                :class="`is-${outcomeOf(match, item.message.pick)}`"
                :title="$t('predictions.chatPick', { team: sideOf(item.message.pick).name })"
                :aria-label="$t('predictions.chatPick', { team: sideOf(item.message.pick).name })"
                role="img"
              >
                <img v-if="sideOf(item.message.pick).image" :src="sideOf(item.message.pick).image" alt="" />
                {{ sideOf(item.message.pick).short }}
                <v-icon v-if="outcomeOf(match, item.message.pick) === 'hit'" size="11">mdi-check-bold</v-icon>
              </span>
              <time :datetime="new Date(item.message.createdAt).toISOString()">
                {{ formatTime(item.message.createdAt) }}
              </time>
            </div>
            <button
              v-if="item.message.replyTo"
              type="button"
              class="chat-quote"
              :title="$t('chat.jumpToReply')"
              @click="jumpTo(item.message.replyTo.id)"
            >
              <v-icon size="12">mdi-reply</v-icon>
              <strong>{{ item.message.replyTo.user.nickname }}</strong>
              <span>{{ item.message.replyTo.body }}</span>
            </button>
            <p class="chat-body">
              <template v-for="(piece, i) in tokenizeMessage(item.message.body, item.message.mentions)" :key="i">
                <ChatMatchMention v-if="piece.type === 'mention'" :mention="piece.mention" />
                <template v-else>{{ piece.text }}</template>
              </template>
            </p>
          </div>
        </template>
      </template>
    </div>

    <button v-if="unseen" type="button" class="chat-unseen" @click="scrollToBottom(true)">
      {{ $t("chat.newMessages", unseen) }} <v-icon size="14">mdi-arrow-down</v-icon>
    </button>

    <!-- COMPOSER -->
    <div class="chat-footer">
      <form v-if="!user" class="chat-nickname" @submit.prevent="saveNickname">
        <label :for="`nick-${uid}`">{{ $t("chat.pickNickname") }}</label>
        <input
          :id="`nick-${uid}`"
          v-model="nickname"
          class="chat-input"
          maxlength="20"
          autocomplete="nickname"
          :placeholder="$t('chat.nicknamePlaceholder')"
        />
        <p class="chat-flag-note">
          <v-icon size="13">mdi-map-marker-outline</v-icon>
          {{ $t("chat.flagNote") }}
        </p>
        <div class="chat-row">
          <button type="submit" class="chat-send" :disabled="busy || nickname.trim().length < 2">
            {{ $t("chat.join") }}
          </button>
        </div>
        <p v-if="error" class="chat-error">{{ error }}</p>
      </form>

      <form v-else class="chat-compose" @submit.prevent="submit">
        <!-- @ autocomplete -->
        <div v-if="mentionQuery !== null" class="chat-suggestions">
        <p class="suggestions-hint">
          <v-icon size="14">mdi-magnify</v-icon>
          {{ mentionQuery.text ? $t("chat.mentionResults", { query: mentionQuery.text }) : $t("chat.mentionHint") }}
        </p>
        <p v-if="!suggestions.length" class="suggestions-empty">{{ $t("chat.mentionNone") }}</p>
        <ul v-else :id="`mentions-${uid}`" ref="suggestionList" role="listbox">
          <li
            v-for="(s, i) in suggestions"
            :id="`mention-${uid}-${i}`"
            :key="s.slug"
            role="option"
            :aria-selected="i === highlighted"
            :class="{ active: i === highlighted }"
            @mousedown.prevent="pickSuggestion(s)"
            @mousemove="highlighted = i"
          >
            <Icon :icon="gameIcon(s.match.videogame?.name)" class="suggestion-game" />
            <span class="suggestion-main">
              <span class="suggestion-teams">{{ teamLabel(s.match.opponents[0]) }} × {{ teamLabel(s.match.opponents[1]) }}</span>
              <span class="suggestion-meta">
                <span v-if="s.match.status === 'running'" class="suggestion-live">{{ $t("chat.live") }}</span>
                <span v-else-if="s.match.status === 'finished'">{{ $t("chat.finished") }}</span>
                <span v-else>{{ formatDate(s.match.begin_at || s.match.scheduled_at) }}</span>
                <code>@{{ s.slug }}</code>
                <span class="suggestion-league">{{ s.match.league?.name }}</span>
              </span>
            </span>
          </li>
        </ul>
        </div>

        <div v-if="replyingTo" class="chat-replying">
          <v-icon size="14">mdi-reply</v-icon>
          <span>
            {{ $t("chat.replyingTo") }} <strong>{{ replyingTo.user.nickname }}</strong>: {{ replyingTo.body }}
          </span>
          <button type="button" :aria-label="$t('chat.cancelReply')" :title="$t('chat.cancelReply')" @click="cancelReply">
            <v-icon size="16">mdi-close</v-icon>
          </button>
        </div>

        <div class="chat-row">
          <textarea
            ref="input"
            v-model="draft"
            class="chat-input"
            rows="1"
            :maxlength="MAX_LENGTH"
            :placeholder="placeholder"
            :aria-label="placeholder"
            role="combobox"
            :aria-expanded="suggestions.length > 0"
            :aria-controls="`mentions-${uid}`"
            :aria-activedescendant="suggestions.length ? `mention-${uid}-${highlighted}` : undefined"
            @keydown="onKeydown"
            @input="onInput"
            @click="updateMentionQuery"
            @blur="mentionQuery = null"
          />
          <button type="submit" class="chat-send" :disabled="busy || !draft.trim()" :aria-label="$t('chat.send')">
            <v-icon size="18">mdi-send</v-icon>
          </button>
        </div>
        <div class="chat-status">
          <span>
            {{ $t("chat.chattingAs") }} <strong>{{ user.nickname }}</strong>
            <img v-if="user.country" class="chat-flag" :src="flagUrl(user.country)" alt="" width="14" height="10" />
          </span>
          <span v-if="error" class="chat-error">{{ error }}</span>
          <span v-else-if="!connected" class="chat-error">{{ $t("chat.reconnecting") }}</span>
          <span v-else-if="draft.length > MAX_LENGTH - 50">{{ MAX_LENGTH - draft.length }}</span>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup>
import { gameIcon } from "~/utils/gameIcon";
import { flagUrl } from "#shared/utils/countries";
import { outcomeOf } from "#shared/utils/predictions";
import {
  buildMentionIndex,
  collectMentions,
  searchMentions,
  teamLabel,
  tokenizeMessage,
} from "~/utils/chatMentions";
import { useGamesStore } from "~/stores/games";

const MAX_LENGTH = 500;
const STICK_TO_BOTTOM_PX = 80;
const GROUP_WINDOW_MS = 5 * 60 * 1000;

const props = defineProps({
  // "global", "match:<id>", "player:<id>", "ufc:<id>" or "surf:<key>"
  room: { type: String, required: true },
  // The PandaScore match, for match rooms. Its status is saved with each message.
  match: { type: Object, default: null },
  // Grow with the messages up to --chat-fit-max instead of filling the parent's height.
  fit: { type: Boolean, default: false },
});

const uid = useId();
const { t, locale } = useI18n();
const { formatDate } = useFormatDate();
const { user, connected, createSession } = useChat();
const { messages, hasMore, loading, loadOlder, send } = useChatRoom(() => props.room);
const gamesStore = useGamesStore();

const scroller = ref(null);
const input = ref(null);
const draft = ref("");
const nickname = ref("");
const busy = ref(false);
const error = ref("");
const unseen = ref(0);
let stuckToBottom = true;

const isPlayerRoom = computed(() => props.room.startsWith("player:"));
// The event rooms' own words: ufc.chatEmpty, surf.chatEmpty…
const eventSport = computed(() => ["ufc", "surf"].find((sport) => props.room.startsWith(`${sport}:`)));
const emptyText = computed(() =>
  isPlayerRoom.value ? t("chat.emptyPlayer") : eventSport.value ? t(`${eventSport.value}.chatEmpty`) : props.match ? t("chat.emptyMatch") : t("chat.emptyGlobal")
);
const placeholder = computed(() =>
  isPlayerRoom.value ? t("chat.placeholderPlayer") : eventSport.value ? t(`${eventSport.value}.chatPlaceholder`) : props.match ? t("chat.placeholderMatch") : t("chat.placeholderGlobal")
);

// ---- Message list -------------------------------------------------------

// Adds phase dividers (before the match / live / after the match) and groups
// consecutive messages from the same person.
const rows = computed(() => {
  const result = [];
  let previous = null;
  let phase = null;
  for (const message of messages.value) {
    if (message.matchPhase && message.matchPhase !== phase) {
      phase = message.matchPhase;
      result.push({ type: "phase", phase, key: `phase-${message.id}` });
      previous = null;
    }
    const followup =
      !message.replyTo &&
      previous &&
      previous.user.id === message.user.id &&
      previous.pick === message.pick && // the pick is beside the nickname, so a new one needs a new heading
      message.createdAt - previous.createdAt < GROUP_WINDOW_MS;
    result.push({ type: "message", message, followup, key: message.id });
    previous = message;
  }
  return result;
});

// The sides of the match, for the picks beside nicknames.
const { opponentImage } = useLogos();
const { readKey: readPredictionKey } = usePredictions();
const sideOf = (id) => {
  const entry = id && props.match?.opponents?.find((o) => o.opponent?.id === id);
  return entry ? { name: entry.opponent.name, short: teamLabel(entry), image: opponentImage(entry) } : null;
};

function nickHue(id) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return Math.abs(hash) % 360;
}

function formatTime(timestamp) {
  const date = new Date(timestamp);
  const time = date.toLocaleTimeString(locale.value, { hour: "2-digit", minute: "2-digit", hour12: false });
  return date.toDateString() === new Date().toDateString() ? time : `${formatDate(timestamp)}`;
}

function isNearBottom() {
  const el = scroller.value;
  return !el || el.scrollHeight - el.scrollTop - el.clientHeight < STICK_TO_BOTTOM_PX;
}

function onScroll() {
  stuckToBottom = isNearBottom();
  if (stuckToBottom) unseen.value = 0;
}

function scrollToBottom(smooth = false) {
  const el = scroller.value;
  if (!el) return;
  el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  unseen.value = 0;
  stuckToBottom = true;
}

// Only a new last message counts as new: loading older history prepends and is ignored.
watch(
  () => messages.value.at(-1)?.id,
  async (lastId, previousId) => {
    if (lastId === undefined) return;
    const wasAtBottom = stuckToBottom;
    await nextTick();
    if (previousId === undefined || wasAtBottom) scrollToBottom();
    else if (messages.value.at(-1).user.id !== user.value?.id) unseen.value++;
  }
);

watch(
  () => props.room,
  () => {
    unseen.value = 0;
    stuckToBottom = true;
  }
);

async function showOlder() {
  const el = scroller.value;
  const fromBottom = el.scrollHeight - el.scrollTop;
  await loadOlder();
  await nextTick();
  // Keep the view where it was instead of jumping to the oldest message.
  el.scrollTop = el.scrollHeight - fromBottom;
}

// ---- Nickname and flag ----------------------------------------------------

const regionNames = computed(() => new Intl.DisplayNames([locale.value], { type: "region" }));
const countryName = (code) => regionNames.value.of(code) || code;

// The nickname is permanent once picked.
async function saveNickname() {
  busy.value = true;
  error.value = "";
  const reply = await createSession(nickname.value);
  busy.value = false;
  if (!reply.ok) {
    error.value = errorText(reply.error);
    return;
  }
  await nextTick();
  input.value?.focus();
}

// ---- Replies --------------------------------------------------------------

const replyingTo = ref(null);
const flashingId = ref(null);
let flashTimer = null;

function startReply(message) {
  if (message.user.id === user.value?.id) return;
  replyingTo.value = message;
  nextTick(() => input.value?.focus());
}

function cancelReply() {
  replyingTo.value = null;
  input.value?.focus();
}

// Scrolls to the message a reply quotes and flashes it, when it is loaded.
function jumpTo(id) {
  const el = scroller.value?.querySelector(`[data-message-id="${id}"]`);
  if (!el) return;
  el.scrollIntoView({ block: "center", behavior: "smooth" });
  flashingId.value = id;
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => (flashingId.value = null), 1600);
}

watch(
  () => props.room,
  () => (replyingTo.value = null)
);

onBeforeUnmount(() => clearTimeout(flashTimer));

// ---- @ mentions -----------------------------------------------------------

const mentionIndex = computed(() =>
  buildMentionIndex([...gamesStore.runningMatches, ...gamesStore.upcomingMatches, ...gamesStore.pastMatches])
);

// The "@nav" being typed right before the caret, or null.
const mentionQuery = ref(null);
const highlighted = ref(0);

const suggestions = computed(() =>
  mentionQuery.value === null ? [] : searchMentions(mentionIndex.value, mentionQuery.value.text)
);

const suggestionList = ref(null);

watch(suggestions, () => (highlighted.value = 0));

// Keep the highlighted match visible when moving with the arrow keys.
watch(highlighted, (index) =>
  nextTick(() => suggestionList.value?.children[index]?.scrollIntoView({ block: "nearest" }))
);

function updateMentionQuery() {
  const el = input.value;
  if (!el) return;
  const beforeCaret = draft.value.slice(0, el.selectionStart);
  const found = beforeCaret.match(/(^|\s)@([\w-]{0,30})$/);
  mentionQuery.value = found ? { text: found[2], start: el.selectionStart - found[2].length - 1 } : null;
}

function pickSuggestion(suggestion) {
  const el = input.value;
  const { start } = mentionQuery.value;
  const end = el.selectionStart;
  const insert = `@${suggestion.slug} `;
  draft.value = draft.value.slice(0, start) + insert + draft.value.slice(end);
  mentionQuery.value = null;
  nextTick(() => {
    el.focus();
    el.setSelectionRange(start + insert.length, start + insert.length);
    autoGrow();
  });
}

// ---- Composer -------------------------------------------------------------

const INPUT_MAX_HEIGHT = 120;

// Grows the textarea with its text. The scrollbar only appears past INPUT_MAX_HEIGHT.
function autoGrow() {
  const el = input.value;
  if (!el) return;
  // Empty: stay one line, even when the placeholder is longer than the box.
  if (!el.value) {
    el.style.height = "";
    el.style.overflowY = "hidden";
    return;
  }
  el.style.height = "auto";
  // scrollHeight leaves out the border, which the border-box height includes.
  const border = el.offsetHeight - el.clientHeight;
  const needed = el.scrollHeight + border;
  el.style.height = `${Math.min(needed, INPUT_MAX_HEIGHT)}px`;
  el.style.overflowY = needed > INPUT_MAX_HEIGHT ? "auto" : "hidden";
}

// Size the box as soon as it appears (after joining, or when the room loads).
watch(input, (el) => el && nextTick(autoGrow));

function onInput() {
  error.value = "";
  autoGrow();
  updateMentionQuery();
}

function onKeydown(event) {
  if (suggestions.value.length) {
    const count = suggestions.value.length;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      highlighted.value = (highlighted.value + (event.key === "ArrowDown" ? 1 : count - 1)) % count;
      return;
    }
    if (event.key === "Enter" || event.key === "Tab") {
      event.preventDefault();
      pickSuggestion(suggestions.value[highlighted.value]);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      mentionQuery.value = null;
      return;
    }
  }
  if (event.key === "Escape" && replyingTo.value) {
    event.preventDefault();
    replyingTo.value = null;
    return;
  }
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    submit();
  }
  if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) nextTick(updateMentionQuery);
}

async function submit() {
  const body = draft.value.trim();
  if (!body || busy.value) return;
  busy.value = true;
  const reply = await send(body, {
    mentions: collectMentions(body, mentionIndex.value),
    matchPhase: props.match?.status,
    replyTo: replyingTo.value?.id ?? null,
    predictionKey: props.room.startsWith("match:") ? readPredictionKey() : undefined,
  });
  busy.value = false;
  if (!reply.ok) {
    error.value = errorText(reply.error);
    return;
  }
  draft.value = "";
  replyingTo.value = null;
  mentionQuery.value = null;
  nextTick(() => {
    autoGrow();
    scrollToBottom();
  });
}

function errorText(code) {
  const known = ["invalid_nickname", "nickname_taken", "rate_limited", "invalid_message", "no_session", "timeout"];
  return t(`chat.errors.${known.includes(code) ? code : "generic"}`);
}
</script>

<style lang="scss" scoped>
.chat-room {
  container-type: inline-size;
  --chat-border: var(--brj-cold-gray);
  --chat-muted: var(--brj-smoke);
  --chat-surface: var(--brj-white);
  --chat-soft: var(--brj-fake-white);
  --chat-accent: var(--brj-flag-blue);
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: var(--chat-surface);
  font-family: var(--brj-font);
  color: var(--brj-fake-black);
}

.chat-room.is-fit {
  height: auto;
  max-height: var(--chat-fit-max, 420px);

  .chat-messages {
    flex: 1 1 auto;
  }
}

/* Touch screens scroll the messages by swiping: no scrollbar taking the chat's width. */
@media (pointer: coarse) {
  .chat-messages {
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }
}

[data-theme="dark"] .chat-room {
  --chat-border: #2f2f2f;
  --chat-muted: #9ca3af;
  --chat-surface: #151515;
  --chat-soft: #222222;
  --chat-accent: #90caf9;
  color: #e5e7eb;
}

.chat-messages {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 8px 12px;
}

.chat-placeholder {
  display: flex;
  justify-content: center;
  padding: 24px 8px;
  color: var(--chat-muted);
  font-size: var(--brj-text-small);
  text-align: center;
}

.chat-older {
  display: block;
  margin: 4px auto 8px;
  border: 0;
  background: none;
  color: var(--chat-accent);
  font-size: var(--brj-text-small);
  font-weight: var(--brj-weight-bold);
  cursor: pointer;
}

.chat-phase {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 12px 0 6px;
  color: var(--chat-muted);
  font-size: var(--brj-text-caption);
  font-weight: var(--brj-weight-bold);
  letter-spacing: 0.06em;
  text-transform: uppercase;

  &::before,
  &::after {
    content: "";
    flex: 1;
    height: 1px;
    background: var(--chat-border);
  }

  &.phase-running {
    color: var(--brj-error);
  }
}

.chat-message {
  position: relative;
  padding: 4px 6px;
  margin: 0 -6px;
  border-radius: var(--brj-radius-md);
  transition: background-color 0.3s;

  &.is-flashing {
    background: rgba(255, 223, 0, 0.35);
  }

  &:hover,
  &:focus-within {
    .chat-reply-button {
      opacity: 1;
    }
  }

  &.is-followup {
    padding-top: 0;
  }

  &.is-own {
    background: var(--chat-soft);
  }
}

.chat-reply-button {
  position: absolute;
  top: 2px;
  right: 4px;
  display: inline-flex;
  padding: 3px;
  border: 1px solid var(--chat-border);
  border-radius: var(--brj-radius-md);
  background: var(--chat-surface);
  color: var(--chat-muted);
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.1s;

  &:hover {
    color: var(--chat-accent);
  }

  &:focus-visible {
    opacity: 1;
    outline: 2px solid var(--chat-accent);
  }
}

/* Touch screens have no hover: keep the reply button visible but quiet. */
@media (hover: none) {
  .chat-reply-button {
    opacity: 0.6;
    border-color: transparent;
    background: none;
  }
}

.chat-quote {
  display: flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  margin: 2px 0;
  padding: 1px 8px;
  border: 0;
  border-left: 2px solid var(--chat-accent);
  border-radius: 0 var(--brj-radius-sm) var(--brj-radius-sm) 0;
  background: var(--chat-soft);
  color: var(--chat-muted);
  font: inherit;
  font-size: var(--brj-text-caption);
  text-align: left;
  cursor: pointer;

  strong {
    flex-shrink: 0;
    color: inherit;
  }

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.is-own .chat-quote {
  background: var(--chat-surface);
}

.chat-replying {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;
  padding: 4px 4px 4px 8px;
  border-left: 2px solid var(--chat-accent);
  border-radius: 0 var(--brj-radius-md) var(--brj-radius-md) 0;
  background: var(--chat-soft);
  color: var(--chat-muted);
  font-size: var(--brj-text-caption);

  span {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  strong {
    color: inherit;
  }

  button {
    display: inline-flex;
    padding: 2px;
    border: 0;
    background: none;
    color: inherit;
    cursor: pointer;
  }
}

.chat-meta {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-top: 4px;

  time {
    color: var(--chat-muted);
    font-size: var(--brj-text-caption);
    font-variant-numeric: tabular-nums;
  }
}

.chat-nick {
  color: hsl(var(--hue) 60% 36%);
  font-size: var(--brj-text-small);
  font-weight: var(--brj-weight-bold);
}

[data-theme="dark"] .chat-nick {
  color: hsl(var(--hue) 70% 72%);
}

.chat-flag {
  align-self: center;
  margin-left: 2px;
  border-radius: var(--brj-radius-sm);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.08);
  object-fit: cover;
  vertical-align: -1px;
}

.chat-pick {
  display: inline-flex;
  flex-shrink: 0;
  gap: 4px;
  align-items: center;
  align-self: center;
  padding: 0 7px 0 5px;
  border: 1px solid var(--brj-flag-yellow);
  border-radius: var(--brj-radius-pill);
  background: color-mix(in srgb, var(--brj-flag-yellow) 22%, transparent);
  font-size: 11px;
  font-weight: var(--brj-weight-bold);
  line-height: 18px;

  img {
    width: 14px;
    height: 14px;
    object-fit: contain;
  }

  &.is-hit {
    border-color: var(--brj-flag-green);
    background: color-mix(in srgb, var(--brj-flag-green) 18%, transparent);
  }

  &.is-miss {
    border-color: var(--chat-border);
    background: none;
    opacity: 0.7;
  }
}

/* Many logos are black. */
[data-theme="dark"] .chat-pick img {
  padding: 1px;
  border-radius: 3px;
  background: var(--brj-white);
}

.chat-body {
  margin: 0;
  font-size: var(--brj-text-small);
  line-height: 1.5;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.chat-unseen {
  position: absolute;
  left: 50%;
  bottom: 96px;
  transform: translateX(-50%);
  padding: 4px 12px;
  border: 0;
  border-radius: var(--brj-radius-pill);
  background: var(--chat-accent);
  color: var(--chat-surface);
  font-size: var(--brj-text-caption);
  font-weight: var(--brj-weight-bold);
  box-shadow: var(--brj-shadow-md);
  cursor: pointer;
}

.chat-footer {
  border-top: 1px solid var(--chat-border);
  padding: 8px 12px 10px;
}

.chat-compose {
  position: relative;
}

.chat-row {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}

.chat-input {
  flex: 1;
  min-width: 0;
  padding: 8px 12px;
  border: 1px solid var(--chat-border);
  border-radius: var(--brj-radius-pill);
  background: var(--chat-soft);
  color: inherit;
  font: inherit;
  font-size: var(--brj-text-small);
  line-height: 1.4;
  resize: none;
  overflow-y: hidden;
  outline: none;

  &:focus {
    border-color: var(--chat-accent);
  }

  &::placeholder {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.chat-send {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 38px;
  height: 38px;
  padding: 0 14px;
  border: 0;
  border-radius: var(--brj-radius-pill);
  background: var(--chat-accent);
  color: var(--chat-surface);
  font: inherit;
  font-size: var(--brj-text-button);
  font-weight: var(--brj-weight-bold);
  cursor: pointer;

  &:disabled {
    opacity: 0.4;
    cursor: default;
  }
}

.chat-nickname {
  display: flex;
  flex-direction: column;
  gap: 8px;

  label {
    font-size: var(--brj-text-small);
    font-weight: var(--brj-weight-bold);
  }
}

.chat-flag-note {
  display: flex;
  align-items: center;
  gap: 4px;
  margin: 0;
  color: var(--chat-muted);
  font-size: var(--brj-text-caption);
}

.chat-nickname .chat-row {
  justify-content: flex-end;
  align-items: center;
  gap: 12px;
}

.chat-status {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-top: 4px;
  color: var(--chat-muted);
  font-size: var(--brj-text-caption);
}

.chat-error {
  color: var(--brj-error);
  font-size: var(--brj-text-caption);
}

.chat-suggestions {
  position: absolute;
  overflow: hidden;
  left: 0;
  right: 0;
  bottom: calc(100% + 6px);
  z-index: 2;
  margin: 0;
  padding: 4px;
  list-style: none;
  border: 1px solid var(--chat-border);
  border-radius: var(--brj-radius-md);
  background: var(--chat-surface);
  box-shadow: var(--brj-shadow);

  ul {
    max-height: 232px;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
  }

  li {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 8px;
    border-radius: var(--brj-radius-md);
    cursor: pointer;

    &.active {
      background: var(--chat-soft);
    }
  }
}

.suggestions-hint {
  display: flex;
  align-items: center;
  gap: 4px;
  margin: 0;
  padding: 4px 8px 6px;
  border-bottom: 1px solid var(--chat-border);
  margin-bottom: 4px;
  color: var(--chat-muted);
  font-size: var(--brj-text-caption);
}

.suggestions-empty {
  margin: 0;
  padding: 8px;
  color: var(--chat-muted);
  font-size: var(--brj-text-small);
}

.suggestion-game {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.suggestion-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.suggestion-teams,
.suggestion-meta {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.suggestion-teams {
  font-size: var(--brj-text-small);
  font-weight: var(--brj-weight-bold);
}

.suggestion-meta {
  color: var(--chat-muted);
  font-size: var(--brj-text-caption);

  > * + *::before {
    content: "·";
    margin: 0 4px;
    color: var(--chat-muted);
  }

  code {
    font-size: var(--brj-text-caption);
    color: var(--chat-accent);
  }
}

.suggestion-live {
  color: var(--brj-error);
  font-weight: var(--brj-weight-bold);
  text-transform: uppercase;
}
</style>
