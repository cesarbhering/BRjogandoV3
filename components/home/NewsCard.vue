<template>
  <!-- News card ("Últimas novidades"). Data comes from data/news.json. -->
  <article class="news-card">
    <component
      :is="article.link ? 'a' : 'div'"
      class="news-link"
      :href="article.link || undefined"
      :target="article.link ? '_blank' : undefined"
      :rel="article.link ? 'noopener noreferrer' : undefined"
    >
      <img class="news-image" :src="article.image" alt="" loading="lazy" />
      <span v-if="!article.published" class="news-draft">{{ $t("news.draft") }}</span>
      <p class="news-tags">{{ article.tags.join(", ") }}</p>
      <h3 class="news-title">{{ localized(article.title) }}</h3>
      <p class="news-summary">{{ localized(article.summary) }}</p>
      <time class="news-date" :datetime="article.date">{{ formattedDate }}</time>
    </component>
  </article>
</template>

<script setup>
const props = defineProps({
  article: { type: Object, required: true },
});

const { locale } = useI18n();

// Falls back to English, then to any language the article has.
const localized = (field) => field?.[locale.value] || field?.en || Object.values(field || {})[0] || "";

const formattedDate = computed(() =>
  new Date(`${props.article.date}T12:00:00`).toLocaleDateString(locale.value, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
);
</script>

<style lang="scss" scoped>
.news-card {
  position: relative;
  font-family: var(--brj-font);
}

.news-link {
  display: flex;
  flex-direction: column;
  gap: 8px;
  color: inherit;
  text-decoration: none;

  &:is(a):hover .news-title,
  &:is(a):focus-visible .news-title {
    text-decoration: underline;
    text-underline-offset: 4px;
  }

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

.news-tags,
.news-date {
  margin: 0;
  color: var(--brj-fog);
  font-size: var(--brj-text-body);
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
