// The visitor's explicit language choice, read by middleware/locale-preference.global.js.
export const LOCALE_COOKIE = "brjogando-locale";
const COOKIE_OPTIONS = { maxAge: 60 * 60 * 24 * 365, sameSite: "lax" };

/**
 * The header's language switch: a real link to the same page in the other language (Portuguese at
 * "/", English at "/en/…"), so crawlers find both versions. Clicking it also remembers the choice.
 */
export const useLocaleSwitch = () => {
  const { locale } = useI18n();
  const switchLocalePath = useSwitchLocalePath();
  const route = useRoute();
  const cookie = useCookie(LOCALE_COOKIE, COOKIE_OPTIONS);

  const nextLocale = computed(() => (locale.value === "en" ? "pt-BR" : "en"));
  const nextLocaleLabel = computed(() => (nextLocale.value === "en" ? "EN" : "PT"));
  // Keeps the query (an open match, the game filter) and the hash.
  const nextLocalePath = computed(() => {
    const path = switchLocalePath(nextLocale.value) || "/";
    return path.includes("#") || !route.hash ? path : `${path}${route.hash}`;
  });

  const rememberLocale = () => {
    cookie.value = nextLocale.value;
  };

  return { locale, nextLocaleLabel, nextLocalePath, rememberLocale };
};
