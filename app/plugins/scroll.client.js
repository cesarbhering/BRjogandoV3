// Route scrolling: wraps Nuxt's scrollBehavior (nuxt.config sets scrollBehaviorType: "smooth")
// so animated scrolls run at our own speed (utils/smoothScroll.js), and so opening or closing
// the match modal (?match=<id>), or resetting the filters, never moves the page.
import { smoothScrollToElement } from "~/utils/smoothScroll";
// Nuxt's router re-reads scrollBehavior from this object after the first navigation, so the
// wrapper has to live here as well as on router.options.
import routerOptions from "#build/router.options.mjs";

const onlyMatchChanged = (to, from) => {
  if (to.path !== from.path || to.hash !== from.hash) return false;
  const keys = new Set([...Object.keys(to.query), ...Object.keys(from.query)]);
  keys.delete("match");
  return [...keys].every((key) => String(to.query[key]) === String(from.query[key]));
};

export default defineNuxtPlugin((nuxtApp) => {
  const router = nuxtApp.$router;
  const nuxtScrollBehavior = routerOptions.scrollBehavior;
  if (!nuxtScrollBehavior || nuxtScrollBehavior.wrapped) return;

  const scrollBehavior = async (to, from, savedPosition) => {
    if (onlyMatchChanged(to, from) && to.query.match !== from.query.match) return false;

    // Asked for by the navigation itself (router.replace({ state: { keepScroll: true } })).
    if (!savedPosition && window.history.state?.keepScroll) return false;

    const position = await nuxtScrollBehavior(to, from, savedPosition);
    if (position?.el && position.behavior === "smooth") {
      const el = typeof position.el === "string" ? document.querySelector(position.el) : position.el;
      if (el) {
        smoothScrollToElement(el, position.top || 0);
        return false;
      }
    }
    return position;
  };
  scrollBehavior.wrapped = true;
  routerOptions.scrollBehavior = scrollBehavior;
  router.options.scrollBehavior = scrollBehavior;
});
