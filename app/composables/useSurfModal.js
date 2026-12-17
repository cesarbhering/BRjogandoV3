// Opens a surf event in a modal over the page (owner, 2026-12-15), as useMatchModal does for matches: the event lives in
// the URL as ?surfe=<key>, so a link opens the page with it open and the back button closes it. The strip, the cards
// and the agenda entries are links to the event's page (/surfe/<key>), for crawlers and new tabs; a plain click
// opens the modal instead. Rendered once by components/surf/EventModalHost.vue (default layout).
import { surfEventPath } from "#shared/utils/surf";

const KEY = /^[a-z0-9-]{3,120}$/;

export function useSurfModal() {
  const route = useRoute();
  const router = useRouter();
  const localePath = useLocalePath();

  const openKey = computed(() => (KEY.test(String(route.query.surfe || "")) ? String(route.query.surfe) : null));
  const surfPath = (key) => localePath(surfEventPath(key));

  function open(key) {
    router.push({ query: { ...route.query, surfe: key }, hash: route.hash });
  }

  // ctrl/cmd/shift/middle-click keep the link's own behaviour (the page, in a new tab or window).
  function openFromLink(event, key) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    open(key);
  }

  // Back when the previous entry is this page without the modal (the usual case after open()); otherwise drop ?surfe.
  function close() {
    if (!openKey.value) return;
    const query = { ...route.query };
    delete query.surfe;
    const target = { query, hash: route.hash };
    const back = import.meta.client ? window.history.state?.back : null;
    if (back && back === router.resolve(target).fullPath) router.back();
    else router.replace(target);
  }

  return { openKey, surfPath, open, openFromLink, close };
}
