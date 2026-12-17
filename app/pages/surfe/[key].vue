<!-- A surf event: /surfe/<key> (Portuguese) or /en/surfe/<key> (English), e.g. /surfe/lexus-pipe-masters-2026 (option B,
     owner 2026-12-15). Rendered on the server for search engines and links shared; the content is SurfEventDetails, which
     the home page opens in a modal instead (useSurfModal: a plain click there, ctrl/cmd-click comes here).
     Data: /api/surf/<key> (server/surf/surf.js). -->
<template>
  <SurfEventDetails :event="event" page />
</template>

<script setup>
import { surfEventPath } from "#shared/utils/surf";
import { surfWatch } from "#shared/utils/surfWatch";

const route = useRoute();
const { t, locale } = useI18n();
const localePath = useLocalePath();
const surfAnswer = useSurfAnswer();

const key = String(route.params.key);
const { data, error, refresh } = await useAsyncData(`surf-${key}`, () => $fetch(`/api/surf/${encodeURIComponent(key)}`));
if (!data.value) {
  const statusCode = error.value?.statusCode === 404 ? 404 : 503;
  throw createError({ statusCode, statusMessage: statusCode === 404 ? "Event not found" : "Could not load the event", fatal: true });
}
const event = computed(() => data.value);

// Fresh heats every minute while the event is on.
let timer = null;
onMounted(() => (timer = setInterval(() => event.value.state === "live" && !document.hidden && refresh(), 60_000)));
onBeforeUnmount(() => clearInterval(timer));

// ---- Title and structured data -------------------------------------------------------------------
const answer = computed(() => surfAnswer(event.value));

const config = useRuntimeConfig();
const origin = (config.public.siteUrl || useRequestURL().origin).replace(/\/$/, "");
const year = computed(() => event.value.start.slice(0, 4));
useSimplePageSeo({
  title: () => t("surf.title", { name: event.value.name, year: year.value }),
  description: () => `${t("surf.description", { name: event.value.name, year: year.value })} ${answer.value}`.slice(0, 300),
});
useSeoMeta({ ogImage: `${origin}/og-home.png?v=2`, twitterCard: "summary_large_image" });
// Every field Google asks of an event (Search Console, 2026-12-15): dates, place, image, description, organizer, offers.
useHead({
  script: computed(() => [
    {
      key: "ld-surf",
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "SportsEvent",
            name: `${event.value.name} ${year.value}`,
            description: answer.value,
            url: origin + localePath(surfEventPath(event.value.key)),
            image: `${origin}/og-home.png`,
            sport: "Surfing",
            startDate: event.value.start,
            endDate: event.value.end,
            eventStatus: "https://schema.org/EventScheduled",
            eventAttendanceMode: "https://schema.org/MixedEventAttendanceMode",
            // At the beach and online ("mixed"), so both places.
            location: [
              { "@type": "Place", name: event.value.location, address: { "@type": "PostalAddress", addressLocality: event.value.location } },
              ...surfWatch(event.value, locale.value).slice(0, 1).map(({ url }) => ({ "@type": "VirtualLocation", url })),
            ],
            organizer: { "@type": "Organization", name: "World Surf League", url: "https://www.worldsurfleague.com" },
            offers: { "@type": "Offer", price: "0", priceCurrency: "BRL", availability: "https://schema.org/InStock", url: event.value.source || origin + localePath(surfEventPath(event.value.key)), validFrom: event.value.start },
            performer: event.value.brazilians.map((name) => ({ "@type": "Person", name, nationality: "BR" })),
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: t("nav.home"), item: origin + localePath("/") },
              { "@type": "ListItem", position: 2, name: event.value.name, item: origin + localePath(surfEventPath(event.value.key)) },
            ],
          },
        ],
      }).replaceAll("<", "\\u003c"),
    },
  ]),
});
</script>
