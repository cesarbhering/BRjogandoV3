// Title, description, share tags (Open Graph, X cards) and structured data of the home page, or of a
// match: on its own page (/partida/<id>, pages/partida/[id].vue, which passes matchId) or on the home
// page with ?match=<id> (the modal opened in place; canonical to the match's page). WhatsApp, X,
// Discord and co. read the match's tags and its image (/og/match/<id>.png, server/og/render.js).
//
// Crawlers don't run JavaScript: the tags must come with the server-rendered HTML. On the server the
// match lists aren't loaded yet, so the linked match is fetched once (from memory or a cached
// PandaScore call) and handed to the client in the payload; after that the store's copy is used, so
// the tab title follows whichever match is open.
//
// Language of the tags: the address's (Portuguese at "/", English at "/en/…"). The share button
// copies the link in the sharer's language, so the preview WhatsApp, X or Discord builds from it
// (their servers send no cookie and run no JavaScript) is in that language too.
const BRT = "America/Sao_Paulo";

// options.matchId: a getter for the match's id; defaults to ?match= in the URL.
import { gamePagePath } from "#shared/utils/games";

export function usePageSeo(options = {}) {
  const { t, locale } = useI18n();
  const route = useRoute();
  const config = useRuntimeConfig();
  // Absolute URLs are required by the share tags. NUXT_PUBLIC_SITE_URL in production (behind a proxy
  // the request may look like http://localhost); the request's own origin otherwise.
  const origin = (config.public.siteUrl || useRequestURL().origin).replace(/\/$/, "");
  const { current } = useMatchModal();
  const localePath = useLocalePath();
  const tagLocale = locale;
  const isPt = computed(() => locale.value === "pt-BR");

  const matchId = computed(() => {
    const id = Number(options.matchId ? options.matchId() : route.query.match);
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
    if (!m) return t("seo.homeTitle", {}, { locale: tagLocale.value });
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
  // A match's address is its short link in this language (/partida/<id>, /en/partida/<id>).
  const pathIn = (code) => localePath(match.value ? `/partida/${match.value.id}` : "/", code);
  const url = computed(() => origin + pathIn(locale.value));
  // Canonical and hreflang: the same page in each language (app.vue gives every other page its own).
  useAlternateLinks(() => ({ "pt-BR": pathIn("pt-BR"), en: pathIn("en") }));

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
    ogLocaleAlternate: () => (isPt.value ? "en_US" : "pt_BR"),
    twitterCard: "summary_large_image",
    twitterTitle: title,
    twitterDescription: description,
    twitterImage: image,
  });

  // Structured data. Home page: who publishes the site (Organization, with the logo search engines
  // may show) and the site itself (WebSite, which gives Google the site name in results).
  // A match: the event (SportsEvent) and where it sits on the site (BreadcrumbList).
  useHead({
    script: computed(() =>
      match.value
        ? [{ key: "ld-match", type: "application/ld+json", innerHTML: JSON.stringify(matchJsonLd(match.value, { origin, url: url.value, image: image.value, description: description.value, home: origin + localePath("/"), homeName: t("nav.home"), locale: locale.value, gamePage: gamePagePath(match.value.videogame?.slug) && origin + localePath(gamePagePath(match.value.videogame?.slug)) })) }]
        : [
            {
              key: "ld-home",
              type: "application/ld+json",
              innerHTML: JSON.stringify({
                "@context": "https://schema.org",
                "@graph": [
                  {
                    "@type": "Organization",
                    "@id": `${origin}/#organization`,
                    name: "BRjogando",
                    url: `${origin}/`,
                    // Square, on white (public/logo.svg rendered at 512 px): what Google shows next to results.
                    logo: `${origin}/logo-512.png`,
                  },
                  {
                    "@type": "WebSite",
                    "@id": `${origin}/#website`,
                    name: "BRjogando",
                    alternateName: "BR Jogando",
                    url: `${origin}/`,
                    description: description.value,
                    inLanguage: isPt.value ? "pt-BR" : "en",
                    publisher: { "@id": `${origin}/#organization` },
                  },
                ],
              }),
            },
          ]
    ),
  });

  // Resolves once the linked match is known, so the server renders its tags. Gives the match (a
  // computed: the store's copy once loaded) to pages that show it.
  return linkedRequest.then(() => ({ match }));
}

// schema.org SportsEvent for a PandaScore match. Online events get a VirtualLocation (the main stream,
// or our page); LAN events the host country, the only place PandaScore gives (no city or venue).
// gamePage: the absolute address of the match's game page (pages/jogos/[game].vue), when it has one.
//
// Google checks every Event in the page, the tournament (superEvent) too: each needs startDate and location, and
// image, endDate, description, organizer and offers are recommended (Search Console, 2026-12-15). So the tournament
// has all of it or isn't there, and a match without a date has no event, only its breadcrumbs.
function matchJsonLd(m, { origin, url, image, description, home, homeName, locale, gamePage }) {
  const teams = (m.opponents || []).map((o) => o?.opponent).filter(Boolean);
  const stream = (m.streams_list || []).find((s) => s.main) || (m.streams_list || [])[0];
  const online = !m.tournament?.type || m.tournament.type === "online";
  const country = m.tournament?.country;
  const players = m.opponents?.[0]?.type === "Player";
  const name = teams.length === 2 ? `${teams[0].name} vs ${teams[1].name}` : m.name;
  const start = m.begin_at || m.scheduled_at;
  const where = {
    eventAttendanceMode: online ? "https://schema.org/OnlineEventAttendanceMode" : "https://schema.org/MixedEventAttendanceMode",
    location: online || !country
      ? { "@type": "VirtualLocation", url: stream?.raw_url || url }
      : [{ "@type": "Place", name: m.tournament?.name || m.league?.name, address: { "@type": "PostalAddress", addressCountry: country } }, ...(stream ? [{ "@type": "VirtualLocation", url: stream.raw_url }] : [])],
  };
  const organizer = { "@type": "Organization", name: m.league?.name || "PandaScore", ...(m.league?.url ? { url: m.league.url } : {}) };
  // Watching is free: the streams are open to anyone.
  const offers = { "@type": "Offer", price: "0", priceCurrency: "BRL", availability: "https://schema.org/InStock", url: stream?.raw_url || url, ...(start ? { validFrom: start } : {}) };
  // One-on-one games (StarCraft) have players, not teams; a Person has an image, a team a logo.
  const competitors = teams.map((team) =>
    players
      ? { "@type": "Person", name: team.name, ...(team.image_url ? { image: team.image_url } : {}) }
      : { "@type": "SportsTeam", name: team.name, ...(team.image_url ? { logo: team.image_url } : {}) }
  );
  const status = m.status === "canceled" ? "https://schema.org/EventCancelled" : "https://schema.org/EventScheduled";

  // The tournament: the series' dates, else the stage's.
  const parent = [m.serie, m.tournament].find((p) => p?.begin_at);
  const parentName = [m.league?.name, m.serie?.full_name || m.serie?.name, m.tournament?.name].filter(Boolean).join(" · ");
  const superEvent = parent && parentName
    ? {
        "@type": "SportsEvent",
        name: parentName,
        description: parentName,
        url: gamePage || url,
        image: m.league?.image_url || image,
        sport: m.videogame?.name,
        startDate: parent.begin_at,
        ...(parent.end_at ? { endDate: parent.end_at } : {}),
        eventStatus: "https://schema.org/EventScheduled",
        ...where,
        organizer,
        offers: { ...offers, validFrom: parent.begin_at },
      }
    : null;

  const event = start && {
    "@type": "SportsEvent",
    "@id": `${url}#event`,
    name,
    description,
    url,
    image,
    inLanguage: locale,
    sport: m.videogame?.name,
    startDate: start,
    ...(m.end_at ? { endDate: m.end_at } : {}),
    eventStatus: status,
    ...where,
    competitor: competitors,
    performer: competitors,
    organizer,
    offers,
    ...(superEvent ? { superEvent } : {}),
  };
  const breadcrumbs = {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: homeName, item: home },
      ...(gamePage ? [{ "@type": "ListItem", position: 2, name: m.videogame?.name, item: gamePage }] : []),
      { "@type": "ListItem", position: gamePage ? 3 : 2, name, item: url },
    ],
  };
  return { "@context": "https://schema.org", "@graph": [event, breadcrumbs].filter(Boolean) };
}
