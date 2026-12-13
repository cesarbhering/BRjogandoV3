// How predictions are split, for match cards: only matches with enough picks have one (PUBLIC_OVER). Asked of our
// server once a minute while a card is on screen, like the viewer counts (useViewers), and empty until the first
// answer, so the server's HTML and the browser's first render agree. Never in the phone app, which has no predictions yet.
import { PUBLIC_OVER, splitOf } from "#shared/utils/predictions";

const EVERY_MS = 60_000;
let users = 0;
let timer = null;

export function usePickSplits() {
  const { t } = useI18n();
  const splits = useState("pick-splits", () => ({})); // match id -> { <opponent id>: n }
  const { states } = usePredictions(); // fresher, for a match this visitor just picked or opened

  async function load() {
    try {
      splits.value = (await $fetch("/api/predictions/splits")).splits || {};
    } catch {
      // keep the last ones
    }
  }

  if (!isApp) {
    onMounted(() => {
      users++;
      if (users > 1) return;
      load();
      timer = setInterval(() => !document.hidden && load(), EVERY_MS);
    });
    onBeforeUnmount(() => {
      users--;
      if (users === 0) clearInterval(timer);
    });
  }

  /** { total, percents } of a match, or null when it has too few picks. */
  function pickSplit(match) {
    const split = splitOf(states.value[match?.id]?.counts || splits.value[match?.id], match);
    return split && split.total > PUBLIC_OVER ? split : null;
  }

  /** For screen readers, after a card's own label: ". Predictions: FURIA 62%, NAVI 38%." */
  function pickSplitLabel(match) {
    const split = pickSplit(match);
    if (!split) return "";
    const [a, b] = match.opponents.map((o) => o.opponent.name);
    return `. ${t("predictions.splitLabel", { a, b, pa: split.percents[0], pb: split.percents[1] })}`;
  }

  return { pickSplit, pickSplitLabel };
}
