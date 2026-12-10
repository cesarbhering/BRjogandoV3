// External news sites shown in the home page's news section ("Últimas novidades").
// server/news/feed.js reads each sitemap, keeps the newest articles and fills any missing
// headline or image from the article page itself.
//
// How each site is built (checked December 2026), so the fields are easy to find again:
//
// Mais Esports — https://maisesports.com.br/sitemaps/news-sitemap.xml
//   A Google News sitemap, newest first, a few dozen entries. Each <url> already has everything:
//     <loc>                                 article link
//     <news:news><news:publication_date>    date
//     <news:news><news:title>               headline (CDATA)
//     <image:image><image:loc>              image
//   Article page: <meta property="og:title">, <meta property="og:image">, a single <h1>.
//   Icon: /icon0.svg, /favicon.ico, /apple-icon.png (180x180).
//
// Dust2 Brasil — https://www.dust2.com.br/sitemap_news.xml
//   A Google News sitemap, newest first, ~25 entries (Counter-Strike news). Each <url> has <loc>,
//   <news:publication_date> and <news:title>, but the title ends in " | Dust2.com.br" and there
//   is no image, so the image comes from the article page:
//     <meta property="og:image">            image (HLTV's image CDN)
//     <meta property="og:title">            headline without the site suffix (also the <h1 class="headline">)
//   No article:published_time on the page; the sitemap's date is used.
//   Icon: /dust2/img/static/favicon/br/apple-touch-icon.png (180x180).
//
// (Esports.net BR, https://www.esports.net/br/post-sitemap.xml, was used before; it stopped
// publishing in November 2025.)
//
// Fields:
//   id        stable key, also used in article ids
//   name      shown as the icon's label
//   home      site home page
//   sitemap   sitemap URL
//   icon      small square icon shown on the card
//   include   optional: only links matching it count as news
//   titleSuffix optional: text removed from the end of the sitemap's titles
//   limit     how many articles to show from this site

export const NEWS_SOURCES = [
  {
    id: "maisesports",
    name: "Mais Esports",
    home: "https://maisesports.com.br",
    sitemap: "https://maisesports.com.br/sitemaps/news-sitemap.xml",
    icon: "https://maisesports.com.br/apple-icon.png",
    limit: 2,
  },
  {
    id: "dust2",
    name: "Dust2 Brasil",
    home: "https://www.dust2.com.br",
    sitemap: "https://www.dust2.com.br/sitemap_news.xml",
    icon: "https://www.dust2.com.br/dust2/img/static/favicon/br/apple-touch-icon.png",
    titleSuffix: / \| Dust2\.com\.br$/,
    limit: 2,
  },
];
