import { LOCALE_COOKIE } from "~/composables/useLocaleSwitch";

// A visitor who picked a language with the header switch gets it on every first load: opening
// brjogando.com.br with English chosen goes to /en/, and a Portuguese link opens in English.
//
// Only the explicit choice counts (the cookie), never Accept-Language, so crawlers (no cookies) always
// get the page they asked for. Only on the server's first render: after that, the visitor moves
// between languages with the switch, which updates the cookie as it goes.
const EN_PREFIX = /^\/en(?=\/|$|\?|#)/;

export default defineNuxtRouteMiddleware((to) => {
  if (import.meta.client) return;
  const wanted = useCookie(LOCALE_COOKIE).value;
  if (wanted !== "en" && wanted !== "pt-BR") return;

  const isEnglish = EN_PREFIX.test(to.fullPath);
  if (wanted === "en" && !isEnglish) {
    // "/", "/?match=1" → "/en", "/en?match=1" (no slash after /en, like the canonical address).
    const rest = to.path === "/" ? to.fullPath.slice(1) : to.fullPath;
    return navigateTo(`/en${rest}`, { redirectCode: 302 });
  }
  if (wanted === "pt-BR" && isEnglish) {
    const path = to.fullPath.replace(EN_PREFIX, "");
    return navigateTo(path.startsWith("/") ? path : `/${path}`, { redirectCode: 302 });
  }
});
