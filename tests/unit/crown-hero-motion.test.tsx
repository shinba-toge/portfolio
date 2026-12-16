import { act, renderHook } from "@testing-library/react";
import type { PointerEvent } from "react";
import { describe, expect, it, vi } from "vitest";
import { useHeroMotion } from "@/components/crown/hero-motion";
import { setMatches } from "./media";

function frames() {
  let id = 0;
  let now = 0;
  const requests = new Map<number, FrameRequestCallback>();
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    requests.set(++id, callback);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (frame: number) => requests.delete(frame));
  return {
    step(ms: number) {
      now += ms;
      const callbacks = [...requests.values()];
      requests.clear();
      act(() => callbacks.forEach(callback => callback(now)));
    }
  };
}

const FINE_QUERY = "(hover: hover) and (pointer: fine)";
function pointer(x: number, y: number) {
  return {
    pointerType: "mouse",
    clientX: x,
    clientY: y,
    currentTarget: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }) },
  } as unknown as PointerEvent<HTMLElement>;
}

describe("CROWN ambient motion refinement", () => {
  it("freezes the exact ambient phase and pointer on pause and only zeros them on reset", () => {
    setMatches(FINE_QUERY, true);
    const clock = frames();
    const { result } = renderHook(() => useHeroMotion(true));
    act(() => result.current.onPointerMove(pointer(380, 20)));
    clock.step(16);
    clock.step(100);
    const before = { ...result.current.motionRef.current };
    expect(before.phase).toBeGreaterThan(0);
    expect(before.pointerX).toBeGreaterThan(0);
    expect(before.pointerY).toBeLessThan(0);
    act(() => result.current.pause());
    act(() => result.current.onPointerLeave());
    clock.step(100);
    expect(result.current.motionRef.current).toEqual(before);
    act(() => result.current.reset());
    expect(result.current.motionRef.current).toEqual({ phase: 0, pointerX: 0, pointerY: 0 });
  });

  it("eases an ambient pointer back to center without creating a new independent frame loop", () => {
    setMatches(FINE_QUERY, true);
    const clock = frames();
    const { result } = renderHook(() => useHeroMotion(true));
    act(() => result.current.onPointerMove(pointer(380, 20)));
    clock.step(16);
    clock.step(100);
    const before = result.current.motionRef.current.pointerX;
    expect(before).toBeGreaterThan(0);
    act(() => result.current.onPointerLeave());
    expect(result.current.motionRef.current.pointerX).toBe(before);
    clock.step(40);
    expect(result.current.motionRef.current.pointerX).toBeGreaterThan(0);
    expect(result.current.motionRef.current.pointerX).toBeLessThan(before);
    for(let i=0;i<12;i++) clock.step(100);
    expect(result.current.motionRef.current.pointerX).toBeCloseTo(0, 3);
  });
});
