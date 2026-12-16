const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

interface SectionDepth {
  readonly section: HTMLElement;
  readonly roots: HTMLElement[];
  hasChapter: boolean;
  chapter: number | null;
  nearby: boolean;
  documentTop: number | null;
  height: number;
  progress: number | null;
}

/**
 * Entry (-1), centered (0), and exit (+1) across both viewport and section
 * heights. A measurement with no valid geometry always remains neutral.
 */
export function depthProgress(sectionTop: number, sectionHeight: number, viewportHeight: number): number {
  if (!Number.isFinite(sectionTop) || !Number.isFinite(sectionHeight) || !Number.isFinite(viewportHeight)
    || sectionHeight <= 0 || viewportHeight <= 0) return 0;
  const value = 2 * (viewportHeight - sectionTop) / (viewportHeight + sectionHeight) - 1;
  return Math.round(Math.max(-1, Math.min(1, value)) * 10000) / 10000 || 0;
}

/** Decorative chapter transition completes as the next section enters. */
export function chapterProgress(sectionTop: number, viewportHeight: number): number {
  if (!Number.isFinite(sectionTop) || !Number.isFinite(viewportHeight) || viewportHeight <= 0) return 1;
  const value = (viewportHeight * .94 - sectionTop) / (viewportHeight * (.94 - .50));
  return Math.round(Math.max(0, Math.min(1, value)) * 10000) / 10000;
}

function writeChapter(section: HTMLElement, value: number, mode: "static" | "active") {
  const text = String(value);
  if (section.style.getPropertyValue("--chapter-progress") !== text) {
    section.style.setProperty("--chapter-progress", text);
  }
  if (section.dataset.chapterMotion !== mode) section.dataset.chapterMotion = mode;
}

function writeDepth(root: HTMLElement, value: number, mode: "static" | "active") {
  const text = String(value);
  if (root.style.getPropertyValue("--depth-progress") !== text) {
    root.style.setProperty("--depth-progress", text);
  }
  if (root.dataset.depthMotion !== mode) root.dataset.depthMotion = mode;
}

function attachMotion(entries: ReadonlyMap<HTMLElement, SectionDepth>): () => void {
  const sections = [...entries.values()];
  const pending = new Set<SectionDepth>();
  let active = true;
  let frame: number | null = null;

  function measure() {
    frame = null;
    if (!active) return;
    const viewportHeight = window.innerHeight;
    const scrollY = window.scrollY;
    // Read all section measurements before performing any CSS writes.
    const readings = [...pending].map((entry) => ({
      entry,
      rect: entry.section.getBoundingClientRect(),
    }));
    pending.clear();
    for (const { entry, rect } of readings) {
      entry.height = rect.height;
      entry.documentTop = rect.top + scrollY;
      entry.progress = depthProgress(rect.top, rect.height, viewportHeight);
      for (const root of entry.roots) writeDepth(root, entry.progress, "active");
      if (entry.hasChapter) {
        entry.chapter = chapterProgress(rect.top, viewportHeight);
        writeChapter(entry.section, entry.chapter, "active");
      }
    }
  }

  function requestFrame() {
    if (active && frame === null && pending.size > 0) frame = requestAnimationFrame(measure);
  }

  function refreshAll() {
    if (!active) return;
    sections.forEach((entry) => pending.add(entry));
    requestFrame();
  }

  function onScroll() {
    if (!active) return;
    const { innerHeight: viewportHeight, scrollY } = window;
    for (const entry of sections) {
      // Measure near sections. Far away, the cached document position also
      // detects abrupt anchor/jump crossings, without idle work at an endpoint.
      if (
        entry.nearby
        || entry.documentTop === null
        || depthProgress(entry.documentTop - scrollY, entry.height, viewportHeight) !== entry.progress
        || (entry.hasChapter && chapterProgress(entry.documentTop - scrollY, viewportHeight) !== entry.chapter)
      ) pending.add(entry);
    }
    requestFrame();
  }

  const observer = new IntersectionObserver((notifications) => {
    if (!active) return;
    for (const notification of notifications) {
      const entry = entries.get(notification.target as HTMLElement);
      if (!entry) continue;
      entry.nearby = notification.isIntersecting;
      pending.add(entry);
    }
    requestFrame();
  }, { rootMargin: "100% 0px", threshold: 0 });

  // A size change to any section may move later sections too (e.g. a
  // disclosure expanding). One observer refreshes all cached positions.
  const resizeObserver = typeof ResizeObserver === "function" ? new ResizeObserver(refreshAll) : null;
  for (const entry of sections) {
    entry.nearby = false;
    entry.documentTop = null;
    entry.progress = null;
    entry.chapter = null;
    observer.observe(entry.section);
    resizeObserver?.observe(entry.section);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", refreshAll, { passive: true });
  refreshAll();

  return () => {
    active = false;
    observer.disconnect();
    resizeObserver?.disconnect();
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    pending.clear();
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", refreshAll);
  };
}

/** Only decorative CSS state is affected; no React state updates. */
export function observeDepthMotion(scope: ParentNode): (() => void) | undefined {
  const roots = [...scope.querySelectorAll<HTMLElement>("main [data-scroll-depth]")];
  const entries = new Map<HTMLElement, SectionDepth>();
  for (const root of roots) {
    const section = root.closest<HTMLElement>("section");
    if (!section) continue;
    const hasChapter = root.querySelector("[data-chapter-transition]") !== null;
    const existing = entries.get(section);
    if (existing) {
      existing.roots.push(root);
      existing.hasChapter ||= hasChapter;
    } else {
      entries.set(section, { section, roots: [root], hasChapter, chapter: null, nearby: false, documentTop: null, height: 0, progress: null });
    }
  }

  function showStatic() {
    roots.forEach((root) => writeDepth(root, 0, "static"));
    for (const entry of entries.values()) {
      if (entry.hasChapter) writeChapter(entry.section, 1, "static");
    }
  }
  showStatic();
  if (entries.size === 0) return;

  const media = typeof window.matchMedia === "function" ? window.matchMedia(REDUCED_MOTION) : null;
  if (!media || typeof IntersectionObserver === "undefined") return;
  let detach: (() => void) | undefined;

  function syncMotion() {
    if (media?.matches) {
      detach?.();
      detach = undefined;
      showStatic();
    } else if (!detach) {
      detach = attachMotion(entries);
    }
  }

  media.addEventListener("change", syncMotion);
  syncMotion();
  return () => {
    media.removeEventListener("change", syncMotion);
    detach?.();
    showStatic();
  };
}
