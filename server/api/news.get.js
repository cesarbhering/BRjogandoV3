// Newest articles from the external news sites (server/news/sources.js).
// Answers right away from memory; ?wait=1 waits a few seconds for a refresh that is running,
// for a page whose server render happened before the first refresh finished.
import { getNews, waitForNews } from "../news/feed";

export default defineEventHandler(async (event) => {
  const { wait } = getQuery(event);
  const articles = wait ? await waitForNews() : getNews();
  setHeader(event, "cache-control", "public, max-age=300");
  return { articles };
});
