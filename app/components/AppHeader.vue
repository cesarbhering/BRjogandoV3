<template>
  <!-- HEADER DESKTOP -->
  <header v-if="!mobile" class="header">
    <div class="header-inner">
      <NuxtLinkLocale to="/" class="header-logo" :aria-label="$t('nav.home')">
        <img src="../assets/image/Logo-Branca.png" alt="BR Jogando" />
      </NuxtLinkLocale>

      <nav class="header-nav" :aria-label="$t('nav.label')">
        <NuxtLinkLocale to="/" class="nav-item" exact-active-class="is-active">{{ $t("nav.home") }}</NuxtLinkLocale>

        <v-menu v-model="gamesOpen" location="bottom start" offset="16">
          <template #activator="{ props }">
            <button type="button" class="nav-item nav-games" :class="{ 'is-open': gamesOpen, 'is-active': onGamePages }" v-bind="props">
              {{ $t("nav.games") }}
              <i class="fa-solid" :class="gamesOpen ? 'fa-chevron-up' : 'fa-chevron-down'" aria-hidden="true" />
            </button>
          </template>
          <div class="games-menu">
            <span class="games-menu-arrow" aria-hidden="true" />
            <NuxtLinkLocale to="/jogos" class="games-menu-item is-all" @click="gamesOpen = false">{{ $t("nav.allGames") }}</NuxtLinkLocale>
            <NuxtLinkLocale
              v-for="game in FEATURED_GAMES"
              :key="game.slug"
              :to="`/jogos/${game.page}`"
              class="games-menu-item"
              @click="gamesOpen = false"
            >
              {{ game.name }}
            </NuxtLinkLocale>
          </div>
        </v-menu>

        <NuxtLinkLocale to="/times" class="nav-item" active-class="is-active">{{ $t("nav.teams") }}</NuxtLinkLocale>
        <NuxtLinkLocale to="/palpites" class="nav-item" active-class="is-active">{{ $t("nav.predictions") }}</NuxtLinkLocale>
        <NuxtLinkLocale :to="{ name: 'institutional-cronogram' }" class="nav-item" active-class="is-active">{{ $t("nav.schedule") }}</NuxtLinkLocale>
        <NuxtLinkLocale :to="{ name: 'institutional-about' }" class="nav-item" active-class="is-active">{{ $t("nav.about") }}</NuxtLinkLocale>
        <NuxtLinkLocale :to="{ name: 'institutional-support' }" class="nav-item" active-class="is-active">{{ $t("nav.support") }}</NuxtLinkLocale>
      </nav>

      <div class="header-tools">
        <!-- Language Switch -->
        <v-btn class="lang-switch" variant="outlined" size="small" :title="$t('header.switchLanguage')" :aria-label="$t('header.switchLanguage')" :to="nextLocalePath" @click="rememberLocale">
          <v-icon start>mdi-translate</v-icon>{{ nextLocaleLabel }}
        </v-btn>

        <!-- Dark Mode Toggle -->
        <div class="theme-toggle">
          <v-icon class="theme-icon">mdi-weather-sunny</v-icon>
          <v-switch
            v-model="isDarkMode"
            @update:model-value="toggleDarkMode"
            hide-details
            inset
            color="primary"
            class="theme-switch"
          ></v-switch>
          <v-icon class="theme-icon">mdi-weather-night</v-icon>
        </div>
      </div>
    </div>
  </header>

  <!-- HEADER MOBILE -->
  <v-app-bar v-else class="header mobile-header pl-0">
    <NuxtLinkLocale to="/" class="header-logo" :aria-label="$t('nav.home')">
      <img src="../assets/image/Logo-Branca.png" alt="BR Jogando" />
    </NuxtLinkLocale>

    <template v-slot:append>
      <!-- Mobile Language Switch -->
      <v-btn class="lang-switch mobile" variant="text" size="small" :title="$t('header.switchLanguage')" :aria-label="$t('header.switchLanguage')" :to="nextLocalePath" @click="rememberLocale">
        {{ nextLocaleLabel }}
      </v-btn>

      <!-- Mobile Dark Mode Toggle -->
      <v-switch
        v-model="isDarkMode"
        @update:model-value="toggleDarkMode"
        hide-details
        inset
        color="primary"
        class="theme-switch mobile"
      ></v-switch>

      <v-app-bar-nav-icon class="nav-icon" :aria-label="$t('nav.label')" @click.stop="drawer = !drawer"></v-app-bar-nav-icon>
    </template>
  </v-app-bar>

  <v-navigation-drawer v-if="mobile" v-model="drawer" temporary location="right" class="mobile-nav">
    <nav class="mobile-nav-list" :aria-label="$t('nav.label')">
      <NuxtLinkLocale to="/" class="mobile-nav-item" @click="drawer = false">{{ $t("nav.home") }}</NuxtLinkLocale>
      <NuxtLinkLocale to="/jogos" class="mobile-nav-item" @click="drawer = false">{{ $t("nav.games") }}</NuxtLinkLocale>
      <NuxtLinkLocale
        v-for="game in FEATURED_GAMES"
        :key="game.slug"
        :to="`/jogos/${game.page}`"
        class="mobile-nav-item is-sub"
        @click="drawer = false"
      >
        {{ game.name }}
      </NuxtLinkLocale>
      <NuxtLinkLocale to="/times" class="mobile-nav-item" @click="drawer = false">{{ $t("nav.teams") }}</NuxtLinkLocale>
      <NuxtLinkLocale to="/palpites" class="mobile-nav-item" @click="drawer = false">{{ $t("nav.predictions") }}</NuxtLinkLocale>
      <NuxtLinkLocale :to="{ name: 'institutional-cronogram' }" class="mobile-nav-item" @click="drawer = false">{{ $t("nav.schedule") }}</NuxtLinkLocale>
      <NuxtLinkLocale :to="{ name: 'institutional-about' }" class="mobile-nav-item" @click="drawer = false">{{ $t("nav.about") }}</NuxtLinkLocale>
      <NuxtLinkLocale :to="{ name: 'institutional-support' }" class="mobile-nav-item" @click="drawer = false">{{ $t("nav.support") }}</NuxtLinkLocale>
    </nav>
  </v-navigation-drawer>

  <div class="nation-colors-line"></div>
</template>

<script setup>
import { useDisplay } from "vuetify";
import { useDarkMode } from "~/composables/useDarkMode";
import { FEATURED_GAMES } from "#shared/utils/games";

const { mobile } = useDisplay();
const { isDarkMode, toggleDarkMode } = useDarkMode();
const { nextLocaleLabel, nextLocalePath, rememberLocale } = useLocaleSwitch();

const gamesOpen = ref(false);
const drawer = ref(false);
// "Jogos" leads to the game pages (/jogos and /jogos/<game>); the home page's own game filter
// (?game=) stays on its game cards and picker.
const route = useRoute();
const onGamePages = computed(() => /^(\/en)?\/jogos(\/|$)/.test(route.path));

</script>

<style lang="scss" scoped>
.header {
  position: sticky;
  top: 0;
  z-index: 99;
  height: 80px;
  width: 100%;
  background-color: var(--brj-alt-blue);
  font-family: var(--brj-font);
}

.header-inner {
  display: flex;
  align-items: center;
  gap: 32px;
  height: 100%;
  max-width: calc(var(--brj-content-width) + 2 * var(--brj-gutter));
  margin: 0 auto;
  padding: 0 var(--brj-gutter);
}

.header-logo {
  display: flex;
  flex-shrink: 0;

  img {
    height: 50px;
  }
}

.header-nav {
  display: flex;
  align-items: center;
  gap: 16px;
  flex: 1;
}

.nav-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  border: 0;
  background: none;
  color: var(--brj-white);
  font: var(--brj-weight-regular) var(--brj-text-body) / var(--brj-line-height) var(--brj-font);
  text-decoration: none;
  white-space: nowrap;
  position: relative;
  cursor: pointer;

  // One line under the label and the chevron (text-decoration would skip the gap between them).
  &::after {
    content: "";
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    height: 1px;
    background: currentColor;
    opacity: 0;
  }

  &:hover::after {
    opacity: 1;
  }

  &:focus-visible {
    outline: 2px solid var(--brj-flag-yellow);
    outline-offset: 2px;
  }

  &.is-active {
    font-weight: var(--brj-weight-bold);
  }

  .fa-solid {
    font-size: var(--brj-icon-sm);
  }
}

.nav-games.is-open {
  color: var(--brj-flag-yellow);
}

.games-menu {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 207px;
  padding: 24px;
  border-radius: var(--brj-radius-md);
  background: var(--brj-white);
  box-shadow: var(--brj-shadow);
  font-family: var(--brj-font);
}

.games-menu-arrow {
  position: absolute;
  top: -5px;
  left: 24px;
  width: 12px;
  height: 12px;
  border-radius: var(--brj-radius-sm);
  background: var(--brj-white);
  transform: rotate(45deg);
}

.games-menu-item {
  color: var(--brj-black-piano);

  /* "All games" heads the list, set apart from the games below it. */
  &.is-all {
    padding-bottom: 8px;
    border-bottom: 1px solid var(--brj-cold-gray);
    font-weight: var(--brj-weight-bold);
  }

  font-size: var(--brj-text-body);
  text-decoration: none;

  &:hover,
  &:focus-visible {
    text-decoration: underline;
    text-underline-offset: 4px;
  }
}

.header-tools {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-shrink: 0;
}

// Scrolls away with the page on phones (not fixed), so the content gets the whole screen.
.mobile-header {
  position: relative !important;
  background-color: var(--brj-alt-blue) !important;

  // The bar is always navy: the menu icon is white in light theme too (Vuetify would make it dark).
  .nav-icon {
    color: var(--brj-white) !important;
  }

  .header-logo {
    margin-left: 12px;
  }
}

.mobile-nav-list {
  display: flex;
  flex-direction: column;
  padding: 24px;
  font-family: var(--brj-font);
}

.mobile-nav-heading {
  margin: 16px 0 4px;
  color: var(--brj-smoke);
  font-size: var(--brj-text-small);
}

.mobile-nav-item {
  padding: 8px 0;
  color: var(--brj-black-piano);
  font-size: var(--brj-text-body);
  text-decoration: none;

  &.is-sub {
    padding-left: 12px;
  }
}

/* Language Switch */
.v-btn.lang-switch {
  color: var(--brj-white);
  border-color: rgba(255, 255, 255, 0.5);
  background-color: transparent;
  padding: 0 10px;
  font-weight: var(--brj-weight-bold);
  letter-spacing: 0.5px;
  text-transform: none;

  &.mobile {
    min-width: 0;
    margin-right: 4px;
  }
}

/* Theme Toggle */
.theme-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
}

.theme-icon {
  color: rgba(255, 255, 255, 0.7);
  font-size: var(--brj-icon-md);
}

.theme-switch {
  :deep(.v-switch__track) {
    background-color: rgba(255, 255, 255, 0.3) !important;
    border: 1px solid rgba(255, 255, 255, 0.5);
  }

  :deep(.v-switch__thumb) {
    background-color: white !important;
  }

  &.mobile {
    transform: scale(0.8);
  }
}

/* Dark mode */
[data-theme="dark"] .theme-icon {
  color: rgba(255, 255, 255, 0.9);
}

[data-theme="dark"] .theme-switch {
  :deep(.v-switch__track) {
    background-color: rgba(255, 255, 255, 0.2) !important;
    border: 1px solid rgba(255, 255, 255, 0.3);
  }
}

[data-theme="dark"] .games-menu,
[data-theme="dark"] .games-menu-arrow {
  background: #1a1a1a;
}

[data-theme="dark"] .games-menu-item {
  color: #ffffff;
}
</style>
