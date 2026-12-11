// Title, description and indexing of the plain pages (institutional/*). The home page and matches
// use usePageSeo instead. The title is the page's own name; app.vue appends "· BRjogando".
//
// Pages that only say "Coming soon" are noindex: thin pages count against the whole site, and they
// stay out of the sitemap (server/routes/sitemap.xml.js). Drop `noindex` when a page gets content,
// and add it to the sitemap then.
export function useSimplePageSeo({ title, description, noindex = false }) {
  useSeoMeta({
    title,
    description,
    ogTitle: () => `${toValue(title)} · BRjogando`,
    ogDescription: description,
    robots: noindex ? "noindex, follow" : undefined,
  });
}
