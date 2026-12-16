const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const START = .98;
const END = .24;

/** Scroll-linked progress: the artwork settles before it reaches mid-screen. */
export function comicProgress(stageTop: number, viewportHeight: number): number {
  if (!Number.isFinite(stageTop) || !Number.isFinite(viewportHeight) || viewportHeight <= 0) return 1;
  const value = (viewportHeight * START - stageTop) / (viewportHeight * (START - END));
  return Math.round(Math.max(0, Math.min(1, value)) * 10000) / 10000;
}

export function showStaticComic(node: HTMLElement) {
  node.style.setProperty("--comic-progress", "1");
  node.dataset.reveal = "static";
}

/**
 * Write only decorative CSS state, with no React render per frame. The IO
 * supplies the near-viewport zone; a cached document position also catches
 * a giant scroll/anchor jump that skips this zone altogether.
 */
function attachComicMotion(node: HTMLElement, startPending: boolean): () => void {
  let stopped = false;
  let nearby = false;
  let ready = false;
  let frame: number | null = null;
  let documentTop: number | null = null;
  let progress = -1;
  const images = [...node.querySelectorAll<HTMLImageElement>("img")];

  const write = (value: number) => {
    if (progress === value) return;
    progress = value;
    node.style.setProperty("--comic-progress", String(value));
    node.dataset.reveal = value === 0 ? "pending" : value === 1 ? "entered" : "scrubbing";
  };

  const onLoad = () => {
    if (images.every((image) => image.complete && image.naturalWidth > 0)) {
      ready = true;
      schedule();
    }
  };
  const measure = () => {
    frame = null;
    if (stopped) return;
    const top = node.getBoundingClientRect().top;
    documentTop = top + window.scrollY;
    if (!ready) ready = images.every((image) => image.complete && image.naturalWidth > 0);
    if (ready) {
      images.forEach((image) => image.removeEventListener("load", onLoad));
      write(comicProgress(top, window.innerHeight));
    }
  };
  function schedule() {
    if (!stopped && frame === null) frame = requestAnimationFrame(measure);
  }

  const onScroll = () => {
    if (!ready) return;
    // Far away, avoid layout reads/RAF while the nearest endpoint is unchanged.
    // A skipped intersection still updates when the estimated progress changes.
    if (nearby || documentTop === null || comicProgress(documentTop - window.scrollY, window.innerHeight) !== progress) {
      schedule();
    }
  };
  const observer = new IntersectionObserver((entries) => {
    if (stopped) return;
    const entry = entries.at(-1);
    if (!entry) return;
    nearby = entry.isIntersecting;
    schedule();
  }, { rootMargin: "100% 0px", threshold: 0 });

  // Layout changes (for example, opening a preceding project disclosure)
  // can move a scene without a window resize, scroll, or IO threshold crossing.
  // Reuse the same one-shot RAF; transforms and opacity never resize the stage.
  const layoutObserver = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
  layoutObserver?.observe(node.closest("main") ?? document.body);
  layoutObserver?.observe(node);

  const stop = () => {
    if (stopped) return;
    stopped = true;
    observer.disconnect();
    layoutObserver?.disconnect();
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", schedule);
    images.forEach((image) => image.removeEventListener("load", onLoad));
  };

  // Initially reveal the composition from its pending pose. When returning
  // from reduced motion, keep the complete artwork until fresh geometry is
  // measured so that it does not briefly disappear.
  if (startPending) write(0);
  images.forEach((image) => image.addEventListener("load", onLoad));
  observer.observe(node);
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  // Handles current viewport, including restored scroll/deep links, before
  // waiting for the first observer notification.
  schedule();
  return stop;
}

/** Keep preference monitoring alive while the decorative observers are paused. */
export function observeComicScroll(node: HTMLElement): (() => void) | undefined {
  const media = typeof window.matchMedia === "function" ? window.matchMedia(REDUCED_MOTION) : null;
  if (!media || typeof IntersectionObserver === "undefined") {
    showStaticComic(node);
    return;
  }

  let detach: (() => void) | undefined;
  let startPending = !media.matches;

  const syncMotion = () => {
    if (media.matches) {
      detach?.();
      detach = undefined;
      startPending = false;
      showStaticComic(node);
    } else if (!detach) {
      detach = attachComicMotion(node, startPending);
      startPending = false;
    }
  };

  media.addEventListener("change", syncMotion);
  syncMotion();

  return () => {
    media.removeEventListener("change", syncMotion);
    detach?.();
    showStaticComic(node);
  };
}
