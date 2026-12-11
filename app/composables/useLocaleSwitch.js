export const LOCALE_COOKIE = "brjogando-locale";
// Where the choice was kept before server rendering; plugins/locale.js moves it to the cookie.
export const LOCALE_STORAGE_KEY = "brjogando-locale";

/**
 * Toggles between English (default) and Brazilian Portuguese and remembers the choice.
 */
export const useLocaleSwitch = () => {
  const { locale, setLocale } = useI18n();
  const cookie = useCookie(LOCALE_COOKIE, { maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });

  const nextLocale = computed(() => (locale.value === "en" ? "pt-BR" : "en"));
  const nextLocaleLabel = computed(() => (nextLocale.value === "en" ? "EN" : "PT"));

  const toggleLocale = async () => {
    const code = nextLocale.value;
    await setLocale(code);
    cookie.value = code;
  };

  return { locale, nextLocaleLabel, toggleLocale };
};
