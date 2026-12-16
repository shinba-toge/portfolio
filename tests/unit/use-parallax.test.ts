import { act, renderHook } from "@testing-library/react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useParallax } from "@/hooks/use-parallax";
import { listenerCount, REDUCED_MOTION, setMatches } from "./media";

const PRECISE_POINTER = "(hover: hover) and (pointer: fine)";
const layers = [
  { xVariable: "--far-x", yVariable: "--far-y", xDistance: 11, yDistance: 8 },
  { xVariable: "--near-x", yVariable: "--near-y", xDistance: -6, yDistance: -5 },
] as const;

function pointer(clientX: number, clientY: number, pointerType = "mouse") {
  return { clientX, clientY, pointerType } as ReactPointerEvent<HTMLDivElement>;
}

function setupElement() {
  const element = document.createElement("div");
  const ref: { current: HTMLDivElement | null } = { current: element };
  const rectSpy = vi.spyOn(element, "getBoundingClientRect")
    .mockReturnValue(new DOMRect(100, 50, 200, 100));
  const value = (key: string) => element.style.getPropertyValue(key);
  return { element, ref, rectSpy, value };
}

function mockFrames() {
  const pending = new Map<number, FrameRequestCallback>();
  let nextId = 0;
  const request = vi.fn((callback: FrameRequestCallback) => {
    const id = ++nextId;
    pending.set(id, callback);
    return id;
  });
  const cancel = vi.fn((id: number) => pending.delete(id));
  vi.stubGlobal("requestAnimationFrame", request);
  vi.stubGlobal("cancelAnimationFrame", cancel);
  const flush = () => {
    for (const [id, callback] of [...pending]) {
      pending.delete(id);
      callback(0);
    }
  };
  return { request, cancel, pending, flush };
}

function expectReset(value: (key: string) => string) {
  for (const layer of layers) {
    expect(value(layer.xVariable)).toBe("0px");
    expect(value(layer.yVariable)).toBe("0px");
  }
}

describe("useParallax", () => {
  beforeEach(() => setMatches(PRECISE_POINTER, true));

  it("coalesces pointer moves into one frame and maps the latest position with clamping", () => {
    const { ref, value } = setupElement();
    const frames = mockFrames();
    const { result } = renderHook(() => useParallax(ref, layers));

    act(() => {
      result.current.onPointerMove(pointer(150, 75));
      result.current.onPointerMove(pointer(400, 0));
    });
    expect(frames.request).toHaveBeenCalledTimes(1);
    act(() => frames.flush());
    expect(value("--far-x")).toBe("11.0px");
    expect(value("--far-y")).toBe("-8.0px");
    expect(value("--near-x")).toBe("-6.0px");
    expect(value("--near-y")).toBe("5.0px");
  });

  it("cancels a pending frame and resets every layer when the pointer leaves", () => {
    const { ref, value } = setupElement();
    const frames = mockFrames();
    const { result } = renderHook(() => useParallax(ref, layers));
    act(() => result.current.onPointerMove(pointer(300, 150)));
    act(() => frames.flush());
    expect(value("--far-x")).toBe("11.0px");

    act(() => result.current.onPointerMove(pointer(100, 50)));
    expect(frames.pending.size).toBe(1);
    act(() => result.current.onPointerLeave());
    expect(frames.cancel).toHaveBeenCalled();
    expect(frames.pending.size).toBe(0);
    expectReset(value);
  });

  it("ignores touch input, coarse pointers, and reduced-motion preferences", () => {
    const { ref } = setupElement();
    const frames = mockFrames();
    const { result } = renderHook(() => useParallax(ref, layers));
    act(() => result.current.onPointerMove(pointer(200, 100, "touch")));
    act(() => setMatches(PRECISE_POINTER, false));
    act(() => result.current.onPointerMove(pointer(200, 100)));
    act(() => setMatches(PRECISE_POINTER, true));
    act(() => setMatches(REDUCED_MOTION, true));
    act(() => result.current.onPointerMove(pointer(200, 100)));
    expect(frames.request).not.toHaveBeenCalled();
  });

  it("resets active displacement when motion is disabled or preferences change", () => {
    const { ref, value } = setupElement();
    const frames = mockFrames();
    const { result, rerender } = renderHook(
      ({ enabled }) => useParallax(ref, layers, enabled),
      { initialProps: { enabled: true } },
    );
    act(() => result.current.onPointerMove(pointer(300, 150)));
    act(() => frames.flush());
    expect(value("--far-x")).toBe("11.0px");
    rerender({ enabled: false });
    expectReset(value);
    frames.request.mockClear();
    act(() => result.current.onPointerMove(pointer(300, 150)));
    expect(frames.request).not.toHaveBeenCalled();

    rerender({ enabled: true });
    act(() => result.current.onPointerMove(pointer(300, 150)));
    act(() => frames.flush());
    expect(value("--far-x")).toBe("11.0px");
    act(() => setMatches(REDUCED_MOTION, true));
    expectReset(value);

    act(() => setMatches(REDUCED_MOTION, false));
    act(() => result.current.onPointerMove(pointer(300, 150)));
    act(() => frames.flush());
    act(() => setMatches(PRECISE_POINTER, false));
    expectReset(value);
  });

  it("guards missing elements or zero-sized bounds and cleans up on unmount", () => {
    const { ref, rectSpy, value } = setupElement();
    const frames = mockFrames();
    const { result, unmount } = renderHook(() => useParallax(ref, layers));
    rectSpy.mockReturnValue(new DOMRect(100, 50, 0, 100));
    act(() => result.current.onPointerMove(pointer(300, 150)));
    act(() => frames.flush());
    expect(value("--far-x")).toBe("");
    rectSpy.mockReturnValue(new DOMRect(100, 50, 200, 0));
    act(() => result.current.onPointerMove(pointer(300, 150)));
    act(() => frames.flush());
    expect(value("--far-x")).toBe("");

    act(() => result.current.onPointerMove(pointer(300, 150)));
    ref.current = null;
    act(() => frames.flush());
    act(() => result.current.reset());

    act(() => result.current.onPointerMove(pointer(300, 150)));
    expect(frames.pending.size).toBe(1);
    expect(listenerCount(REDUCED_MOTION)).toBe(1);
    expect(listenerCount(PRECISE_POINTER)).toBe(1);
    unmount();
    expect(frames.pending.size).toBe(0);
    expect(listenerCount(REDUCED_MOTION)).toBe(0);
    expect(listenerCount(PRECISE_POINTER)).toBe(0);
  });
});
