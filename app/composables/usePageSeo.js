// Title, description and share tags (Open Graph, X cards) of the home page, or of a match when the
// URL has ?match=<id>. Links shared as /partida/<id> redirect there (pages/partida/[id].vue), so
// WhatsApp, X, Discord and co. read the match's tags and its image (/og/match/<id>.png, drawn by
// server/og/render.js).
//
// Crawlers don't run JavaScript: the tags must come with the server-rendered HTML. On the server the
// match lists aren't loaded yet, so the linked match is fetched once (from memory or a cached
// PandaScore call) and handed to the client in the payload; after that the store's copy is used, so
// the tab title follows whichever match is open.
//
// Language of the tags: the preview is fetched by the app's servers (WhatsApp, X, Discord), not by
// the person who will read it. Those requests carry no cookie, and their IP is a data centre's, so
// neither the reader's system language nor geolocation is available. What we know is the sharer's
// language, which the share button puts in the link (?lang=pt-BR). Order: ?lang, the visitor's own
// saved choice, the request's Accept-Language (some bots send one), English.
import { LOCALE_COOKIE } from "~/composables/useLocaleSwitch";

const BRT = "America/Sao_Paulo";
const LOCALES = ["en", "pt-BR"];

export function usePageSeo() {
  const { t, locale } = useI18n();
  const route = useRoute();
  const config = useRuntimeConfig();
  // Absolute URLs are required by the share tags. NUXT_PUBLIC_SITE_URL in production (behind a proxy
  // the request may look like http://localhost); the request's own origin otherwise.
  const origin = (config.public.siteUrl || useRequestURL().origin).replace(/\/$/, "");
  const { current } = useMatchModal();
  const saved = useCookie(LOCALE_COOKIE).value;
  const acceptLanguage = import.meta.server ? useRequestHeaders(["accept-language"])["accept-language"] || "" : "";

  // Decided on the server and kept for the client (useState), then follows the visitor's switch.
  const tagLocale = useState("seo-tag-locale", () => {
    if (LOCALES.includes(route.query.lang)) return route.query.lang;
    if (LOCALES.includes(saved)) return saved;
    return /^\s*pt\b/i.test(acceptLanguage) ? "pt-BR" : "en";
  });
  watch(locale, (value) => (tagLocale.value = value));
  const isPt = computed(() => tagLocale.value === "pt-BR");

  const matchId = computed(() => {
    const id = Number(route.query.match);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  });

  // Not awaited here: every Nuxt composable must run before the first await (after it, Nuxt's
  // context is gone). The caller awaits the returned promise instead.
  const linkedRequest = useAsyncData("seo-linked-match", () =>
    matchId.value ? $fetch(`/api/matches/${matchId.value}`).then((r) => r.data).catch(() => null) : Promise.resolve(null)
  );
  const linked = linkedRequest.data;

  const match = computed(() => {
    if (!matchId.value) return null;
    if (current.value?.match?.id === matchId.value) return current.value.match;
    return linked.value?.id === matchId.value ? linked.value : null;
  });

  const title = computed(() => {
    const m = match.value;
    if (!m) return "BRjogando";
    const names = (m.opponents || []).map((o) => o?.opponent?.acronym || o?.opponent?.name).filter(Boolean);
    const versus = names.length === 2 ? `${names[0]} vs ${names[1]}` : m.name;
    return `${versus} · ${m.league?.name || "BRjogando"} | BRjogando`;
  });

  const description = computed(() => {
    const m = match.value;
    if (!m) return t("seo.description", {}, { locale: tagLocale.value });
    const event = [m.serie?.full_name || m.serie?.name, m.tournament?.name].filter(Boolean).join(" · ");
    const date = m.begin_at || m.scheduled_at;
    const when = date
      ? new Intl.DateTimeFormat(tagLocale.value, { timeZone: BRT, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(date))
      : "";
    const key = m.status === "running" ? "seo.matchLive" : m.status === "finished" ? "seo.matchFinished" : "seo.matchUpcoming";
    return t(key, { event, when }, { locale: tagLocale.value });
  });

  // The match's image URL changes with the match (?v=), so a crawler that cached the old score
  // fetches the new one.
  const image = computed(() => {
    const m = match.value;
    // Bump ?v= when public/og-home.png changes: apps cache previews by image URL.
    if (!m) return `${origin}/og-home.png?v=2`;
    const params = new URLSearchParams({ v: String(Math.floor(Date.parse(m.modified_at || 0) / 1000) || 0) });
    if (isPt.value) params.set("lang", "pt-BR");
    return `${origin}/og/match/${m.id}.png?${params}`;
  });
  // The link keeps the language, so an app re-reading it gets the same preview.
  const langQuery = computed(() => (isPt.value ? "?lang=pt-BR" : ""));
  const url = computed(() => (match.value ? `${origin}/partida/${match.value.id}${langQuery.value}` : `${origin}/${langQuery.value}`));

  useSeoMeta({
    title,
    description,
    ogType: "website",
    ogSiteName: "BRjogando",
    ogTitle: title,
    ogDescription: description,
    ogUrl: url,
    ogImage: image,
    ogImageWidth: 1200,
    ogImageHeight: 630,
    ogImageAlt: title,
    ogLocale: () => (isPt.value ? "pt_BR" : "en_US"),
    twitterCard: "summary_large_image",
    twitterTitle: title,
    twitterDescription: description,
    twitterImage: image,
  });
  useHead({ link: [{ rel: "canonical", href: url }] });

  // Resolves once the linked match is known, so the server renders its tags.
  return linkedRequest.then(() => {});
}
