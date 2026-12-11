<template>
  <!-- News card ("Últimas novidades"). Articles come from the external sites (server/news/sources.js)
       or from data/news.json. Links open in a new tab and are followed (no rel="nofollow"). -->
  <article class="news-card">
    <component
      :is="article.link ? 'a' : 'div'"
      class="news-link"
      :href="article.link || undefined"
      :target="article.link ? '_blank' : undefined"
      :rel="article.link ? 'noopener' : undefined"
    >
      <img
        v-if="article.image && !imageFailed"
        class="news-image"
        :src="article.image"
        alt=""
        loading="lazy"
        referrerpolicy="no-referrer"
        @error="imageFailed = true"
      />
      <!-- No image, or the site's image host refused it (HLTV's CDN, used by Dust2, sits behind a
           bot check): the outlet's icon on the brand gradient instead of a broken image. -->
      <div v-else class="news-image is-placeholder">
        <img v-if="article.source" :src="article.source.icon" alt="" class="placeholder-icon" />
      </div>
      <!-- Where the article is from: the site's icon, or the Draft badge for our own unpublished ones. -->
      <span v-if="article.source" class="news-source-icon">
        <img :src="article.source.icon" :alt="article.source.name" :title="article.source.name" width="28" height="28" />
      </span>
      <span v-else-if="!article.published" class="news-draft">{{ $t("news.draft") }}</span>
      <!-- Outlet (or tags) and date on one line, above the headline. -->
      <div class="news-meta">
        <span class="news-tags">{{ article.source ? article.source.name : (article.tags || []).join(", ") }}</span>
        <time v-if="article.date" class="news-date" :datetime="article.date">{{ formattedDate }}</time>
      </div>
      <h3 class="news-title">{{ localized(article.title) }}</h3>
      <p v-if="article.summary" class="news-summary">{{ localized(article.summary) }}</p>
    </component>
  </article>
</template>

<script setup>
const props = defineProps({
  article: { type: Object, required: true },
});

const { locale } = useI18n();

const imageFailed = ref(false);

// Plain strings (external articles) pass through; translated fields fall back to English, then to
// any language the article has.
const localized = (field) =>
  typeof field === "string" ? field : field?.[locale.value] || field?.en || Object.values(field || {})[0] || "";

// External dates are full timestamps; ours are YYYY-MM-DD (read at noon so no timezone moves the day).
const formattedDate = computed(() => {
  const { date } = props.article;
  const parsed = new Date(date.length === 10 ? `${date}T12:00:00` : date);
  return parsed.toLocaleDateString(locale.value, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  });
});
</script>

<style lang="scss" scoped>
.news-card {
  position: relative;
  // Grows a little on hover. A transform does not change the layout, so the other cards stay put.
  transition: transform 0.2s ease;

  &:has(a:hover),
  &:has(a:focus-visible) {
    transform: scale(1.04);
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
  height: 100%; // fills its grid row, so every card in a row ends at the same line
  font-family: var(--brj-font);
}

.news-link {
  display: flex;
  flex-direction: column;
  gap: 8px;
  height: 100%;
  color: inherit;
  text-decoration: none;

  &:focus-visible {
    outline: 2px solid var(--brj-flag-blue);
    outline-offset: 4px;
    border-radius: var(--brj-radius-md);
  }
}

.news-image {
  width: 100%;
  height: 200px;
  object-fit: cover;
  border-radius: var(--brj-radius-2xl);
  background: var(--brj-cold-gray);
}

.news-image.is-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(ellipse at 50% 60%, var(--brj-flag-blue) 0%, var(--brj-alt-blue) 100%);
}

.placeholder-icon {
  width: 64px;
  height: 64px;
  border-radius: var(--brj-radius-md);
  opacity: 0.9;
}

.news-draft {
  position: absolute;
  top: 12px;
  left: 12px;
  padding: 2px 8px;
  border-radius: var(--brj-radius-sm);
  background: var(--brj-flag-yellow);
  color: var(--brj-alt-blue);
  font-size: var(--brj-text-caption);
  font-weight: var(--brj-weight-bold);
  text-transform: uppercase;
}

.news-source-icon {
  position: absolute;
  top: 12px;
  left: 12px;
  display: flex;
  padding: 4px;
  border-radius: var(--brj-radius-sm);
  background: var(--brj-white);
  box-shadow: 0 1px 4px rgb(0 0 0 / 25%);

  img {
    display: block;
    width: 28px;
    height: 28px;
    border-radius: 4px;
    object-fit: contain;
  }
}

.news-title {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}

.news-tags,
.news-date {
  margin: 0;
  color: var(--brj-fog);
  font-size: var(--brj-text-body);
}

.news-meta {
  display: flex;
  gap: 12px;
  align-items: baseline;
  justify-content: space-between;
  min-width: 0;
}

.news-tags {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.news-date {
  flex-shrink: 0;
}

.news-title {
  margin: 0;
  color: var(--brj-alt-blue);
  font-size: var(--brj-text-subtitle);
  font-weight: var(--brj-weight-bold);
}

.news-summary {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--brj-fake-black);
  font-size: var(--brj-text-body);
  line-height: 1.5;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 5;
}

/* Dark mode (not part of the design system yet) */
[data-theme="dark"] {
  .news-title {
    color: #90caf9;
  }

  .news-summary {
    color: #e0e0e0;
  }
}
</style>
