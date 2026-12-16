import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useHeroVisibility } from "@/hooks/use-hero-visibility";

function mockObserver() {
  const observe = vi.fn();
  const disconnect = vi.fn();
  let listener: IntersectionObserverCallback | undefined;

  class Observer {
    constructor(callback: IntersectionObserverCallback) {
      listener = callback;
    }
    observe = observe;
    disconnect = disconnect;
  }

  vi.stubGlobal("IntersectionObserver", Observer);

  function update(entries: IntersectionObserverEntry[]) {
    if (!listener) throw new Error("IntersectionObserver was not created");
    listener(entries, {} as IntersectionObserver);
  }

  return { observe, disconnect, update };
}

describe("useHeroVisibility", () => {
  it("tracks the observed hero, document visibility, and removes subscriptions when unmounted", () => {
    const hero = document.createElement("div");
    const ref = { current: hero };
    const observer = mockObserver();
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    const { unmount } = renderHook(() => useHeroVisibility(ref));

    expect(observer.observe).toHaveBeenCalledWith(hero);
    expect(hero.dataset.pageHidden).toBe("false");
    act(() => observer.update([{ isIntersecting: false } as IntersectionObserverEntry]));
    expect(hero.dataset.inView).toBe("false");
    act(() => observer.update([]));
    expect(hero.dataset.inView).toBe("false");
    act(() => observer.update([{ isIntersecting: true } as IntersectionObserverEntry]));
    expect(hero.dataset.inView).toBe("true");

    hidden.mockReturnValue(true);
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(hero.dataset.pageHidden).toBe("true");

    unmount();
    expect(observer.disconnect).toHaveBeenCalledTimes(1);
    hidden.mockReturnValue(false);
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(hero.dataset.pageHidden).toBe("true");
  });

  it("still tracks document visibility when IntersectionObserver is unavailable", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const hero = document.createElement("div");
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    renderHook(() => useHeroVisibility({ current: hero }));
    expect(hero.dataset.pageHidden).toBe("false");
    expect(hero.dataset.inView).toBeUndefined();
    hidden.mockReturnValue(true);
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(hero.dataset.pageHidden).toBe("true");
  });

  it("does not observe a missing hero element", () => {
    const observer = mockObserver();
    const ref = { current: null };
    const { unmount } = renderHook(() => useHeroVisibility(ref));
    expect(observer.observe).not.toHaveBeenCalled();
    unmount();
    expect(observer.disconnect).not.toHaveBeenCalled();
  });
});
