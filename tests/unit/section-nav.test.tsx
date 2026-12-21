import { act, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SectionNav } from "@/components/editorial/section-nav";

function mockObserver() {
  let callback: IntersectionObserverCallback | undefined;
  const observe = vi.fn();
  const disconnect = vi.fn();
  class Observer {
    constructor(listener: IntersectionObserverCallback) { callback = listener; }
    observe = observe;
    disconnect = disconnect;
  }
  vi.stubGlobal("IntersectionObserver", Observer);
  function update(target: Element, isIntersecting: boolean, bottom: number) {
    if (!callback) throw new Error("Observer missing");
    act(() => callback!([{
      target,
      isIntersecting,
      boundingClientRect: { bottom },
    } as IntersectionObserverEntry], {} as IntersectionObserver));
  }
  return { observe, disconnect, update };
}

describe("SectionNav", () => {
  it("is inaccessible until the hero has passed; reveals anchors and hides again toward top", () => {
    const observer = mockObserver();
    const { container, unmount } = render(<><section id="home" /><SectionNav /></>);
    const hero = container.querySelector("#home")!;
    const nav = container.querySelector<HTMLElement>("[data-section-nav]")!;
    expect(observer.observe).toHaveBeenCalledWith(hero);
    expect(nav).not.toBeVisible();
    expect(screen.queryByRole("navigation", { name: "ページ内ナビゲーション" })).not.toBeInTheDocument();

    observer.update(hero, false, 1000); // Hero is below the viewport, not yet passed.
    expect(nav).not.toBeVisible();
    observer.update(hero, true, 30);
    expect(nav).not.toBeVisible();
    observer.update(hero, false, -1);
    expect(screen.getByRole("navigation", { name: "ページ内ナビゲーション" })).toBeVisible();
    const links = within(nav).getAllByRole("link");
    const destinations = [
      ["Engineering", "#engineering"], ["Works", "#works"], ["Shorts", "#shorts"], ["About", "#about"],
      ["Contact", "#contact"], ["GitHub", "#github"], ["Top", "#top"],
    ];
    expect(links).toHaveLength(destinations.length);
    destinations.forEach(([name, href], index) => {
      expect(links[index]).toHaveAccessibleName(name);
      expect(links[index]).toHaveAttribute("href", href);
    });
    observer.update(hero, true, 100);
    expect(nav).not.toBeVisible();
    unmount();
    expect(observer.disconnect).toHaveBeenCalledTimes(1);
  });

  it("reserves the measured navigation height and updates it when text wraps", () => {
    const io = mockObserver();
    let resizeCallback: ResizeObserverCallback | undefined;
    const observe = vi.fn();
    const disconnect = vi.fn();
    class Resize {
      constructor(listener: ResizeObserverCallback) { resizeCallback = listener; }
      observe = observe;
      disconnect = disconnect;
    }
    vi.stubGlobal("ResizeObserver", Resize);

    const { container } = render(<><section id="home" /><SectionNav /></>);
    const hero = container.querySelector("#home")!;
    const nav = container.querySelector<HTMLElement>("[data-section-nav]")!;
    const rect = vi.spyOn(nav, "getBoundingClientRect").mockReturnValue({ bottom: 100 } as DOMRect);
    const offset = () => document.documentElement.style.getPropertyValue("--section-nav-offset");

    io.update(document.createElement("div"), false, -1); // Unrelated observer entry.
    expect(nav).not.toBeVisible();
    io.update(hero, false, -1);
    expect(offset()).toBe("112px");
    expect(observe).toHaveBeenCalledWith(nav);
    rect.mockReturnValue({ bottom: 150.4 } as DOMRect);
    act(() => resizeCallback?.([], {} as ResizeObserver));
    expect(offset()).toBe("163px");
    io.update(hero, true, 300);
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(offset()).toBe("");
  });

  it("does not introduce fixed navigation when IntersectionObserver is unavailable", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const { container } = render(<><section id="home" /><SectionNav /></>);
    expect(container.querySelector("[data-section-nav]")).toHaveAttribute("hidden");
  });

  it("leaves navigation hidden if the hero is absent", () => {
    const observer = mockObserver();
    const { container } = render(<SectionNav />);
    expect(observer.observe).not.toHaveBeenCalled();
    expect(container.querySelector("[data-section-nav]")).toHaveAttribute("hidden");
  });
});
