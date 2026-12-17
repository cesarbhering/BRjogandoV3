<!-- A UFC event: /ufc/<key> (Portuguese) or /en/ufc/<key>, e.g. /ufc/ufc-336. Rendered on the server for search engines
     and shared links; the content is UfcEventDetails, which a plain click elsewhere opens in a modal (useUfcModal).
     Data: /api/ufc/<key> (server/ufc/ufc.js). -->
<template>
  <UfcEventDetails :event="event" page />
</template>

<script setup>
import { ufcEventPath } from "#shared/utils/ufc";

const route = useRoute();
const { t } = useI18n();
const localePath = useLocalePath();
const { title, place, answer, watch: watchOn } = useUfcText();

const key = String(route.params.key);
const { data, error, refresh } = await useAsyncData(`ufc-${key}`, () => $fetch(`/api/ufc/${encodeURIComponent(key)}`));
if (!data.value) {
  const statusCode = error.value?.statusCode === 404 ? 404 : 503;
  throw createError({ statusCode, statusMessage: statusCode === 404 ? "Event not found" : "Could not load the event", fatal: true });
}
const event = shallowRef(data.value);
watch(data, (value) => value && (event.value = value)); // a failed refresh keeps what's on screen

let timer = null;
onMounted(() => (timer = setInterval(() => event.value.state === "live" && !document.hidden && refresh(), 60_000)));
onBeforeUnmount(() => clearInterval(timer));

const config = useRuntimeConfig();
const origin = (config.public.siteUrl || useRequestURL().origin).replace(/\/$/, "");
useSimplePageSeo({
  title: () => t("ufc.seoTitle", { title: title(event.value) }),
  description: () => answer(event.value).slice(0, 300),
});
useSeoMeta({ ogImage: `${origin}/og-home.png?v=2`, twitterCard: "summary_large_image" });
useHead({
  script: computed(() => {
    const e = event.value;
    const url = origin + localePath(ufcEventPath(e.key));
    const competitors = [...new Set(e.bouts.flatMap((bout) => bout.sides.map((side) => side.name)))].map((name) => ({ "@type": "Person", name }));
    return [
      {
        key: "ld-ufc",
        type: "application/ld+json",
        innerHTML: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "SportsEvent",
              name: title(e),
              description: answer(e),
              url,
              image: `${origin}/og-home.png`,
              sport: "Mixed Martial Arts",
              startDate: e.startsAt || e.date,
              eventStatus: "https://schema.org/EventScheduled",
              eventAttendanceMode: "https://schema.org/MixedEventAttendanceMode",
              location: [
                { "@type": "Place", name: e.venue || place(e) || "UFC", address: { "@type": "PostalAddress", ...(e.city ? { addressLocality: e.city } : {}), ...(e.country ? { addressCountry: e.country.slice(0, 2) } : {}) } },
                { "@type": "VirtualLocation", url: watchOn.value.url },
              ],
              organizer: { "@type": "Organization", name: "UFC", url: "https://www.ufc.com" },
              competitor: competitors,
              performer: competitors,
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: t("nav.home"), item: origin + localePath("/") },
                { "@type": "ListItem", position: 2, name: "UFC", item: origin + localePath("/ufc") },
                { "@type": "ListItem", position: 3, name: title(e), item: url },
              ],
            },
          ],
        }).replaceAll("<", "\\u003c"),
      },
    ];
  }),
});
</script>
