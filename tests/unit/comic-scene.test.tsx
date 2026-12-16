import { act, fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ComicScene } from "@/components/comic/comic-scene";
import { comicProgress } from "@/components/comic/scroll-motion";
import { listenerCount, REDUCED_MOTION, setMatches } from "./media";

function mockObserver() {
  let listener: IntersectionObserverCallback | undefined;
  let options: IntersectionObserverInit | undefined;
  const observe = vi.fn();
  const disconnect = vi.fn();
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: IntersectionObserverCallback, config: IntersectionObserverInit) {
      listener = callback;
      options = config;
    }
    observe = observe;
    disconnect = disconnect;
  });
  return {
    observe,
    disconnect,
    get options() { return options; },
    update(isIntersecting: boolean) {
      if (!listener) throw new Error("Observer missing");
      listener([{ isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver);
    },
    empty() {
      if (!listener) throw new Error("Observer missing");
      listener([], {} as IntersectionObserver);
    },
  };
}
function mockLayoutObserver() {
  let listener: ResizeObserverCallback | undefined;
  const observe = vi.fn();
  const disconnect = vi.fn();
  vi.stubGlobal("ResizeObserver", class {
    constructor(callback: ResizeObserverCallback) {
      listener = callback;
    }
    observe = observe;
    disconnect = disconnect;
  });
  return {
    observe,
    disconnect,
    update() {
      if (!listener) throw new Error("ResizeObserver missing");
      act(() => listener!([], {} as ResizeObserver));
    },
  };
}

function stage(container: HTMLElement) {
  const node = container.querySelector<HTMLElement>("[data-comic-stage]");
  if (!node) throw new Error("Stage missing");
  return node;
}
function progress(node: HTMLElement) {
  return Number(node.style.getPropertyValue("--comic-progress"));
}
function loadImage(image: HTMLImageElement) {
  Object.defineProperty(image, "complete", { configurable: true, value: true });
  Object.defineProperty(image, "naturalWidth", { configurable: true, value: 500 });
  fireEvent.load(image);
}
function mockFrames() {
  let nextId = 0;
  const queue = new Map<number, FrameRequestCallback>();
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => {
    queue.set(++nextId, fn);
    return nextId;
  });
  const cancel = vi.fn((id: number) => queue.delete(id));
  vi.stubGlobal("cancelAnimationFrame", cancel);
  return {
    cancel,
    get pending() { return queue.size; },
    flush() {
      const batch = [...queue.values()];
      queue.clear();
      act(() => batch.forEach((fn) => fn(0)));
    },
  };
}
function mockViewport(node: HTMLElement, top: number) {
  let documentTop = top;
  vi.stubGlobal("innerHeight", 1000);
  vi.stubGlobal("scrollY", 0);
  const rect = vi.spyOn(node, "getBoundingClientRect")
    .mockImplementation(() => ({ top: documentTop - window.scrollY } as DOMRect));
  return {
    rect,
    scroll(y: number) {
      vi.stubGlobal("scrollY", y);
      act(() => window.dispatchEvent(new Event("scroll")));
    },
    move(newDocumentTop: number) {
      documentTop = newDocumentTop;
    },
    resize(height: number, newDocumentTop = documentTop) {
      documentTop = newDocumentTop;
      vi.stubGlobal("innerHeight", height);
      act(() => window.dispatchEvent(new Event("resize")));
    },
  };
}

describe("scroll progress", () => {
  it("clamps and handles unavailable geometry", () => {
    expect(comicProgress(1200, 1000)).toBe(0);
    expect(comicProgress(980, 1000)).toBe(0);
    expect(comicProgress(610, 1000)).toBeCloseTo(.5, 3);
    expect(comicProgress(240, 1000)).toBe(1);
    expect(comicProgress(-100, 1000)).toBe(1);
    expect(comicProgress(NaN, 1000)).toBe(1);
    expect(comicProgress(200, 0)).toBe(1);
    expect(comicProgress(200, Infinity)).toBe(1);
  });
});

describe("comic scene", () => {
  it("stays complete when a motion preference cannot be determined", () => {
    const observer = mockObserver();
    vi.stubGlobal("matchMedia", undefined);
    const { container } = render(<ComicScene scene="quality" />);
    const node = stage(container);
    expect(node).toHaveAttribute("data-reveal", "static");
    expect(progress(node)).toBe(1);
    expect(observer.observe).not.toHaveBeenCalled();
  });

  it("uses local engineering artwork without redundant caption (static without observer)", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const { container } = render(<ComicScene scene="engineering" />);
    const node = stage(container);
    expect(container.querySelector("figure")).toHaveAttribute("data-comic-scene", "engineering");
    expect(node).toHaveAttribute("aria-hidden", "true");
    expect(node).toHaveAttribute("data-reveal", "static");
    expect(progress(node)).toBe(1);
    expect(node.querySelectorAll("[data-comic-layer]")).toHaveLength(4);
    for (const id of ["C01", "C03", "C02", "C04"]) {
      const image = node.querySelector(`[data-comic-layer="${id}"] img`);
      expect(new URL(image!.getAttribute("src")!, window.location.href).pathname).toBe(`/art/comic/${id}.webp`);
      expect(image).toHaveAttribute("alt", "");
      expect(image).toHaveAttribute("loading", "lazy");
    }
    expect(container.querySelector("figcaption")).toBeNull();
    expect(container.querySelector("figure")).toHaveAttribute("aria-hidden", "true");
    expect(node.querySelector('[data-comic-layer="C04"] span')).toHaveAttribute("lang", "en");
  });

  it("maps stage top to continuously reversible progress without scheduling an idle loop", () => {
    const observer = mockObserver();
    const raf = mockFrames();
    const { container, unmount } = render(<ComicScene scene="engineering" />);
    const node = stage(container);
    const viewport = mockViewport(node, 1980);
    expect(observer.observe).toHaveBeenCalledWith(node);
    expect(observer.options?.rootMargin).toBe("100% 0px");
    node.querySelectorAll("img").forEach(loadImage);
    raf.flush();
    expect(node).toHaveAttribute("data-reveal", "pending");
    expect(progress(node)).toBe(0);
    act(() => observer.update(true));
    viewport.scroll(1000);
    raf.flush();
    expect(progress(node)).toBe(0);
    viewport.scroll(1300);
    viewport.scroll(1370);
    expect(raf.pending).toBe(1);
    raf.flush();
    expect(progress(node)).toBeCloseTo(.5, 3);
    expect(node).toHaveAttribute("data-reveal", "scrubbing");
    expect(raf.pending).toBe(0);
    viewport.scroll(1740);
    raf.flush();
    expect(progress(node)).toBe(1);
    expect(node).toHaveAttribute("data-reveal", "entered");
    viewport.scroll(1370);
    raf.flush();
    expect(progress(node)).toBeCloseTo(.5, 3);
    viewport.scroll(0);
    raf.flush();
    expect(progress(node)).toBe(0);
    expect(node).toHaveAttribute("data-reveal", "pending");
    expect(observer.disconnect).not.toHaveBeenCalled();
    expect(raf.pending).toBe(0);
    unmount();
    expect(observer.disconnect).toHaveBeenCalledTimes(1);
    expect(listenerCount(REDUCED_MOTION)).toBe(0);
  });

  it("syncs deep links and a rapid jump past an off-screen scene, but ignores far-away scrolling", () => {
    const observer = mockObserver();
    const raf = mockFrames();
    const { container } = render(<ComicScene scene="engineering" />);
    const node = stage(container);
    const viewport = mockViewport(node, 5000);
    node.querySelectorAll("img").forEach(loadImage);
    raf.flush();
    act(() => observer.update(false));
    raf.flush();
    const measured = viewport.rect.mock.calls.length;
    viewport.scroll(500);
    expect(raf.pending).toBe(0);
    expect(viewport.rect.mock.calls).toHaveLength(measured);
    viewport.scroll(6000);
    expect(raf.pending).toBe(1);
    raf.flush();
    expect(progress(node)).toBe(1);
    expect(node).toHaveAttribute("data-reveal", "entered");
    viewport.scroll(7000);
    expect(raf.pending).toBe(0);
    viewport.scroll(4390);
    raf.flush();
    expect(progress(node)).toBeCloseTo(.5, 3);
  });

  it("waits for all assets and uses current viewport geometry at the time of loading", () => {
    const observer = mockObserver();
    const raf = mockFrames();
    const { container } = render(<ComicScene scene="engineering" />);
    const node = stage(container);
    const viewport = mockViewport(node, 610);
    const images = [...node.querySelectorAll("img")];
    act(() => observer.update(true));
    raf.flush();
    expect(node).toHaveAttribute("data-reveal", "pending");
    images.slice(0, -1).forEach(loadImage);
    raf.flush();
    expect(progress(node)).toBe(0);
    viewport.scroll(1000);
    loadImage(images.at(-1)!);
    raf.flush();
    expect(progress(node)).toBe(1);
    viewport.scroll(0);
    raf.flush();
    expect(progress(node)).toBeCloseTo(.5, 3);
  });

  it("recomputes viewport fractions when resized, and handles an empty observer notification", () => {
    const observer = mockObserver();
    const raf = mockFrames();
    const { container } = render(<ComicScene scene="about" />);
    const node = stage(container);
    const viewport = mockViewport(node, 610);
    node.querySelectorAll("img").forEach(loadImage);
    raf.flush();
    expect(progress(node)).toBeCloseTo(.5, 3);
    act(() => observer.empty());
    expect(raf.pending).toBe(0);
    viewport.resize(500, 305);
    raf.flush();
    expect(progress(node)).toBeCloseTo(.5, 3);
    viewport.resize(500, 100);
    raf.flush();
    expect(progress(node)).toBe(1);
  });

  it("updates after layout changes without waiting for scroll, refreshing cached endpoints and coalescing into one frame", () => {
    const observer = mockObserver();
    const layout = mockLayoutObserver();
    const raf = mockFrames();
    const { container, unmount } = render(<main><ComicScene scene="about" /></main>);
    const node = stage(container);
    const viewport = mockViewport(node, 5000);
    expect(layout.observe).toHaveBeenCalledWith(container.querySelector("main"));
    expect(layout.observe).toHaveBeenCalledWith(node);
    node.querySelectorAll("img").forEach(loadImage);
    raf.flush();
    expect(progress(node)).toBe(0);
    act(() => observer.update(false));
    raf.flush();
    viewport.move(610);
    layout.update();
    layout.update();
    expect(raf.pending).toBe(1);
    raf.flush();
    expect(progress(node)).toBe(.5);
    viewport.move(100);
    layout.update();
    raf.flush();
    expect(progress(node)).toBe(1);
    viewport.scroll(1000);
    expect(raf.pending).toBe(0);
    unmount();
    expect(layout.disconnect).toHaveBeenCalledTimes(1);
    layout.update();
    expect(raf.pending).toBe(0);
  });

  it("does not duplicate the feature check badge on the review cards", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const { container } = render(<ComicScene scene="quality" />);
    const node = stage(container);
    expect(node.querySelector('[data-comic-layer="C06"] img')).not.toBeNull();
    expect(node.querySelector('[data-graphic-layer="review-card-one"] path[d="M155 63L170 77L199 43"]')).toBeNull();
  });

  it("restores live geometry after an initially reduced preference is disabled", () => {
    const observer = mockObserver();
    const raf = mockFrames();
    setMatches(REDUCED_MOTION, true);
    const { container, unmount } = render(<ComicScene scene="quality" />);
    const node = stage(container);
    const viewport = mockViewport(node, 610);
    expect(node).toHaveAttribute("data-reveal", "static");
    expect(progress(node)).toBe(1);
    expect(observer.observe).not.toHaveBeenCalled();
    expect(listenerCount(REDUCED_MOTION)).toBe(1);
    node.querySelectorAll("img").forEach(loadImage);
    expect(raf.pending).toBe(0);
    act(() => setMatches(REDUCED_MOTION, false));
    expect(observer.observe).toHaveBeenCalledWith(node);
    expect(raf.pending).toBe(1);
    raf.flush();
    expect(node).toHaveAttribute("data-reveal", "scrubbing");
    expect(progress(node)).toBeCloseTo(.5, 3);
    viewport.scroll(100);
    raf.flush();
    expect(progress(node)).toBe(comicProgress(510, 1000));
    act(() => setMatches(REDUCED_MOTION, true));
    expect(node).toHaveAttribute("data-reveal", "static");
    expect(observer.disconnect).toHaveBeenCalledTimes(1);
    expect(progress(node)).toBe(1);
    expect(listenerCount(REDUCED_MOTION)).toBe(1);
    expect(container.querySelector("figcaption")).toBeNull();
    expect(container.querySelector('[data-comic-scene="quality"]')).toHaveAttribute("aria-hidden", "true");
    for (const id of ["C01", "C05", "C06"]) {
      expect(new URL(node.querySelector(`[data-comic-layer="${id}"] img`)!.getAttribute("src")!, window.location.href).pathname).toBe(`/art/comic/${id}.webp`);
    }
    unmount();
    expect(observer.disconnect).toHaveBeenCalledTimes(1);
    expect(listenerCount(REDUCED_MOTION)).toBe(0);
    expect(raf.pending).toBe(0);
    act(() => setMatches(REDUCED_MOTION, false));
    expect(raf.pending).toBe(0);
  });

  it("keeps the complete composition until resumed artwork has loaded", () => {
    mockObserver();
    const raf = mockFrames();
    setMatches(REDUCED_MOTION, true);
    const { container } = render(<ComicScene scene="engineering" />);
    const node = stage(container);
    const viewport = mockViewport(node, 610);
    const images = [...node.querySelectorAll("img")];
    images.slice(0, -1).forEach(loadImage);
    act(() => setMatches(REDUCED_MOTION, false));
    expect(node).toHaveAttribute("data-reveal", "static");
    raf.flush();
    expect(progress(node)).toBe(1);
    viewport.scroll(100);
    loadImage(images.at(-1)!);
    raf.flush();
    expect(node).toHaveAttribute("data-reveal", "scrubbing");
    expect(progress(node)).toBe(comicProgress(510, 1000));
  });

  it("cancels a scheduled frame in reduced mode and reattaches when motion is restored", () => {
    const observer = mockObserver();
    const layout = mockLayoutObserver();
    const raf = mockFrames();
    const { container, unmount } = render(<ComicScene scene="about" />);
    const node = stage(container);
    const viewport = mockViewport(node, 610);
    node.querySelectorAll("img").forEach(loadImage);
    raf.flush();
    expect(node).toHaveAttribute("data-reveal", "scrubbing");
    act(() => observer.update(true));
    viewport.scroll(300);
    expect(raf.pending).toBe(1);
    act(() => setMatches(REDUCED_MOTION, true));
    expect(node).toHaveAttribute("data-reveal", "static");
    expect(progress(node)).toBe(1);
    expect(observer.disconnect).toHaveBeenCalledTimes(1);
    expect(raf.cancel).toHaveBeenCalledTimes(1);
    expect(layout.disconnect).toHaveBeenCalledTimes(1);
    layout.update();
    act(() => observer.update(true));
    viewport.scroll(100);
    expect(raf.pending).toBe(0);
    expect(listenerCount(REDUCED_MOTION)).toBe(1);
    act(() => setMatches(REDUCED_MOTION, false));
    expect(observer.observe).toHaveBeenCalledTimes(2);
    expect(raf.pending).toBe(1);
    raf.flush();
    expect(node).toHaveAttribute("data-reveal", "scrubbing");
    expect(progress(node)).toBe(comicProgress(510, 1000));
    viewport.scroll(0);
    raf.flush();
    expect(progress(node)).toBeCloseTo(.5, 3);
    expect(listenerCount(REDUCED_MOTION)).toBe(1);
    for (const id of ["C07", "C08", "C09"]) {
      expect(new URL(node.querySelector(`[data-comic-layer="${id}"] img`)!.getAttribute("src")!, window.location.href).pathname).toBe(`/art/comic/${id}.webp`);
    }
    expect(container.querySelector("figcaption")).toBeNull();
    expect(node.querySelector('[data-comic-layer="C07"] span')).toHaveAttribute("lang", "en");
    unmount();
    expect(observer.disconnect).toHaveBeenCalledTimes(2);
    expect(layout.disconnect).toHaveBeenCalledTimes(2);
    expect(listenerCount(REDUCED_MOTION)).toBe(0);
    expect(raf.pending).toBe(0);
    act(() => setMatches(REDUCED_MOTION, true));
    act(() => setMatches(REDUCED_MOTION, false));
    expect(observer.observe).toHaveBeenCalledTimes(2);
  });

  it("switches a pending stage to a static design illustration if an image fails", () => {
    const observer = mockObserver();
    const layout = mockLayoutObserver();
    const raf = mockFrames();
    const { container } = render(<ComicScene scene="quality" />);
    const node = stage(container);
    fireEvent.error(node.querySelector('[data-comic-layer="C05"] img')!);
    expect(node.querySelectorAll("[data-comic-layer]")).toHaveLength(0);
    expect(node.querySelector("[data-comic-fallback] img")).toHaveAttribute("src", "/art/fallback/quality.svg");
    expect(node).toHaveAttribute("data-reveal", "static");
    expect(progress(node)).toBe(1);
    expect(raf.pending).toBe(0);
    expect(observer.disconnect).toHaveBeenCalledTimes(1);
    expect(layout.disconnect).toHaveBeenCalledTimes(1);
    expect(listenerCount(REDUCED_MOTION)).toBe(0);
    expect(container.querySelector("figcaption")).toBeNull();
    expect(container.querySelector('[data-comic-scene="quality"]')).toHaveAttribute("aria-hidden", "true");
  });

  it("removes pending frame, observer, and listeners on unmount", () => {
    const observer = mockObserver();
    const raf = mockFrames();
    const { container, unmount } = render(<ComicScene scene="about" />);
    const node = stage(container);
    const viewport = mockViewport(node, 610);
    expect(listenerCount(REDUCED_MOTION)).toBe(1);
    expect(raf.pending).toBe(1);
    unmount();
    expect(observer.disconnect).toHaveBeenCalledTimes(1);
    expect(listenerCount(REDUCED_MOTION)).toBe(0);
    expect(raf.pending).toBe(0);
    expect(raf.cancel).toHaveBeenCalledTimes(1);
    viewport.resize(900);
    viewport.scroll(200);
    expect(raf.pending).toBe(0);
  });
});
