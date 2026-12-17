// /llms.txt, for AI assistants (the text and its rules: server/seo/llms.js). From memory, never a request to
// PandaScore, WSL, Wikipedia or UFCalendar.
import { getList } from "../live/matches";
import { surfOverview } from "../surf/surf";
import { ufcOverview } from "../ufc/ufc";
import { llmsText } from "../seo/llms";

export default defineEventHandler((event) => {
  const origin = (useRuntimeConfig(event).public.siteUrl || getRequestURL(event).origin).replace(/\/$/, "");
  const { live, upcoming } = surfOverview();
  setHeader(event, "content-type", "text/plain; charset=utf-8");
  setHeader(event, "cache-control", "public, max-age=300");
  setHeader(event, "x-robots-tag", "noindex"); // for assistants to read, not a search result of its own
  return llmsText({ origin, running: getList("running"), upcoming: getList("upcoming"), surf: [...live, ...upcoming], ufc: ufcOverview().upcoming });
});
