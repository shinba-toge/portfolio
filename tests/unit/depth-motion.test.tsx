import { act, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DepthMotionController } from "@/components/depth/depth-motion-controller";
import { HeroDepthForeground } from "@/components/crown/hero-depth-foreground";
import { chapterProgress, depthProgress } from "@/components/depth/depth-motion";
import { listenerCount, REDUCED_MOTION, setMatches } from "./media";

function mockObservers({ resize = true } = {}) {
  let ioCallback: IntersectionObserverCallback | undefined;
  let ioOptions: IntersectionObserverInit | undefined;
  let roCallback: ResizeObserverCallback | undefined;
  const ioObserve = vi.fn();
  const ioDisconnect = vi.fn();
  const roObserve = vi.fn();
  const roDisconnect = vi.fn();
  const ioConstruct = vi.fn();
  const roConstruct = vi.fn();
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: IntersectionObserverCallback, options: IntersectionObserverInit) {
      ioConstruct();
      ioCallback = callback;
      ioOptions = options;
    }
    observe = ioObserve;
    disconnect = ioDisconnect;
  });
  vi.stubGlobal("ResizeObserver", resize ? class {
    constructor(callback: ResizeObserverCallback) {
      roConstruct();
      roCallback = callback;
    }
    observe = roObserve;
    disconnect = roDisconnect;
  } : undefined);
  return {
    ioConstruct, ioObserve, ioDisconnect, roConstruct, roObserve, roDisconnect,
    get ioOptions() { return ioOptions; },
    ioUpdate(target: Element, isIntersecting: boolean) {
      if (!ioCallback) throw new Error("No IntersectionObserver");
      act(() => ioCallback!([{ target, isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver));
    },
    roUpdate() {
      if (!roCallback) throw new Error("No ResizeObserver");
      act(() => roCallback!([], {} as ResizeObserver));
    },
  };
}

function mockFrames() {
  let id = 0;
  const queue = new Map<number, FrameRequestCallback>();
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    queue.set(++id, callback);
    return id;
  });
  const cancel = vi.fn((frame: number) => queue.delete(frame));
  vi.stubGlobal("cancelAnimationFrame", cancel);
  return {
    cancel,
    get pending() { return queue.size; },
    flush() {
      const callbacks = [...queue.values()];
      queue.clear();
      act(() => callbacks.forEach((callback) => callback(0)));
    },
  };
}

function Fixture({ two = false, orphan = false, chapters = false }: { two?: boolean; orphan?: boolean; chapters?: boolean }) {
  return (
    <>
      <div data-scroll-depth="outside" />
      <main>
        <section data-test-section="hero">
          <div data-scroll-depth="hero" data-depth-motion="static" aria-hidden="true" />
          <HeroDepthForeground />
        </section>
        {chapters && (
          <section data-test-section="engineering">
            <div data-scroll-depth="engineering" data-depth-motion="static" aria-hidden="true"><div data-chapter-transition /></div>
          </section>
        )}
        {two && (
          <section data-test-section="works">
            <div data-scroll-depth="works" data-depth-motion="static" aria-hidden="true">
              {chapters && <div data-chapter-transition />}
            </div>
          </section>
        )}
        {orphan && <div data-scroll-depth="orphan">{chapters && <div data-chapter-transition />}</div>}
      </main>
      <DepthMotionController />
    </>
  );
}

function root(container: HTMLElement, name = "hero") {
  const result = container.querySelector<HTMLElement>(`[data-scroll-depth="${name}"]`);
  if (!result) throw new Error("Missing depth root");
  return result;
}

function progress(node: HTMLElement) {
  return Number(node.style.getPropertyValue("--depth-progress"));
}

function chaptersProgress(section: HTMLElement) {
  return Number(section.style.getPropertyValue("--chapter-progress"));
}

function mockViewport(container: HTMLElement, specs: Record<string, { top: number; height: number }>, scrollY = 0) {
  vi.stubGlobal("innerHeight", 1000);
  vi.stubGlobal("scrollY", scrollY);
  const rects = new Map<string, ReturnType<typeof vi.spyOn>>();
  for (const [name, spec] of Object.entries(specs)) {
    const section = container.querySelector<HTMLElement>(`[data-test-section="${name}"]`)!;
    const rect = vi.spyOn(section, "getBoundingClientRect")
      .mockImplementation(() => ({ top: spec.top - window.scrollY, height: spec.height } as DOMRect));
    rects.set(name, rect);
  }
  return {
    rects,
    section(name = "hero") { return container.querySelector<HTMLElement>(`[data-test-section="${name}"]`)!; },
    scroll(y: number) {
      vi.stubGlobal("scrollY", y);
      act(() => window.dispatchEvent(new Event("scroll")));
    },
    resize(height: number) {
      vi.stubGlobal("innerHeight", height);
      act(() => window.dispatchEvent(new Event("resize")));
    },
  };
}

describe("depth progress geometry", () => {
  it("maps entry, center and exit to -1, 0 and 1, and clamps outside the viewport", () => {
    expect(depthProgress(1000, 500, 1000)).toBe(-1);
    expect(depthProgress(625, 500, 1000)).toBe(-.5);
    expect(depthProgress(250, 500, 1000)).toBe(0);
    expect(depthProgress(-125, 500, 1000)).toBe(.5);
    expect(depthProgress(-500, 500, 1000)).toBe(1);
    expect(depthProgress(-1000, 500, 1000)).toBe(1);
    expect(depthProgress(2000, 500, 1000)).toBe(-1);
    expect(depthProgress(0, 0, 1000)).toBe(0);
    expect(depthProgress(0, 500, 0)).toBe(0);
    expect(depthProgress(NaN, 500, 1000)).toBe(0);
    expect(depthProgress(0, Infinity, 1000)).toBe(0);
    expect(depthProgress(0, 500, Infinity)).toBe(0);
  });
});

describe("chapter progress geometry", () => {
  it("maps 94% viewport to 0, 72% to .5, and 50% to 1, clamping and using the static endpoint for invalid geometry", () => {
    expect(chapterProgress(1100, 1000)).toBe(0);
    expect(chapterProgress(940, 1000)).toBe(0);
    expect(chapterProgress(830, 1000)).toBe(.25);
    expect(chapterProgress(720, 1000)).toBe(.5);
    expect(chapterProgress(610, 1000)).toBe(.75);
    expect(chapterProgress(500, 1000)).toBe(1);
    expect(chapterProgress(-500, 1000)).toBe(1);
    expect(chapterProgress(720.3, 1000)).toBe(.4993);
    expect(chapterProgress(NaN, 1000)).toBe(1);
    expect(chapterProgress(0, 0)).toBe(1);
    expect(chapterProgress(0, -100)).toBe(1);
    expect(chapterProgress(0, Infinity)).toBe(1);
  });
});

describe("depth motion controller", () => {
  it("uses one shared observer, one passive scroll/resize listener and one RAF for all sections", () => {
    const observers = mockObservers();
    const frames = mockFrames();
    const addListener = vi.spyOn(window, "addEventListener");
    const { container, unmount } = render(<Fixture two orphan />);
    const viewport = mockViewport(container, { hero: { top: 0, height: 1000 }, works: { top: 1600, height: 800 } });
    expect(observers.ioConstruct).toHaveBeenCalledTimes(1);
    expect(observers.roConstruct).toHaveBeenCalledTimes(1);
    expect(observers.ioOptions?.rootMargin).toBe("100% 0px");
    expect(observers.ioObserve).toHaveBeenCalledTimes(2);
    expect(observers.roObserve).toHaveBeenCalledTimes(2);
    expect(addListener.mock.calls.filter(([name]) => name === "scroll")).toHaveLength(1);
    expect(addListener.mock.calls.filter(([name]) => name === "resize")).toHaveLength(1);
    expect(addListener).toHaveBeenCalledWith("scroll", expect.any(Function), { passive: true });
    expect(addListener).toHaveBeenCalledWith("resize", expect.any(Function), { passive: true });
    observers.ioUpdate(viewport.section("hero"), true);
    observers.ioUpdate(viewport.section("works"), true);
    viewport.scroll(100);
    viewport.scroll(200);
    expect(frames.pending).toBe(1);
    frames.flush();
    expect(viewport.rects.get("hero")).toHaveBeenCalledTimes(1);
    expect(viewport.rects.get("works")).toHaveBeenCalledTimes(1);
    expect(root(container, "hero")).toHaveAttribute("data-depth-motion", "active");
    expect(root(container, "hero-foreground")).toHaveAttribute("data-depth-motion", "active");
    expect(progress(root(container, "hero"))).toBe(.2);
    expect(progress(root(container, "hero-foreground"))).toBe(.2);
    expect(root(container, "hero-foreground")).toHaveAttribute("aria-hidden", "true");
    expect(root(container, "hero-foreground").querySelectorAll("[data-hero-front-layer]")).toHaveLength(2);
    expect(root(container, "hero-foreground").querySelector("a, button, input, [tabindex]")).toBeNull();
    expect(progress(root(container, "works"))).toBe(-1);
    expect(root(container, "orphan")).toHaveAttribute("data-depth-motion", "static");
    expect(root(container, "outside")).not.toHaveAttribute("data-depth-motion");
    expect(frames.pending).toBe(0);
    viewport.scroll(0);
    frames.flush();
    expect(progress(root(container))).toBe(0);
    unmount();
    expect(observers.ioDisconnect).toHaveBeenCalledTimes(1);
    expect(observers.roDisconnect).toHaveBeenCalledTimes(1);
  });

  it("keeps values stationary without a scroll, and suppresses identical writes", () => {
    const observers = mockObservers();
    const frames = mockFrames();
    const { container } = render(<Fixture />);
    const viewport = mockViewport(container, { hero: { top: 125, height: 750 } });
    observers.ioUpdate(viewport.section(), true);
    frames.flush();
    const styleWrite = vi.spyOn(root(container).style, "setProperty");
    expect(progress(root(container))).toBe(0);
    expect(frames.pending).toBe(0);
    frames.flush();
    expect(styleWrite).not.toHaveBeenCalled();
    viewport.scroll(0);
    frames.flush();
    expect(styleWrite).not.toHaveBeenCalled();
    viewport.scroll(175);
    frames.flush();
    expect(progress(root(container))).toBe(.2);
    expect(styleWrite).toHaveBeenCalledTimes(1);
    viewport.scroll(0);
    frames.flush();
    expect(progress(root(container))).toBe(0);
    expect(frames.pending).toBe(0);
  });

  it("synchronizes restored positions and rapid off-screen jumps without continuous RAF", () => {
    const observers = mockObservers({ resize: false });
    const frames = mockFrames();
    const { container } = render(<Fixture />);
    const viewport = mockViewport(container, { hero: { top: 5000, height: 500 } }, 6000);
    frames.flush();
    expect(progress(root(container))).toBe(1);
    observers.ioUpdate(viewport.section(), false);
    frames.flush();
    const reads = viewport.rects.get("hero")!.mock.calls.length;
    viewport.scroll(6500);
    expect(frames.pending).toBe(0);
    expect(viewport.rects.get("hero")!.mock.calls.length).toBe(reads);
    viewport.scroll(3000);
    expect(frames.pending).toBe(1);
    frames.flush();
    expect(progress(root(container))).toBe(-1);
    viewport.scroll(4375);
    frames.flush();
    expect(progress(root(container))).toBe(-.5);
    viewport.scroll(5500);
    frames.flush();
    expect(progress(root(container))).toBe(1);
    expect(frames.pending).toBe(0);
  });

  it("recomputes both section heights and following section offsets on resize", () => {
    const observers = mockObservers();
    const frames = mockFrames();
    const { container } = render(<Fixture two />);
    const geometry = { hero: { top: 0, height: 700 }, works: { top: 700, height: 600 } };
    const viewport = mockViewport(container, geometry, 300);
    frames.flush();
    const previous = progress(root(container, "works"));
    geometry.hero.height = 900;
    geometry.works.top = 900;
    observers.roUpdate();
    frames.flush();
    expect(progress(root(container, "works"))).toBe(depthProgress(600, 600, 1000));
    expect(progress(root(container, "works"))).toBeLessThan(previous);
    viewport.resize(500);
    frames.flush();
    expect(progress(root(container, "works"))).toBe(-1);
  });

  it("starts static with reduced motion, can activate live, and cancels the active frame upon restoring reduction", () => {
    const observers = mockObservers();
    const frames = mockFrames();
    setMatches(REDUCED_MOTION, true);
    const { container, unmount } = render(<Fixture />);
    const viewport = mockViewport(container, { hero: { top: 0, height: 500 } }, 100);
    expect(progress(root(container))).toBe(0);
    expect(root(container)).toHaveAttribute("data-depth-motion", "static");
    expect(observers.ioConstruct).not.toHaveBeenCalled();
    expect(frames.pending).toBe(0);
    expect(listenerCount(REDUCED_MOTION)).toBe(1);
    act(() => setMatches(REDUCED_MOTION, false));
    frames.flush();
    expect(progress(root(container))).toBe(depthProgress(-100, 500, 1000));
    expect(root(container)).toHaveAttribute("data-depth-motion", "active");
    observers.ioUpdate(viewport.section(), true);
    viewport.scroll(250);
    expect(frames.pending).toBe(1);
    act(() => setMatches(REDUCED_MOTION, true));
    expect(frames.cancel).toHaveBeenCalledTimes(1);
    expect(frames.pending).toBe(0);
    expect(observers.ioDisconnect).toHaveBeenCalledTimes(1);
    expect(observers.roDisconnect).toHaveBeenCalledTimes(1);
    expect(root(container)).toHaveAttribute("data-depth-motion", "static");
    expect(progress(root(container))).toBe(0);
    viewport.scroll(200);
    viewport.resize(900);
    expect(frames.pending).toBe(0);
    act(() => setMatches(REDUCED_MOTION, false));
    expect(observers.ioConstruct).toHaveBeenCalledTimes(2);
    expect(frames.pending).toBe(1);
    frames.flush();
    expect(progress(root(container))).toBe(depthProgress(-200, 500, 900));
    unmount();
    expect(listenerCount(REDUCED_MOTION)).toBe(0);
    expect(observers.ioDisconnect).toHaveBeenCalledTimes(2);
    expect(observers.roDisconnect).toHaveBeenCalledTimes(2);
  });

  it("keeps neutral backgrounds without motion capabilities and does not register frame work", () => {
    const frames = mockFrames();
    vi.stubGlobal("IntersectionObserver", undefined);
    const { container } = render(<Fixture two />);
    expect(progress(root(container))).toBe(0);
    expect(root(container)).toHaveAttribute("data-depth-motion", "static");
    expect(root(container, "works")).toHaveAttribute("data-depth-motion", "static");
    expect(frames.pending).toBe(0);
    expect(listenerCount(REDUCED_MOTION)).toBe(0);
  });

  it("keeps neutral when media preferences are unavailable and ignores an empty scene list", () => {
    const observers = mockObservers();
    const frames = mockFrames();
    vi.stubGlobal("matchMedia", undefined);
    const { container, unmount } = render(<Fixture />);
    expect(progress(root(container))).toBe(0);
    expect(root(container)).toHaveAttribute("data-depth-motion", "static");
    expect(observers.ioConstruct).not.toHaveBeenCalled();
    expect(frames.pending).toBe(0);
    unmount();
    render(<DepthMotionController />);
    expect(observers.ioConstruct).not.toHaveBeenCalled();
  });

  it("disconnects and cancels an unmounted controller, and removes scroll and resize listeners", () => {
    const observers = mockObservers();
    const frames = mockFrames();
    const removeListener = vi.spyOn(window, "removeEventListener");
    const { container, unmount } = render(<Fixture />);
    const viewport = mockViewport(container, { hero: { top: 0, height: 1000 } });
    expect(frames.pending).toBe(1);
    unmount();
    expect(frames.cancel).toHaveBeenCalledTimes(1);
    expect(observers.ioDisconnect).toHaveBeenCalledTimes(1);
    expect(observers.roDisconnect).toHaveBeenCalledTimes(1);
    expect(removeListener).toHaveBeenCalledWith("scroll", expect.any(Function));
    expect(removeListener).toHaveBeenCalledWith("resize", expect.any(Function));
    expect(listenerCount(REDUCED_MOTION)).toBe(0);
    viewport.scroll(100);
    viewport.resize(500);
    observers.ioUpdate(viewport.section() ?? document.createElement("section"), true);
    observers.roUpdate();
    expect(frames.pending).toBe(0);
  });
});

describe("chapter transitions share the depth controller", () => {
  it("updates independent chapters in one frame/read per section and reverses, without changing the hero", () => {
    const observers = mockObservers();
    const frames = mockFrames();
    const { container } = render(<Fixture chapters two orphan />);
    const viewport = mockViewport(container, {
      hero: { top: 0, height: 1000 },
      engineering: { top: 1000, height: 600 },
      works: { top: 1600, height: 800 },
    });
    const engineering = viewport.section("engineering");
    const works = viewport.section("works");
    expect(observers.ioConstruct).toHaveBeenCalledTimes(1);
    expect(observers.ioObserve).toHaveBeenCalledTimes(3);
    expect(observers.roObserve).toHaveBeenCalledTimes(3);
    frames.flush();
    expect(chaptersProgress(engineering)).toBe(0);
    expect(chaptersProgress(works)).toBe(0);
    expect(engineering).toHaveAttribute("data-chapter-motion", "active");
    expect(works).toHaveAttribute("data-chapter-motion", "active");
    expect(viewport.section()).not.toHaveAttribute("data-chapter-motion");
    expect(viewport.section().style.getPropertyValue("--chapter-progress")).toBe("");
    expect(root(container, "engineering").style.getPropertyValue("--chapter-progress")).toBe("");
    expect(root(container, "orphan")).not.toHaveAttribute("data-chapter-motion");
    expect(root(container, "orphan").style.getPropertyValue("--chapter-progress")).toBe("");
    observers.ioUpdate(engineering, true);
    observers.ioUpdate(works, true);
    viewport.scroll(260);
    viewport.scroll(280);
    expect(frames.pending).toBe(1);
    const count = viewport.rects.get("engineering")!.mock.calls.length;
    frames.flush();
    expect(viewport.rects.get("engineering")!.mock.calls.length).toBe(count + 1);
    expect(chaptersProgress(engineering)).toBe(.5);
    expect(chaptersProgress(works)).toBe(0);
    viewport.scroll(880);
    frames.flush();
    expect(chaptersProgress(engineering)).toBe(1);
    expect(chaptersProgress(works)).toBe(.5);
    const writes = vi.spyOn(works.style, "setProperty");
    viewport.scroll(880);
    frames.flush();
    expect(writes).not.toHaveBeenCalled();
    viewport.scroll(280);
    frames.flush();
    expect(chaptersProgress(engineering)).toBe(.5);
    expect(chaptersProgress(works)).toBe(0);
    expect(writes).toHaveBeenCalledOnce();
    expect(frames.pending).toBe(0);
  });

  it("restores a deep-link endpoint, jumps across a chapter, and refreshes following chapter geometry", () => {
    const observers = mockObservers();
    const frames = mockFrames();
    const { container } = render(<Fixture chapters two />);
    const geometry = { hero: { top: 0, height: 500 }, engineering: { top: 5000, height: 900 }, works: { top: 5900, height: 600 } };
    const viewport = mockViewport(container, geometry, 7000);
    frames.flush();
    expect(chaptersProgress(viewport.section("engineering"))).toBe(1);
    expect(chaptersProgress(viewport.section("works"))).toBe(1);
    observers.ioUpdate(viewport.section("engineering"), false);
    observers.ioUpdate(viewport.section("works"), false);
    frames.flush();
    viewport.scroll(7500);
    expect(frames.pending).toBe(0);
    viewport.scroll(4280);
    expect(frames.pending).toBe(1);
    frames.flush();
    expect(chaptersProgress(viewport.section("engineering"))).toBe(.5);
    expect(chaptersProgress(viewport.section("works"))).toBe(0);
    geometry.works.top = 5100;
    geometry.engineering.height = 100;
    observers.roUpdate();
    frames.flush();
    expect(chaptersProgress(viewport.section("works"))).toBe(chapterProgress(820, 1000));
    viewport.resize(1500);
    frames.flush();
    expect(chaptersProgress(viewport.section("works"))).toBe(chapterProgress(820, 1500));
  });

  it("recomputes a chapter when cached depth rounding has not changed", () => {
    const observers = mockObservers({ resize: false });
    const frames = mockFrames();
    const { container } = render(<Fixture chapters />);
    const viewport = mockViewport(container, { hero: { top: 0, height: 500 }, engineering: { top: 1940, height: 100000000 } }, 1000);
    frames.flush();
    const section = viewport.section("engineering");
    expect(chaptersProgress(section)).toBe(0);
    expect(progress(root(container, "engineering"))).toBe(-1);
    observers.ioUpdate(section, false);
    frames.flush();
    viewport.scroll(1220);
    expect(frames.pending).toBe(1);
    frames.flush();
    expect(progress(root(container, "engineering"))).toBe(-1);
    expect(chaptersProgress(section)).toBe(.5);
  });

  it("retains the finished state without observers and leaves unmarked sections alone", () => {
    const frames = mockFrames();
    vi.stubGlobal("IntersectionObserver", undefined);
    const { container } = render(<Fixture chapters two />);
    const engineering = container.querySelector<HTMLElement>('[data-test-section="engineering"]')!;
    const works = container.querySelector<HTMLElement>('[data-test-section="works"]')!;
    expect(engineering).toHaveAttribute("data-chapter-motion", "static");
    expect(works).toHaveAttribute("data-chapter-motion", "static");
    expect(chaptersProgress(engineering)).toBe(1);
    expect(chaptersProgress(works)).toBe(1);
    expect(container.querySelector('[data-test-section="hero"]')).not.toHaveAttribute("data-chapter-motion");
    expect(frames.pending).toBe(0);
  });

  it("switches to a finished static chapter on live reduced-motion and cleans up after unmount", () => {
    const observers = mockObservers();
    const frames = mockFrames();
    setMatches(REDUCED_MOTION, true);
    const { container, unmount } = render(<Fixture chapters />);
    const viewport = mockViewport(container, { hero: { top: 0, height: 500 }, engineering: { top: 1000, height: 600 } }, 280);
    const section = viewport.section("engineering");
    expect(chaptersProgress(section)).toBe(1);
    expect(section).toHaveAttribute("data-chapter-motion", "static");
    expect(frames.pending).toBe(0);
    act(() => setMatches(REDUCED_MOTION, false));
    frames.flush();
    expect(chaptersProgress(section)).toBe(.5);
    expect(section).toHaveAttribute("data-chapter-motion", "active");
    observers.ioUpdate(section, true);
    viewport.scroll(310);
    expect(frames.pending).toBe(1);
    act(() => setMatches(REDUCED_MOTION, true));
    expect(frames.pending).toBe(0);
    expect(chaptersProgress(section)).toBe(1);
    expect(section).toHaveAttribute("data-chapter-motion", "static");
    act(() => setMatches(REDUCED_MOTION, false));
    frames.flush();
    expect(chaptersProgress(section)).toBe(chapterProgress(690, 1000));
    unmount();
    expect(chaptersProgress(section)).toBe(1);
    expect(section).toHaveAttribute("data-chapter-motion", "static");
    expect(frames.pending).toBe(0);
  });
});
