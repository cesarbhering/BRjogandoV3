<template>
  <!-- X (Twitter) posts on this match, as compact cards that link to the post. The admin adds any
       post (pages/admin.vue); visitors add posts from verified accounts with the form below. -->
  <section class="match-posts" :class="{ mobile }">
    <h3 class="section-title">{{ $t("match.peopleSaying") }}</h3>
    <p v-if="loaded && !posts.length" class="posts-empty">{{ $t("match.noPostsYet") }}</p>
    <!-- Up to three posts sit in a row; more turn the row into a carousel (scroll, swipe or arrows). -->
    <div v-if="posts.length" class="posts-wrap" :class="{ 'is-carousel': isCarousel }">
      <button
        v-if="isCarousel"
        type="button"
        class="carousel-arrow is-prev"
        :disabled="atStart"
        :aria-label="$t('match.previousPosts')"
        @click="scrollBy(-1)"
      >
        <v-icon size="20">mdi-chevron-left</v-icon>
      </button>
    <div ref="track" class="posts-grid" @scroll.passive="updateEnds">
      <a v-for="post in posts" :key="post.id" :href="post.url" target="_blank" rel="noopener" class="post-card">
        <header class="post-header">
          <span class="post-author">
            <span class="post-name">
              <span class="post-name-text">{{ post.author?.name || $t("match.viewPostOnX") }}</span>
              <v-icon v-if="post.verified" class="post-verified" size="14" :aria-label="$t('match.verifiedAccount')">mdi-check-decagram</v-icon>
            </span>
            <span v-if="post.author?.handle" class="post-handle">@{{ post.author.handle }}</span>
          </span>
          <i class="fa-brands fa-x-twitter post-logo" aria-hidden="true" />
        </header>
        <p v-if="post.text" class="post-text">{{ post.text }}</p>
        <footer v-if="post.postedLabel || post.hasMedia" class="post-footer">
          <span v-if="post.postedLabel">{{ post.postedLabel }}</span>
          <span v-if="post.hasMedia" class="post-media">
            <i class="fa-regular fa-image" aria-hidden="true" />
            {{ $t("match.postHasMedia") }}
          </span>
        </footer>
      </a>
    </div>
      <button
        v-if="isCarousel"
        type="button"
        class="carousel-arrow is-next"
        :disabled="atEnd"
        :aria-label="$t('match.nextPosts')"
        @click="scrollBy(1)"
      >
        <v-icon size="20">mdi-chevron-right</v-icon>
      </button>
    </div>

    <!-- Not in the phone app: no visitors' content there (the stores ask for moderation tools). -->
    <form v-if="!isApp" class="post-form" @submit.prevent="submit">
      <div class="post-form-row">
        <input
          v-model="url"
          type="url"
          inputmode="url"
          :placeholder="$t('match.addPostPlaceholder')"
          :aria-label="$t('match.addPostPlaceholder')"
          :disabled="sending"
          required
        />
        <button type="submit" :disabled="sending || !url.trim()">
          <v-progress-circular v-if="sending" size="16" width="2" indeterminate />
          <template v-else>{{ $t("match.addPost") }}</template>
        </button>
      </div>
      <p class="post-form-hint" :class="{ 'is-error': error }" role="status">
        {{ error || $t("match.addPostHint") }}
      </p>
    </form>
  </section>
</template>

<script setup>
import { readToken } from "~/composables/useChat";

const props = defineProps({
  matchId: { type: Number, required: true },
  mobile: { type: Boolean, default: false },
});

const { t } = useI18n();

const posts = ref([]);
const loaded = ref(false);

onMounted(async () => {
  try {
    const { posts: list } = await $fetch(`/api/matches/${props.matchId}/posts`);
    posts.value = list;
  } catch (error) {
    console.error("Could not load the match's X posts", error);
  } finally {
    loaded.value = true;
  }
});

// ---- Carousel -----------------------------------------------------------------

const CAROUSEL_FROM = 4;
const isCarousel = computed(() => posts.value.length >= CAROUSEL_FROM);
const track = ref(null);
const atStart = ref(true);
const atEnd = ref(false);

function updateEnds() {
  const el = track.value;
  if (!el) return;
  atStart.value = el.scrollLeft <= 2;
  atEnd.value = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
}

// Moves one card (the scroll snaps to cards).
function scrollBy(direction) {
  const el = track.value;
  const card = el?.querySelector(".post-card");
  if (!card) return;
  const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
  el.scrollBy({ left: direction * (card.offsetWidth + gap), behavior: "smooth" });
}

watch(() => posts.value.length, () => nextTick(updateEnds));

// ---- Adding a post ------------------------------------------------------------

const url = ref("");
const sending = ref(false);
const error = ref("");
const ERROR_CODES = ["invalidUrl", "duplicate", "matchFull", "rateLimited", "unreadable", "notVerified"];

async function submit() {
  if (sending.value) return;
  sending.value = true;
  error.value = "";
  try {
    // The chat token ties the post to the visitor's nickname, when they have one.
    const token = readToken();
    const { post } = await $fetch(`/api/matches/${props.matchId}/posts`, {
      method: "POST",
      body: { url: url.value },
      headers: token ? { "x-chat-token": token } : {},
    });
    posts.value = [...posts.value, post];
    url.value = "";
    // Show the new post at the end of the carousel.
    nextTick(() => track.value?.scrollTo({ left: track.value.scrollWidth, behavior: "smooth" }));
  } catch (failure) {
    const code = failure?.data?.data?.code;
    error.value = t(`match.addPostErrors.${ERROR_CODES.includes(code) ? code : "generic"}`);
  } finally {
    sending.value = false;
  }
}
</script>

<style lang="scss" scoped>
.match-posts {
  margin-bottom: 24px;
}

.posts-wrap {
  position: relative;
}

.posts-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;

  .mobile & {
    grid-template-columns: minmax(0, 1fr);
  }

  // Carousel: one row of cards, snapping to each card. Three fit, plus a slice of the next one so it
  // reads as something to scroll (on phones, one card and a slice).
  .is-carousel & {
    grid-template-columns: none;
    grid-auto-columns: calc((100% - 3 * 10px) / 3.3);
    grid-auto-flow: column;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scroll-snap-type: x mandatory;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }

    > .post-card {
      scroll-snap-align: start;
    }
  }

  .mobile.match-posts .is-carousel & {
    grid-auto-columns: 80%;
  }
}

.carousel-arrow {
  position: absolute;
  top: 50%;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1px solid var(--brj-cold-gray);
  border-radius: 50%;
  background: var(--brj-white);
  box-shadow: 0 2px 6px rgb(0 0 0 / 15%);
  color: var(--brj-flag-blue);
  cursor: pointer;
  transform: translateY(-50%);

  &.is-prev {
    left: -22px;
  }

  &.is-next {
    right: -22px;
  }

  &:disabled {
    opacity: 0;
    pointer-events: none;
  }

  .v-icon {
    color: inherit;
  }

  // Phones swipe; the arrows would cover the cards.
  .mobile & {
    display: none;
  }
}

.post-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--brj-cold-gray);
  border-radius: var(--brj-radius-md);
  color: var(--brj-fake-black);
  font-family: var(--brj-font);
  text-decoration: none;
  transition: border-color 0.15s ease;

  &:hover,
  &:focus-visible {
    border-color: var(--brj-flag-blue);
  }
}

.post-header {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  justify-content: space-between;
}

.post-author {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.25;
}

.post-name {
  display: flex;
  gap: 3px;
  align-items: center;
  min-width: 0;
  font-size: var(--brj-text-caption);
  font-weight: var(--brj-weight-bold);
}

.post-name-text,
.post-handle {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.post-verified {
  flex-shrink: 0;
  color: #1d9bf0; /* the blue of the checkmark on X */
}

.posts-empty {
  margin: 0 0 10px;
  color: var(--brj-fog);
  font-size: var(--brj-text-caption);
}

.post-form {
  margin-top: 12px;
}

.post-form-row {
  display: flex;
  gap: 8px;

  input {
    flex: 1;
    min-width: 0;
    padding: 8px 12px;
    border: 1px solid var(--brj-cold-gray);
    border-radius: var(--brj-radius-md);
    background: var(--brj-white);
    color: var(--brj-fake-black);
    font-family: var(--brj-font);
    font-size: var(--brj-text-caption);

    &:focus-visible {
      border-color: var(--brj-flag-blue);
      outline: none;
    }
  }

  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 84px;
    padding: 8px 14px;
    border: 0;
    border-radius: var(--brj-radius-md);
    background: var(--brj-flag-blue);
    color: var(--brj-white);
    font-family: var(--brj-font);
    font-size: var(--brj-text-caption);
    font-weight: var(--brj-weight-bold);
    cursor: pointer;

    &:disabled {
      opacity: 0.6;
      cursor: default;
    }
  }
}

.post-form-hint {
  margin: 6px 0 0;
  color: var(--brj-fog);
  font-size: 11px;

  &.is-error {
    color: #d32f2f;
  }
}

.post-handle,
.post-footer {
  color: var(--brj-fog);
  font-size: 11px;
}

.post-logo {
  flex-shrink: 0;
  font-size: 13px;
}

.post-text {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  font-size: var(--brj-text-caption);
  line-height: 1.4;
  white-space: pre-line;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
}

.post-footer {
  display: flex;
  gap: 8px;
  justify-content: space-between;
  margin-top: auto;
}

.post-media {
  display: inline-flex;
  gap: 4px;
  align-items: center;
}

[data-theme="dark"] .carousel-arrow {
  border-color: #2f2f2f;
  background: #1e1e1e;
  color: #90caf9;
}

[data-theme="dark"] .post-form-row input {
  border-color: #2f2f2f;
  background: #1e1e1e;
  color: #e0e0e0;
}

[data-theme="dark"] .post-card {
  border-color: #2f2f2f;
  color: #e0e0e0;

  &:hover,
  &:focus-visible {
    border-color: #90caf9;
  }
}
</style>
