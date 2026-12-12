// Phone app only: the language chosen in Settings, or the phone's the first time (Portuguese unless it's
// in English). The site uses the address instead.
export const APP_LOCALE_KEY = "brj-app-locale";

export default defineNuxtPlugin(async (nuxtApp) => {
  if (!isApp) return;
  let saved = null;
  try {
    saved = localStorage.getItem(APP_LOCALE_KEY);
  } catch {
    // Storage blocked: the phone's language.
  }
  const wanted = saved || (navigator.language?.toLowerCase().startsWith("en") ? "en" : "pt-BR");
  if (wanted !== nuxtApp.$i18n.locale.value) await nuxtApp.$i18n.setLocale(wanted);
});
