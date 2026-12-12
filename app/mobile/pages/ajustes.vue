<template>
  <div>
    <h1 class="app-title">{{ $t("app.settings") }}</h1>
    <div class="group">
      <label class="item">
        <span>{{ $t("app.darkTheme") }}</span>
        <input type="checkbox" role="switch" class="switch" :checked="isDarkMode" @change="toggleDarkMode" />
      </label>
      <label class="item">
        <span>{{ $t("app.language") }}</span>
        <select class="select" :value="locale" @change="chooseLocale($event.target.value)">
          <option value="pt-BR">Português</option>
          <option value="en">English</option>
        </select>
      </label>
    </div>
    <div class="group">
      <NuxtLink to="/privacidade" class="item"><span>{{ $t("pages.privacy") }}</span><v-icon size="20" aria-hidden="true">mdi-chevron-right</v-icon></NuxtLink>
      <a href="https://brjogando.com.br" target="_blank" rel="noopener" class="item"><span>{{ $t("app.openSite") }}</span><v-icon size="18" aria-hidden="true">mdi-open-in-new</v-icon></a>
    </div>
  </div>
</template>

<script setup>
import { APP_LOCALE_KEY } from "~/plugins/app-locale.client";

const { isDarkMode, toggleDarkMode } = useDarkMode();
const { locale, setLocale } = useI18n();
async function chooseLocale(code) {
  await setLocale(code);
  try {
    localStorage.setItem(APP_LOCALE_KEY, code);
  } catch {
    // Storage blocked: until the app closes.
  }
}
</script>

<style lang="scss" scoped>
.group {
  margin-bottom: 20px;
  overflow: hidden;
  border-radius: 14px;
  background: var(--brj-white);
}

.item {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  min-height: 52px;
  padding: 0 16px;
  color: var(--brj-alt-blue);
  font-size: 16px;
  text-decoration: none;

  & + & {
    border-top: 1px solid rgb(4 12 45 / 10%);
  }
}

.select {
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: right;
}

.switch {
  position: relative;
  flex-shrink: 0;
  width: 50px;
  height: 30px;
  border-radius: 999px;
  background: rgb(4 12 45 / 20%);
  appearance: none;
  transition: background 0.2s;

  &::after {
    position: absolute;
    top: 3px;
    left: 3px;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 3px rgb(0 0 0 / 30%);
    content: "";
    transition: transform 0.2s;
  }

  &:checked {
    background: var(--brj-flag-green);

    &::after {
      transform: translateX(20px);
    }
  }
}

[data-theme="dark"] {
  .group {
    background: #0b1022;
  }

  .item {
    color: #eef2ff;

    & + .item {
      border-color: rgb(255 255 255 / 10%);
    }
  }

  .switch:not(:checked) {
    background: rgb(255 255 255 / 22%);
  }
}
</style>
