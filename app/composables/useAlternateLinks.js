// Canonical and hreflang links: the page's own address in its language, and the same page in
// Portuguese (the default, also x-default) and English. Search engines need absolute URLs and links
// that point both ways, which they do because every page renders the same set.
//
// app.vue calls it for every page with the current path in each language; a page whose address
// differs from its path (a match: /partida/<id>) calls it again and its links replace those (same keys).
//
// `paths` returns { "pt-BR": "/…", en: "/en/…" }.
export function useAlternateLinks(paths) {
  const { locale } = useI18n();
  const config = useRuntimeConfig();
  const origin = (config.public.siteUrl || useRequestURL().origin).replace(/\/$/, "");

  useHead({
    link: computed(() => {
      const { "pt-BR": pt, en } = toValue(paths);
      return [
        { key: "canonical", rel: "canonical", href: origin + (locale.value === "en" ? en : pt) },
        { key: "hreflang-pt-BR", rel: "alternate", hreflang: "pt-BR", href: origin + pt },
        { key: "hreflang-en", rel: "alternate", hreflang: "en", href: origin + en },
        { key: "hreflang-x-default", rel: "alternate", hreflang: "x-default", href: origin + pt },
      ];
    }),
  });
}
