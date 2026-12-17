<template>
  <!-- The phone app's shell (BRJ_APP=1, see MOBILE.md): a bar on top, the current tab, the tabs at the
       bottom. The match modal and the toasts are the site's own. -->
  <v-app>
    <div class="shell">
      <header class="shell-bar">
        <img src="~/assets/image/Logo-Branca.png" alt="BRjogando" class="shell-logo" />
      </header>
      <p v-if="!online" class="shell-offline" role="status">{{ $t("app.offline") }}</p>
      <main class="shell-main">
        <NuxtPage keepalive />
      </main>
      <nav class="shell-tabs" :aria-label="$t('app.tabs')">
        <NuxtLink v-for="tab in TABS" :key="tab.to" :to="tab.to" class="shell-tab" active-class="" exact-active-class="" :class="{ 'is-on': route.path === tab.to }" :aria-current="route.path === tab.to ? 'page' : undefined" replace>
          <v-icon size="24" aria-hidden="true">{{ route.path === tab.to ? tab.iconOn : tab.icon }}</v-icon>
          {{ $t(tab.label) }}
        </NuxtLink>
      </nav>
    </div>
    <ModalsMatchModalHost />
    <SurfEventModalHost />
    <UfcEventModalHost />
    <AskOnSave />
    <AppToast />
  </v-app>
</template>

<script setup>
import { useGamesStore } from "~/stores/games";
import { startPush } from "./push";
import AskOnSave from "./components/AskOnSave.vue";
import "./style.scss";

const TABS = [
  { to: "/", label: "app.matches", icon: "mdi-sword-cross", iconOn: "mdi-sword-cross" },
  { to: "/salvos", label: "app.saved", icon: "mdi-bookmark-outline", iconOn: "mdi-bookmark" },
  { to: "/noticias", label: "app.news", icon: "mdi-newspaper-variant-outline", iconOn: "mdi-newspaper-variant" },
  { to: "/ajustes", label: "app.settings", icon: "mdi-cog-outline", iconOn: "mdi-cog" },
];

const route = useRoute();
const { locale } = useI18n();
useHead({ title: "BRjogando", htmlAttrs: { lang: locale } });
useDarkMode(); // applies the saved theme, or the phone's

// Notifications. One that arrives with the app open shows as a toast (Android; the iPhone shows its own).
const { show } = useToast();
const { open } = useMatchModal();
const { t } = useI18n();
startPush({
  onForeground({ title, body, data }) {
    const id = Number(data?.match);
    show([title, body].filter(Boolean).join(" · "), { icon: "mdi-bell-ring-outline", action: id > 0 ? { label: t("push.open"), run: () => open(id) } : undefined });
  },
});

// The lists belong to the whole app: every tab and the match modal use them. They refresh while the app is
// on screen, and at once when it comes back to it (stores/games.js).
const gamesStore = useGamesStore();
const { watchViewers } = useViewers();
const online = ref(true);
const stops = [];
function onConnection() {
  online.value = navigator.onLine;
  if (online.value) gamesStore.fetchAll();
}
onMounted(() => {
  onConnection();
  if (!online.value) gamesStore.fetchAll(); // fails at once, so the screen can say so
  stops.push(gamesStore.startLiveUpdates(), watchViewers());
  window.addEventListener("online", onConnection);
  window.addEventListener("offline", onConnection);
});
onBeforeUnmount(() => {
  stops.forEach((stop) => stop());
  window.removeEventListener("online", onConnection);
  window.removeEventListener("offline", onConnection);
});
</script>

<style lang="scss" scoped>
.shell {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
  background: var(--brj-cold-gray);
  font-family: var(--brj-font);
}

.shell-bar {
  position: sticky;
  top: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  height: 52px;
  padding: var(--safe-top) 16px 0;
  box-sizing: content-box;
  background: var(--brj-alt-blue);
}

.shell-logo {
  height: 30px;
}

.shell-offline {
  margin: 0;
  padding: 8px 16px;
  background: var(--brj-flag-yellow);
  color: var(--brj-alt-blue);
  font-size: 13px;
  font-weight: var(--brj-weight-bold);
}

.shell-main {
  flex: 1;
  min-width: 0;
  padding: 16px 16px calc(84px + var(--safe-bottom));
}

.shell-tabs {
  position: fixed;
  inset: auto 0 0;
  z-index: 5;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  padding-bottom: var(--safe-bottom);
  border-top: 1px solid rgb(4 12 45 / 12%);
  background: var(--brj-white);
}

.shell-tab {
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: center;
  justify-content: center;
  height: 58px;
  color: var(--brj-smoke);
  font-size: 11px;
  font-weight: var(--brj-weight-bold);
  text-decoration: none;

  &.is-on {
    color: var(--brj-flag-blue);
  }

  &:focus-visible {
    outline: 2px solid var(--brj-flag-blue);
    outline-offset: -4px;
  }
}

[data-theme="dark"] {
  .shell {
    background: var(--bg-primary);
  }

  .shell-tabs {
    border-color: rgb(255 255 255 / 10%);
    background: #0b1022;
  }

  .shell-tab {
    color: #9aa3bd;

    &.is-on {
      color: var(--brj-flag-yellow);
    }
  }
}
</style>
