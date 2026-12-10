// Fills the news cache when the server starts, so the first visitors already see the articles.
import { refreshNews } from "../news/feed";

export default defineNitroPlugin(() => {
  refreshNews();
});
