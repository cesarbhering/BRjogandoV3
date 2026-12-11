import { LOCALE_COOKIE, LOCALE_STORAGE_KEY } from "~/composables/useLocaleSwitch";

// Restores the language the visitor picked before. English stays the default.
// The choice lives in a cookie so the server renders the page in that language too.
export default defineNuxtPlugin(async (nuxtApp) => {
  const i18n = nuxtApp.$i18n;
  const cookie = useCookie(LOCALE_COOKIE, { maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  let saved = cookie.value;

  // Visitors from before server rendering have the choice in localStorage only: move it over.
  // That first visit renders in English on the server, then switches.
  if (!saved && import.meta.client) {
    try {
      saved = localStorage.getItem(LOCALE_STORAGE_KEY);
      if (saved) cookie.value = saved;
    } catch (e) {
      // Storage can be unavailable (private mode).
    }
  }

  if (saved && saved !== i18n.locale.value && i18n.localeCodes.value.includes(saved)) {
    await i18n.setLocale(saved);
  }
});
