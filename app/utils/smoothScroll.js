// Animated page scroll with a speed we control (the browser's smooth scroll has a fixed speed).
//
// Duration grows with the square root of the distance, like Chrome's own smooth scroll,
// but takes about 1.67× as long (40% slower): ~790ms for 830px, ~1.4s for 3000px.
const SPEED = 26; // ms per √px
const MAX_DURATION = 1600;
// After arriving, keep the target in place while content above it is still loading.
const SETTLE_TIME = 5000;

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;

let cancelCurrent = null;

/**
 * @param {() => number} getTarget Returns the scroll position to reach. It is read every frame,
 *   so the scroll follows the target when the layout shifts (lists loading, images).
 */
function animateScroll(getTarget) {
  cancelCurrent?.();
  const clamp = (y) => Math.max(0, Math.min(y, maxScroll()));
  const start = window.scrollY;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const duration = reducedMotion ? 0 : Math.min(MAX_DURATION, SPEED * Math.sqrt(Math.abs(clamp(getTarget()) - start)));
  const startTime = performance.now();
  let frame = 0;
  let resizeObserver = null;
  let settleTimer = 0;

  // The user taking over (wheel, touch, keys) stops everything.
  const stop = () => {
    cancelAnimationFrame(frame);
    resizeObserver?.disconnect();
    clearTimeout(settleTimer);
    window.removeEventListener("wheel", stop);
    window.removeEventListener("touchstart", stop);
    window.removeEventListener("keydown", stop);
    if (cancelCurrent === stop) cancelCurrent = null;
  };
  window.addEventListener("wheel", stop, { passive: true });
  window.addEventListener("touchstart", stop, { passive: true });
  window.addEventListener("keydown", stop);
  cancelCurrent = stop;

  // "instant" so the html { scroll-behavior: smooth } rule doesn't animate each frame again.
  const jump = (y) => window.scrollTo({ top: y, behavior: "instant" });

  const settle = () => {
    resizeObserver = new ResizeObserver(() => {
      const target = clamp(getTarget());
      if (Math.abs(target - window.scrollY) > 2) jump(target);
    });
    resizeObserver.observe(document.body);
    settleTimer = setTimeout(stop, SETTLE_TIME);
  };

  const step = (now) => {
    const progress = duration ? Math.min(1, (now - startTime) / duration) : 1;
    const target = clamp(getTarget());
    jump(start + (target - start) * easeInOutCubic(progress));
    if (progress < 1) frame = requestAnimationFrame(step);
    else settle();
  };
  frame = requestAnimationFrame(step);
}

// Stops a running scroll, and its holding on to the target afterwards (SETTLE_TIME).
export const cancelSmoothScroll = () => cancelCurrent?.();

export const smoothScrollTo = (top) => animateScroll(() => top);

// Scrolls so the element sits `offset` px below the top (sections use scroll-margin-top to clear the header).
export const smoothScrollToElement = (el, offset = 0) =>
  animateScroll(() => (el.isConnected ? el.getBoundingClientRect().top + window.scrollY - offset : window.scrollY));
