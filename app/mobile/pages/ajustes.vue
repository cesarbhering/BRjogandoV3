<template>
  <div>
    <h1 class="app-title">{{ $t("app.settings") }}</h1>
    <template v-if="supported">
      <h2 class="group-title">{{ $t("push.title") }}</h2>
      <div class="group">
        <label v-for="event in PUSH_EVENTS" :key="event" class="item">
          <span>{{ $t(`push.${event}`) }}</span>
          <input type="checkbox" role="switch" class="switch" :checked="prefs[event] && !denied" @change="toggle(event, $event.target)" />
        </label>
      </div>
      <p class="group-hint" role="status">{{ $t(denied ? "push.denied" : anyOn && failed ? "push.failed" : "push.hint") }}</p>
    </template>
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
    <!-- The site has this in its footer: outside fight week it's the only way to the coming events. -->
    <div class="group">
      <NuxtLink to="/ufc" class="item"><span>{{ $t("ufc.list.heading") }}</span><v-icon size="20" aria-hidden="true">mdi-chevron-right</v-icon></NuxtLink>
    </div>
    <div class="group">
      <NuxtLink to="/privacidade" class="item"><span>{{ $t("pages.privacy") }}</span><v-icon size="20" aria-hidden="true">mdi-chevron-right</v-icon></NuxtLink>
      <a href="https://brjogando.com.br" target="_blank" rel="noopener" class="item"><span>{{ $t("app.openSite") }}</span><v-icon size="18" aria-hidden="true">mdi-open-in-new</v-icon></a>
    </div>
    <!-- PandaScore's terms (6.4) ask for these exact words, in both languages (AppFooter.vue). -->
    <p class="group-hint">
      {{ $t("footer.pandascore") }} <span lang="en">Source: <a href="https://www.pandascore.co" target="_blank" rel="noopener">PandaScore</a></span>.
    </p>
  </div>
</template>

<script setup>
import { APP_LOCALE_KEY } from "~/plugins/app-locale.client";

import { PUSH_EVENTS, usePush } from "../push";

const { prefs, supported, denied, anyOn, failed, set } = usePush();
async function toggle(event, input) {
  const wanted = input.checked;
  // Not allowed by the phone: the switch goes back, and the line below says where to allow it.
  if (!(await set([event], wanted))) input.checked = false;
}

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

.group-title {
  margin: 0 4px 8px;
  color: var(--brj-smoke);
  font-size: 14px;
  font-weight: var(--brj-weight-bold);
}

.group-hint {
  margin: -12px 4px 24px;
  color: var(--brj-smoke);
  font-size: 13px;
  line-height: 1.45;
}

.group-hint a {
  color: inherit;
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
  .group-title,
  .group-hint {
    color: #9aa3bd;
  }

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
