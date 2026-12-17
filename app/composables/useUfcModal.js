// Opens a UFC event in a modal over the page, as useSurfModal does for surf: ?ufc=<key> in the URL, so a link opens
// the page with it open and Back closes it. The strip and the lists are links to /ufc/<key>; a plain click opens the
// modal instead. Rendered once by components/ufc/EventModalHost.vue (default layout).
// bout: the one to put on the scoreboard (a chip of the strip), only for this opening.
import { ufcEventPath } from "#shared/utils/ufc";

const KEY = /^[a-z0-9-]{3,80}$/;

export function useUfcModal() {
  const route = useRoute();
  const router = useRouter();
  const localePath = useLocalePath();
  const bout = useState("ufc-bout", () => null);

  const openKey = computed(() => (KEY.test(String(route.query.ufc || "")) ? String(route.query.ufc) : null));
  const ufcPath = (key) => localePath(ufcEventPath(key));

  function open(key, boutId = null) {
    bout.value = boutId;
    router.push({ query: { ...route.query, ufc: key }, hash: route.hash });
  }

  // ctrl/cmd/shift/middle-click keep the link's own behaviour (the page, in a new tab or window).
  function openFromLink(event, key, boutId = null) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    open(key, boutId);
  }

  // Back when the previous entry is this page without the modal; otherwise drop ?ufc.
  function close() {
    if (!openKey.value) return;
    const query = { ...route.query };
    delete query.ufc;
    const target = { query, hash: route.hash };
    const back = import.meta.client ? window.history.state?.back : null;
    if (back && back === router.resolve(target).fullPath) router.back();
    else router.replace(target);
  }

  return { openKey, bout, ufcPath, open, openFromLink, close };
}
