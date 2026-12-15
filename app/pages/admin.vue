<template>
  <!-- Admin panel: every live and upcoming match, and the X posts shown in its modal
       ("The buzz on X", components/modals/MatchPosts.vue). The password is NUXT_ADMIN_TOKEN. -->
  <div class="admin">
    <div class="admin-container">
      <header class="admin-header">
        <h1>{{ $t("admin.title") }}</h1>
        <div class="admin-header-actions">
          <!-- No site header here (layout: false): the language switch of its own, remembered like the header's. -->
          <NuxtLink :to="nextLocalePath" class="admin-button is-ghost" :aria-label="$t('admin.language')" @click="rememberLocale">{{ nextLocaleLabel }}</NuxtLink>
          <button v-if="token" type="button" class="admin-button is-ghost" @click="signOut">{{ $t("admin.signOut") }}</button>
        </div>
      </header>

      <!-- Sign in -->
      <form v-if="!token" class="admin-login" @submit.prevent="signIn">
        <label for="admin-password">{{ $t("admin.password") }}</label>
        <div class="admin-row">
          <input id="admin-password" v-model="password" type="password" autocomplete="current-password" required />
          <button type="submit" class="admin-button" :disabled="signingIn">{{ $t("admin.signIn") }}</button>
        </div>
        <p v-if="loginError" class="admin-error" role="alert">{{ loginError }}</p>
      </form>

      <!-- Matches -->
      <template v-else>
        <!-- The phone app's notifications: the registered phones, each with a test (api/admin/push-devices, push-test). -->
        <section class="push-test" aria-labelledby="push-test-title">
          <div class="push-head">
            <h2 id="push-test-title">{{ $t("admin.pushTitle") }}</h2>
            <button type="button" class="admin-button is-ghost" :disabled="phones.loading" @click="loadPhones">{{ $t("admin.pushRefresh") }}</button>
          </div>
          <p>{{ $t("admin.pushHelp") }}</p>
          <p v-if="phones.error" class="admin-error" role="alert">{{ $t("admin.pushError") }}</p>
          <p v-else-if="phones.loaded && !phones.configured" class="admin-error">{{ $t("admin.pushNotConfigured") }}</p>
          <p v-if="phones.loaded && !phones.list.length" class="push-none">{{ $t("admin.pushNone") }}</p>
          <ul v-else class="phones">
            <li v-for="phone in phones.list" :key="phone.id" class="phone">
              <div class="phone-text">
                <strong>{{ phone.platform === "ios" ? "iPhone" : "Android" }} · {{ phone.locale }} · {{ phone.start }}…</strong>
                <span>{{ $t("admin.pushSeen", { created: when(phone.createdAt), seen: when(phone.seenAt) }) }}</span>
                <span>
                  {{ $t("admin.pushSaved", { matches: phone.matches, follows: phone.follows }) }} ·
                  {{ [phone.soon && $t("admin.pushSoon"), phone.live && $t("admin.pushLive"), phone.result && $t("admin.pushResultSwitch")].filter(Boolean).join(", ") || $t("admin.pushNothingOn") }}
                </span>
                <span v-if="tests[phone.id]" class="phone-result" :class="{ 'admin-error': tests[phone.id] !== 'sent' }" role="status">{{ outcomeText(tests[phone.id]) }}</span>
              </div>
              <button type="button" class="admin-button" :disabled="tests[phone.id] === 'sending'" @click="testPhone(phone)">
                {{ tests[phone.id] === "sending" ? $t("admin.pushSending") : $t("admin.pushTest") }}
              </button>
            </li>
          </ul>
          <p v-if="phones.total > phones.list.length" class="push-none">{{ $t("admin.pushMore", { n: phones.total - phones.list.length }) }}</p>
        </section>

        <p class="admin-intro">{{ $t("admin.intro", { section: $t("match.peopleSaying") }) }}</p>
        <input v-model="search" type="search" class="admin-search" :placeholder="$t('admin.search')" :aria-label="$t('admin.search')" />

        <div v-if="!gamesStore.loaded.running || !gamesStore.loaded.upcoming" class="admin-loading">
          <v-progress-circular indeterminate color="primary" />
        </div>
        <p v-else-if="!filteredMatches.length" class="admin-empty">{{ $t("admin.noMatches") }}</p>

        <ul v-else class="admin-matches">
          <li v-for="match in filteredMatches" :key="match.id" class="admin-match">
            <div class="match-summary">
              <span v-if="match.status === 'running'" class="live-badge">{{ $t("admin.live") }}</span>
              <span class="match-teams">{{ teamsLabel(match) }}</span>
              <span class="match-meta">
                {{ match.videogame?.name }} · {{ [match.league?.name, match.serie?.name].filter(Boolean).join(" ") }}
                · {{ formatDate(match.begin_at || match.scheduled_at) }}
              </span>
              <NuxtLinkLocale :to="{ path: '/', query: { match: match.id } }" target="_blank" class="match-open">{{ $t("admin.openMatch") }}</NuxtLinkLocale>
              <span class="post-count">{{ $t("admin.posts", (posts[match.id] || []).length) }}</span>
            </div>

            <ul v-if="posts[match.id]?.length" class="post-list">
              <li v-for="post in posts[match.id]" :key="post.id">
                <span class="post-line">
                  <span v-if="post.addedBy === 'visitor'" class="visitor-badge">{{ $t("admin.byVisitor") }}</span>
                  <span class="post-details">
                    <a :href="post.url" target="_blank" rel="noopener">{{ post.author ? `@${post.author.handle}: ` : "" }}{{ post.text || post.url }}</a>
                    <!-- Who added it, to trace bad actors. Hover for the full User-Agent. -->
                    <span v-if="post.sender" class="post-sender" :title="post.sender.userAgent || ''">
                      {{ senderLabel(post.sender) }}
                    </span>
                  </span>
                </span>
                <button type="button" class="admin-button is-ghost is-small" @click="removePost(match.id, post)">{{ $t("admin.remove") }}</button>
              </li>
            </ul>

            <form class="admin-row" @submit.prevent="addPost(match.id)">
              <input
                v-model="drafts[match.id]"
                type="url"
                inputmode="url"
                placeholder="https://x.com/user/status/123…"
                :aria-label="$t('admin.postUrl')"
                required
              />
              <button type="submit" class="admin-button" :disabled="busy[match.id]">{{ $t("admin.add") }}</button>
            </form>
            <p v-if="errors[match.id]" class="admin-error" role="alert">{{ errors[match.id] }}</p>

            <!-- Streams that aren't official: shown with the others in the modal, for this match or its whole league. -->
            <details class="admin-links">
              <summary>{{ $t("admin.streams") }} ({{ streamsOf(match).length }})</summary>
              <ul v-if="streamsOf(match).length" class="post-list">
                <li v-for="stream in streamsOf(match)" :key="stream.id">
                  <span class="post-line">
                    <span v-if="stream.scope === 'league'" class="visitor-badge">{{ $t("admin.leagueLink") }}</span>
                    <span class="visitor-badge">{{ stream.language.toUpperCase() }}</span>
                    <a :href="stream.url" target="_blank" rel="noopener">{{ stream.url }}</a>
                  </span>
                  <button type="button" class="admin-button is-ghost is-small" @click="removeStream(match, stream)">{{ $t("admin.remove") }}</button>
                </li>
              </ul>
              <form class="admin-row link-form" @submit.prevent="addStream(match)">
                <input v-model="streamDrafts[match.id].url" type="url" placeholder="https://www.twitch.tv/…" :aria-label="$t('admin.streamUrl')" required />
                <select v-model="streamDrafts[match.id].language" :aria-label="$t('admin.streamLanguage')">
                  <option value="pt">PT</option>
                  <option value="en">EN</option>
                  <option value="es">ES</option>
                </select>
                <select v-model="streamDrafts[match.id].scope" :aria-label="$t('admin.streams')">
                  <option value="match">{{ $t("admin.thisMatch") }}</option>
                  <option v-if="match.league?.id" value="league">{{ $t("admin.wholeLeague") }}</option>
                </select>
                <button type="submit" class="admin-button">{{ $t("admin.addStream") }}</button>
              </form>
              <p v-if="streamErrors[match.id]" class="admin-error" role="alert">{{ streamErrors[match.id] }}</p>
            </details>

            <!-- Links shown under "Relevant links" in the modal, for this match or its whole league. -->
            <details class="admin-links">
              <summary>{{ $t("admin.links") }} ({{ linksOf(match).length }})</summary>
              <ul v-if="linksOf(match).length" class="post-list">
                <li v-for="link in linksOf(match)" :key="link.id">
                  <span class="post-line">
                    <span v-if="link.scope === 'league'" class="visitor-badge">{{ $t("admin.leagueLink") }}</span>
                    <a :href="link.url" target="_blank" rel="noopener">{{ link.label }}</a>
                  </span>
                  <button type="button" class="admin-button is-ghost is-small" @click="removeLink(match, link)">{{ $t("admin.remove") }}</button>
                </li>
              </ul>
              <form class="admin-row link-form" @submit.prevent="addLink(match)">
                <input v-model="linkDrafts[match.id].label" type="text" maxlength="80" :placeholder="$t('admin.linkLabel')" :aria-label="$t('admin.linkLabel')" required />
                <input v-model="linkDrafts[match.id].url" type="url" :placeholder="$t('admin.linkUrl')" :aria-label="$t('admin.linkUrl')" required />
                <select v-model="linkDrafts[match.id].scope" :aria-label="$t('admin.links')">
                  <option value="match">{{ $t("admin.thisMatch") }}</option>
                  <option v-if="match.league?.id" value="league">{{ $t("admin.wholeLeague") }}</option>
                </select>
                <button type="submit" class="admin-button">{{ $t("admin.addLink") }}</button>
              </form>
              <p v-if="linkErrors[match.id]" class="admin-error" role="alert">{{ linkErrors[match.id] }}</p>
            </details>
          </li>
        </ul>
      </template>
    </div>
  </div>
</template>

<script setup>
import { useGamesStore } from "~/stores/games";

definePageMeta({ layout: false });

const { t } = useI18n();
const { nextLocaleLabel, nextLocalePath, rememberLocale } = useLocaleSwitch();
const { formatDate } = useFormatDate();
const gamesStore = useGamesStore();

useHead({ title: "Admin · BRjogando", meta: [{ name: "robots", content: "noindex, nofollow" }] });
useDarkMode();

// The password is kept for this tab only.
const TOKEN_KEY = "brj-admin-token";
const token = ref(null);
const password = ref("");
const signingIn = ref(false);
const loginError = ref("");

const api = (path, options = {}) =>
  $fetch(path, { ...options, headers: { "x-admin-token": token.value || password.value } });

// ---- Test notifications: the registered phones, each with its own test ---------------
const phones = reactive({ loading: false, loaded: false, error: false, configured: true, total: 0, list: [] });
const tests = reactive({}); // phone id -> "sending" | the outcome
async function loadPhones() {
  phones.loading = true;
  phones.error = false;
  try {
    const r = await api("/api/admin/push-devices");
    Object.assign(phones, { configured: r.configured, total: r.total, list: r.devices, loaded: true });
  } catch {
    phones.error = true;
  } finally {
    phones.loading = false;
  }
}
async function testPhone(phone) {
  tests[phone.id] = "sending";
  try {
    const r = await api("/api/admin/push-test", { method: "POST", body: { device: phone.id } });
    tests[phone.id] = r.outcome;
    if (r.outcome === "gone" || r.outcome === "missing") loadPhones();
  } catch (error) {
    tests[phone.id] = error?.statusCode === 429 ? "too-many" : "error";
  }
}
const OUTCOMES = { sent: "pushSent", gone: "pushGoneOne", missing: "pushMissing", "not-configured": "pushNotConfigured", "too-many": "pushTooMany" };
const outcomeText = (outcome) => t(`admin.${OUTCOMES[outcome] || "pushFailedOne"}`, { reason: outcome });
const when = (ms) => (ms ? new Date(ms).toLocaleString(undefined, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "–");

async function signIn() {
  signingIn.value = true;
  loginError.value = "";
  try {
    await api("/api/admin/session", { method: "POST" });
    token.value = password.value;
    password.value = "";
    try {
      sessionStorage.setItem(TOKEN_KEY, token.value);
    } catch {}
    loadPosts();
  } catch (error) {
    loginError.value = error?.statusCode === 401 ? t("admin.wrongPassword") : t("admin.error");
  } finally {
    signingIn.value = false;
  }
}

function signOut() {
  token.value = null;
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {}
}

onMounted(() => {
  try {
    token.value = sessionStorage.getItem(TOKEN_KEY);
  } catch {}
  gamesStore.fetchRunningMatches();
  gamesStore.fetchUpcomingMatches();
});
// The registered phones, as soon as there is a password (signing in, or a tab that already had one).
watch(token, (value) => value && loadPhones());

// ---- Matches ------------------------------------------------------------------

const search = ref("");

const matches = computed(() => {
  const seen = new Set();
  return [...gamesStore.runningMatches, ...gamesStore.upcomingMatches].filter((m) => !seen.has(m.id) && seen.add(m.id));
});

const filteredMatches = computed(() => {
  const term = search.value.trim().toLowerCase();
  if (!term) return matches.value;
  return matches.value.filter((m) =>
    [teamsLabel(m), m.videogame?.name, m.league?.name, m.serie?.name, m.tournament?.name]
      .filter(Boolean)
      .some((text) => text.toLowerCase().includes(term))
  );
});

// "nickname · IP · Chrome on Android (mobile)"
function senderLabel(sender) {
  const where = [sender.browser, sender.os && `${t("admin.on")} ${sender.os}`].filter(Boolean).join(" ");
  return [
    sender.nickname || t("admin.noNickname"),
    sender.ip,
    [where, sender.device && `(${sender.device})`].filter(Boolean).join(" "),
  ]
    .filter(Boolean)
    .join(" · ");
}

const teamsLabel = (match) =>
  match.opponents?.length ? match.opponents.map((o) => o.opponent?.name).join(" vs ") : match.name;

// ---- Posts --------------------------------------------------------------------

const posts = ref({});
const drafts = reactive({});
const busy = reactive({});
const errors = reactive({});

async function loadPosts() {
  if (!token.value || !matches.value.length) return;
  try {
    const { posts: grouped } = await api("/api/admin/posts", {
      query: { matches: matches.value.map((m) => m.id).join(",") },
    });
    posts.value = grouped;
  } catch (error) {
    if (error?.statusCode === 401) signOut();
  }
}

// Once both lists have loaded (and again if they change), fetch the posts and links for them.
watch(() => [token.value, matches.value.map((m) => m.id).join(",")], () => {
  loadPosts();
  loadLinks();
  loadStreams();
});

// ---- Links ("Relevant links" in the modal) -----------------------------------

const links = ref([]);
const linkErrors = reactive({});
// One empty form per match, created when the match appears in the list.
const linkDrafts = reactive({});
const streamDrafts = reactive({});
watch(
  matches,
  (list) => {
    for (const match of list) {
      linkDrafts[match.id] ||= { label: "", url: "", scope: "match" };
      streamDrafts[match.id] ||= { url: "", language: "pt", scope: "match" };
    }
  },
  { immediate: true }
);

const linksOf = (match) =>
  links.value.filter(
    (link) => (link.scope === "match" && link.targetId === match.id) || (link.scope === "league" && link.targetId === match.league?.id)
  );

async function loadLinks() {
  if (!token.value || !matches.value.length) return;
  const leagues = [...new Set(matches.value.map((m) => m.league?.id).filter(Boolean))];
  try {
    const { links: list } = await api("/api/admin/links", {
      query: { matches: matches.value.map((m) => m.id).join(","), leagues: leagues.join(",") },
    });
    links.value = list;
  } catch (error) {
    if (error?.statusCode === 401) signOut();
  }
}

async function addLink(match) {
  const draft = linkDrafts[match.id];
  linkErrors[match.id] = "";
  try {
    const { link } = await api("/api/admin/links", {
      method: "POST",
      body: { scope: draft.scope, targetId: draft.scope === "league" ? match.league.id : match.id, label: draft.label, url: draft.url },
    });
    links.value = [...links.value, link];
    Object.assign(draft, { label: "", url: "" });
  } catch (error) {
    linkErrors[match.id] = error?.statusCode === 400 ? t("admin.invalidLink") : describeError(error);
  }
}

async function removeLink(match, link) {
  linkErrors[match.id] = "";
  try {
    await api(`/api/admin/links/${link.id}`, { method: "DELETE" });
    links.value = links.value.filter((item) => item.id !== link.id);
  } catch (error) {
    linkErrors[match.id] = describeError(error);
  }
}

// ---- Streams (with the official ones in the modal) ------------------------------

const streams = ref([]);
const streamErrors = reactive({});
const streamsOf = (match) =>
  streams.value.filter((s) => (s.scope === "match" && s.targetId === match.id) || (s.scope === "league" && s.targetId === match.league?.id));

async function loadStreams() {
  if (!token.value || !matches.value.length) return;
  const leagues = [...new Set(matches.value.map((m) => m.league?.id).filter(Boolean))];
  try {
    streams.value = (await api("/api/admin/streams", { query: { matches: matches.value.map((m) => m.id).join(","), leagues: leagues.join(",") } })).streams;
  } catch (error) {
    if (error?.statusCode === 401) signOut();
  }
}

async function addStream(match) {
  const draft = streamDrafts[match.id];
  streamErrors[match.id] = "";
  try {
    const { stream } = await api("/api/admin/streams", {
      method: "POST",
      body: { scope: draft.scope, targetId: draft.scope === "league" ? match.league.id : match.id, url: draft.url, language: draft.language },
    });
    streams.value = [...streams.value, stream];
    draft.url = "";
  } catch (error) {
    streamErrors[match.id] = error?.statusCode === 400 ? t("admin.invalidStream") : error?.statusCode === 409 ? t("admin.duplicateStream") : describeError(error);
  }
}

async function removeStream(match, stream) {
  streamErrors[match.id] = "";
  try {
    await api(`/api/admin/streams/${stream.id}`, { method: "DELETE" });
    streams.value = streams.value.filter((item) => item.id !== stream.id);
  } catch (error) {
    streamErrors[match.id] = describeError(error);
  }
}

async function addPost(matchId) {
  busy[matchId] = true;
  errors[matchId] = "";
  try {
    const { post } = await api("/api/admin/posts", { method: "POST", body: { matchId, url: drafts[matchId] } });
    posts.value = { ...posts.value, [matchId]: [...(posts.value[matchId] || []), post] };
    drafts[matchId] = "";
  } catch (error) {
    errors[matchId] = describeError(error);
  } finally {
    busy[matchId] = false;
  }
}

async function removePost(matchId, post) {
  errors[matchId] = "";
  try {
    await api(`/api/admin/posts/${post.id}`, { method: "DELETE" });
    posts.value = { ...posts.value, [matchId]: posts.value[matchId].filter((p) => p.id !== post.id) };
  } catch (error) {
    errors[matchId] = describeError(error);
  }
}

function describeError(error) {
  if (error?.statusCode === 401) {
    signOut();
    return t("admin.wrongPassword");
  }
  if (error?.statusCode === 400) return t("admin.invalidUrl");
  if (error?.statusCode === 409) return t("admin.duplicate");
  return t("admin.error");
}
</script>

<style lang="scss" scoped>
.admin {
  min-height: 100dvh;
  padding: 32px 0 64px;
  background: var(--brj-cold-gray);
  color: var(--brj-fake-black);
  font-family: var(--brj-font);
}

.admin-container {
  width: 100%;
  max-width: 960px;
  margin: 0 auto;
  padding: 0 16px;
}

.admin-header-actions {
  display: flex;
  gap: 8px;
  align-items: center;

  a {
    text-decoration: none;
  }
}

.admin-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;

  h1 {
    margin: 0;
    color: var(--brj-flag-blue);
    font-size: var(--brj-text-hero);
    font-weight: var(--brj-weight-black);
  }
}

.admin-login {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 420px;
}

.admin-intro {
  margin: 0 0 16px;
}

.push-test {
  margin: 0 0 24px;
  padding: 16px;
  border: 1px solid var(--brj-fog);
  border-radius: var(--brj-radius-md);

  h2 {
    margin: 0 0 6px;
    font-size: 18px;
  }

  p {
    margin: 0 0 12px;
  }

  .push-none {
    color: var(--brj-smoke);
  }
}

.push-head {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;

  h2 {
    margin: 0;
  }
}

.phones {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.phone {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-radius: var(--brj-radius-md);
  background: color-mix(in srgb, currentcolor 5%, transparent);
}

.phone-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  font-size: var(--brj-text-caption);

  strong {
    font-size: var(--brj-text-body);
  }
}

.phone-result {
  font-weight: var(--brj-weight-bold);
}

.admin-row {
  display: flex;
  gap: 8px;
  margin-top: 12px;

  input {
    flex: 1;
    min-width: 0;
  }
}

input {
  padding: 10px 12px;
  border: 1px solid #c9ced6;
  border-radius: var(--brj-radius-md);
  background: var(--brj-white);
  color: inherit;
  font: inherit;
}

.admin-search {
  width: 100%;
  margin-bottom: 16px;
}

.admin-button {
  padding: 10px 16px;
  border: 0;
  border-radius: var(--brj-radius-md);
  background: var(--brj-flag-blue);
  color: var(--brj-white);
  font: inherit;
  font-weight: var(--brj-weight-bold);
  cursor: pointer;

  &:disabled {
    opacity: 0.6;
    cursor: default;
  }

  &.is-ghost {
    background: transparent;
    color: var(--brj-flag-blue);
    box-shadow: inset 0 0 0 1px currentColor;
  }

  &.is-small {
    padding: 4px 10px;
    font-size: var(--brj-text-caption);
  }
}

.admin-loading {
  display: flex;
  justify-content: center;
  padding: 48px 0;
}

.admin-matches {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.admin-match {
  padding: 16px;
  border-radius: var(--brj-radius-md);
  background: var(--brj-white);
}

.match-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  align-items: baseline;
}

.match-teams {
  font-weight: var(--brj-weight-bold);
}

.match-meta {
  color: var(--brj-fog);
  font-size: var(--brj-text-caption);
}

.match-open {
  color: var(--brj-flag-blue);
  font-size: var(--brj-text-caption);
}

.post-count {
  margin-left: auto;
  color: var(--brj-fog);
  font-size: var(--brj-text-caption);
}

.live-badge {
  padding: 2px 8px;
  border-radius: var(--brj-radius-sm);
  background: #d32f2f;
  color: var(--brj-white);
  font-size: var(--brj-text-caption);
  font-weight: var(--brj-weight-bold);
  text-transform: uppercase;
}

.post-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 12px 0 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
  }

  a {
    overflow: hidden;
    color: var(--brj-flag-blue);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.post-line {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
}

.post-details {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.post-sender {
  color: var(--brj-fog);
  font-size: 11px;
}

.visitor-badge {
  flex-shrink: 0;
  padding: 1px 6px;
  border-radius: var(--brj-radius-sm);
  background: var(--brj-flag-yellow);
  color: var(--brj-alt-blue);
  font-size: 11px;
  font-weight: var(--brj-weight-bold);
}

.admin-links {
  margin-top: 12px;

  summary {
    color: var(--brj-flag-blue);
    font-size: var(--brj-text-caption);
    font-weight: var(--brj-weight-bold);
    cursor: pointer;
  }
}

.link-form {
  flex-wrap: wrap;

  input[type="text"] {
    flex: 1 1 160px;
  }

  input[type="url"] {
    flex: 2 1 220px;
  }

  select {
    padding: 10px 8px;
    border: 1px solid #c9ced6;
    border-radius: var(--brj-radius-md);
    background: var(--brj-white);
    color: inherit;
    font: inherit;
  }
}

.admin-error {
  margin: 8px 0 0;
  color: #d32f2f;
  font-size: var(--brj-text-caption);
}

.admin-empty {
  padding: 32px 0;
  text-align: center;
}

[data-theme="dark"] {
  .admin {
    background: #121212;
    color: #e0e0e0;
  }

  .admin-match,
  input {
    border-color: #2f2f2f;
    background: #1e1e1e;
  }
}
</style>
