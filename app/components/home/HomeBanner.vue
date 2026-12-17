<template>
  <!-- Full-width banner: Degradê/Azul with a game image blended on top, Hero title and text. -->
  <section class="home-banner" :class="[`is-${size}`, { 'is-compact-mobile': compactOnMobile }]" :style="{ '--banner-image': `url(${image})` }">
    <div class="banner-content">
      <div class="banner-main">
        <h1 v-if="headingLevel === 1" class="banner-title">{{ title }}</h1>
        <h2 v-else class="banner-title">{{ title }}</h2>
        <p class="banner-text">{{ text }}</p>
        <!-- Extra content under the text, e.g. the mobile game picker. -->
        <slot />
      </div>
      <!-- Larger screens: something beside the text, e.g. the highlighted live match. -->
      <div v-if="$slots.aside" class="banner-aside"><slot name="aside" /></div>
    </div>
  </section>
</template>

<script setup>
defineProps({
  title: { type: String, required: true },
  text: { type: String, required: true },
  image: { type: String, required: true },
  // "hero" (top of the page, 541px tall) or "banner" (437px).
  size: { type: String, default: "banner" },
  headingLevel: { type: Number, default: 2 },
  // On small screens, no room reserved for the game cards (a mobile game picker replaces them).
  compactOnMobile: { type: Boolean, default: false },
});
</script>

<style lang="scss" scoped>
.home-banner {
  width: 100%;
  background:
    var(--banner-image) center top / cover no-repeat, // the top of the art (faces, logos) stays in view
    radial-gradient(ellipse at 50% 60%, var(--brj-flag-blue) 0%, var(--brj-alt-blue) 100%);
  background-blend-mode: overlay, normal;
  color: var(--brj-white);
  font-family: var(--brj-font);

  &.is-hero {
    min-height: 541px;
  }

  &.is-banner {
    min-height: 437px;
  }

  @media (max-width: 960px) {
    &.is-hero,
    &.is-banner {
      min-height: 0;
    }
  }
}

.banner-main {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

/* Takes no room while it's empty. */
.banner-aside {
  flex: 0 1 auto;
  min-width: 0;

  @media (max-width: 960px) {
    display: none;
  }
}

.banner-content {
  display: flex;
  gap: 40px;
  max-width: calc(var(--brj-content-width) + 2 * var(--brj-gutter));
  margin: 0 auto;
  padding: 88px var(--brj-gutter) 64px;

  .is-hero & {
    // Leaves room for the game cards that overlap the bottom of the hero.
    padding-bottom: 200px;
  }

  @media (max-width: 960px) {
    padding-top: 48px;
    padding-bottom: 48px;

    .is-hero & {
      padding-bottom: 181px; // 149px of game cards overlap + 32px breathing room
    }

    .is-hero.is-compact-mobile & {
      padding-top: 32px;
      padding-bottom: 28px;
    }
  }
}

.banner-title {
  max-width: 569px;
  margin: 0;
  font-size: var(--brj-text-hero);
  font-weight: var(--brj-weight-black);
  line-height: 1.5;
}

.banner-text {
  max-width: 501px;
  margin: 0;
  font-size: var(--brj-text-body);
  line-height: 1.5;
}
</style>
