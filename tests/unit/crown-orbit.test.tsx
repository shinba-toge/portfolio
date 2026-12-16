import { act, renderHook } from "@testing-library/react";
import type { KeyboardEvent, MouseEvent, PointerEvent } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dragOrientation, useCrystalOrbit } from "@/components/crown/orbit";

let frames: Map<number, FrameRequestCallback>;
let nextFrame: number;
let time: number;
function step(ms: number) {
  act(() => {
    time += ms;
    const pending = [...frames.values()];
    frames.clear();
    for (const fn of pending) fn(time);
  });
}

function surface() {
  const element = document.createElement("div");
  const captured = new Set<number>();
  element.setPointerCapture = vi.fn(id => { captured.add(id); });
  element.hasPointerCapture = vi.fn(id => captured.has(id));
  element.releasePointerCapture = vi.fn(id => { captured.delete(id); });
  return element;
}
function pointer(element: HTMLElement, x: number, y: number, options: Partial<PointerEvent<HTMLElement>> = {}) {
  return {
    currentTarget: element, pointerId: 1, clientX: x, clientY: y, button: 0,
    isPrimary: true, pointerType: "mouse", timeStamp: time,
    preventDefault: vi.fn(), ...options,
  } as unknown as PointerEvent<HTMLElement>;
}
function key(value: string, options: Partial<KeyboardEvent<HTMLElement>> = {}) {
  return { key: value, repeat: false, preventDefault: vi.fn(), ...options } as unknown as KeyboardEvent<HTMLElement>;
}

beforeEach(() => {
  frames = new Map();
  nextFrame = 1;
  time = 0;
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => {
    const id = nextFrame++;
    frames.set(id, fn);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => { frames.delete(id); });
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("drag geometry", () => {
  it("translates pixels to yaw/pitch and clamps pitch", () => {
    expect(dragOrientation({ yaw: 0, pitch: 0 }, 100, 100).yaw).toBeGreaterThan(.5);
    expect(dragOrientation({ yaw: 0, pitch: 0 }, 100, 10_000).pitch).toBeLessThan(.7);
    expect(dragOrientation({ yaw: 0, pitch: 0 }, -100, -10_000).pitch).toBeGreaterThan(-.7);
    expect(dragOrientation({ yaw: 1, pitch: 0 }, -100, 0).yaw).toBeLessThan(1);
  });
});

describe("crystal orbit", () => {
  it("gives a tap a visible inertial turn with finite frame work", () => {
    const onInteract = vi.fn();
    const { result } = renderHook(() => useCrystalOrbit({ reduced: false, onInteract }));
    const el = surface();
    act(() => result.current.handlers.onPointerDown(pointer(el, 60, 60)));
    expect(el.setPointerCapture).toHaveBeenCalledWith(1);
    act(() => result.current.handlers.onPointerUp(pointer(el, 62, 61)));
    expect(el.releasePointerCapture).toHaveBeenCalledWith(1);
    expect(onInteract).toHaveBeenCalledOnce();
    expect(result.current.active).toBe(true);
    step(16);
    step(300);
    expect(result.current.orientation.current.yaw).toBeGreaterThan(0);
    expect(result.current.orientation.current.yaw).toBeLessThan(2 * Math.PI);
    const early = result.current.orientation.current.yaw;
    step(1100);
    expect(result.current.orientation.current.yaw).toBeGreaterThan(early);
    expect(result.current.active).toBe(true);
    step(5000);
    expect(result.current.orientation.current.yaw).toBeGreaterThan(2 * Math.PI);
    expect(result.current.orientation.current.yaw).toBeLessThan(4 * Math.PI);
    expect(result.current.active).toBe(false);
    expect(frames.size).toBe(0);
  });

  it("uses drag direction, clamps pitch, captures and settles instead of tap-spinning", () => {
    const el = surface();
    const { result } = renderHook(() => useCrystalOrbit({ reduced: false, onInteract: vi.fn() }));
    act(() => result.current.handlers.onPointerDown(pointer(el, 100, 100)));
    act(() => result.current.handlers.onPointerMove(pointer(el, 102, 101)));
    expect(result.current.orientation.current.yaw).toBe(0);
    time = 100;
    act(() => result.current.handlers.onPointerMove(pointer(el, 220, 900)));
    expect(result.current.dragging).toBe(true);
    expect(result.current.orientation.current.yaw).toBeGreaterThan(.6);
    expect(result.current.orientation.current.pitch).toBeLessThan(.7);
    act(() => result.current.handlers.onPointerUp(pointer(el, 220, 900)));
    const releaseYaw = result.current.orientation.current.yaw;
    step(16);
    step(1000);
    expect(result.current.dragging).toBe(false);
    expect(result.current.active).toBe(true);
    expect(result.current.orientation.current.yaw).toBeGreaterThan(releaseYaw + 1);
    step(5000);
    expect(result.current.active).toBe(false);
    expect(result.current.orientation.current.pitch).toBeLessThan(.7);
    expect(frames.size).toBe(0);
  });

  it.each([1, -1])("flings for multiple visible turns in drag direction %s then decays to a stop", (direction) => {
    const el = surface();
    const { result } = renderHook(() => useCrystalOrbit({ reduced: false, onInteract: vi.fn() }));
    act(() => result.current.handlers.onPointerDown(pointer(el, 200, 100)));
    time = 40;
    act(() => result.current.handlers.onPointerMove(pointer(el, 200 + 150 * direction, 100)));
    act(() => result.current.handlers.onPointerUp(pointer(el, 200 + 150 * direction, 100)));
    const releaseYaw = result.current.orientation.current.yaw;
    step(16);
    step(280);
    const first = (result.current.orientation.current.yaw - releaseYaw) * direction;
    expect(first).toBeGreaterThan(2);
    expect(result.current.active).toBe(true);
    step(280);
    const second = (result.current.orientation.current.yaw - releaseYaw) * direction - first;
    expect(second).toBeGreaterThan(0);
    expect(second).toBeLessThan(first);
    step(1000);
    expect((result.current.orientation.current.yaw - releaseYaw) * direction).toBeGreaterThan(2 * Math.PI);
    expect(result.current.active).toBe(true);
    step(6000);
    const end = result.current.orientation.current.yaw;
    expect((end - releaseYaw) * direction).toBeLessThan(6 * Math.PI);
    expect(result.current.active).toBe(false);
    expect(frames.size).toBe(0);
    step(1200);
    expect(result.current.orientation.current.yaw).toBe(end);
  });

  it("keeps a slow release modest and cancels a held release or explicit stop", () => {
    const el = surface();
    const { result } = renderHook(() => useCrystalOrbit({ reduced: false, onInteract: vi.fn() }));
    act(() => result.current.handlers.onPointerDown(pointer(el, 20, 20)));
    time = 1000;
    act(() => result.current.handlers.onPointerMove(pointer(el, 100, 20)));
    act(() => result.current.handlers.onPointerUp(pointer(el, 100, 20)));
    const release = result.current.orientation.current.yaw;
    step(16);
    step(5000);
    expect(result.current.orientation.current.yaw - release).toBeLessThan(1);
    expect(result.current.active).toBe(false);
    act(() => result.current.handlers.onPointerDown(pointer(el, 20, 20)));
    time += 40;
    act(() => result.current.handlers.onPointerMove(pointer(el, 180, 20)));
    time += 200;
    act(() => result.current.handlers.onPointerUp(pointer(el, 180, 20)));
    expect(result.current.active).toBe(false);
    expect(frames.size).toBe(0);
    act(() => result.current.handlers.onKeyDown(key("Enter")));
    step(16);
    step(200);
    act(() => result.current.stop());
    const end = result.current.orientation.current.yaw;
    expect(result.current.active).toBe(false);
    step(1000);
    expect(result.current.orientation.current.yaw).toBe(end);
  });

  it("follows the last negative drag for subsequent taps and virtual activation, and regrab cancels momentum", () => {
    const el = surface();
    const { result, rerender } = renderHook(({ reduced }) => useCrystalOrbit({ reduced, onInteract: vi.fn() }), { initialProps: { reduced: false } });
    act(() => result.current.handlers.onPointerDown(pointer(el, 200, 40)));
    time = 35;
    act(() => result.current.handlers.onPointerMove(pointer(el, 60, 40)));
    act(() => result.current.handlers.onPointerUp(pointer(el, 60, 40)));
    step(16);
    step(250);
    const before = result.current.orientation.current.yaw;
    act(() => result.current.handlers.onPointerDown(pointer(el, 60, 40)));
    step(2000);
    expect(result.current.orientation.current.yaw).toBe(before);
    act(() => result.current.handlers.onPointerUp(pointer(el, 60, 40)));
    step(16);
    step(400);
    expect(result.current.orientation.current.yaw).toBeLessThan(before - 1);
    const virtualStart = result.current.orientation.current.yaw;
    act(() => result.current.handlers.onClick({ detail: 0 } as MouseEvent<HTMLElement>));
    step(16);
    step(400);
    expect(result.current.orientation.current.yaw).toBeLessThan(virtualStart);
    rerender({ reduced: true });
    const reducedStart = result.current.orientation.current.yaw;
    act(() => result.current.handlers.onKeyDown(key("Enter")));
    expect(result.current.orientation.current.yaw).toBeCloseTo(reducedStart - Math.PI / 2);
    expect(result.current.active).toBe(false);
    expect(frames.size).toBe(0);
  });

  it("ignores a second pointer and vertical touch scrolling", () => {
    const el = surface();
    const onInteract = vi.fn();
    const { result } = renderHook(() => useCrystalOrbit({ reduced: true, onInteract }));
    act(() => result.current.handlers.onPointerDown(pointer(el, 10, 10, { pointerType: "touch" })));
    act(() => result.current.handlers.onPointerDown(pointer(el, 20, 20, { pointerId: 2, isPrimary: false })));
    act(() => result.current.handlers.onPointerMove(pointer(el, 100, 100, { pointerId: 2 })));
    expect(result.current.orientation.current.yaw).toBe(0);
    act(() => result.current.handlers.onPointerMove(pointer(el, 12, 90, { pointerType: "touch" })));
    act(() => result.current.handlers.onPointerUp(pointer(el, 12, 90, { pointerType: "touch" })));
    expect(result.current.orientation.current).toEqual({ yaw: 0, pitch: 0 });
    expect(result.current.active).toBe(false);
    expect(onInteract).toHaveBeenCalledOnce();
  });

  it("uses a reduced-motion quarter turn and supports keyboard rotation/reset", () => {
    const el = surface();
    const interact = vi.fn();
    const { result } = renderHook(() => useCrystalOrbit({ reduced: true, onInteract: interact }));
    act(() => result.current.handlers.onPointerDown(pointer(el, 10, 10)));
    act(() => result.current.handlers.onPointerUp(pointer(el, 10, 10)));
    expect(result.current.orientation.current.yaw).toBeCloseTo(Math.PI / 2);
    expect(frames.size).toBe(0);
    const right = key("ArrowRight");
    act(() => result.current.handlers.onKeyDown(right));
    expect(right.preventDefault).toHaveBeenCalledOnce();
    expect(result.current.orientation.current.yaw).toBeGreaterThan(Math.PI / 2);
    act(() => result.current.handlers.onKeyDown(key("ArrowUp")));
    expect(result.current.orientation.current.pitch).not.toBe(0);
    act(() => result.current.handlers.onKeyDown(key("Enter")));
    expect(result.current.orientation.current.yaw).toBeGreaterThan(Math.PI);
    expect(result.current.active).toBe(false);
    const revision = result.current.revision;
    act(() => result.current.reset());
    expect(result.current.orientation.current).toEqual({ yaw: 0, pitch: 0 });
    expect(result.current.revision).toBeGreaterThan(revision);
  });

  it("keeps a horizontal touch drag direct even after vertical movement and releases without inertia when reduced", () => {
    const el = surface();
    const onInteract = vi.fn();
    const { result } = renderHook(() => useCrystalOrbit({ reduced: true, onInteract }));
    act(() => result.current.handlers.onPointerDown(pointer(el, 0, 0, { button: 2 })));
    expect(onInteract).not.toHaveBeenCalled();
    act(() => result.current.handlers.onPointerDown(pointer(el, 0, 0, { pointerType: "touch" })));
    act(() => result.current.handlers.onPointerDown(pointer(el, 0, 0, { pointerId: 2 })));
    act(() => result.current.handlers.onPointerMove(pointer(el, 60, 12, { pointerType: "touch" })));
    act(() => result.current.handlers.onPointerMove(pointer(el, 120, 90, { pointerType: "touch" })));
    act(() => result.current.handlers.onPointerCancel(pointer(el, 120, 90, { pointerId: 2 })));
    expect(result.current.dragging).toBe(true);
    expect(result.current.orientation.current.yaw).toBeCloseTo(1.08);
    expect(result.current.orientation.current.pitch).toBe(0);
    act(() => result.current.handlers.onPointerUp(pointer(el, 120, 90, { pointerType: "touch" })));
    expect(result.current.active).toBe(false);
    expect(frames.size).toBe(0);
    expect(onInteract).toHaveBeenCalledOnce();
  });

  it("activates virtual screen-reader clicks without double-spinning a physical tap", () => {
    const el = surface();
    const onInteract = vi.fn();
    const { result } = renderHook(() => useCrystalOrbit({ reduced: true, onInteract }));
    act(() => result.current.handlers.onPointerDown(pointer(el, 10, 10)));
    act(() => result.current.handlers.onPointerUp(pointer(el, 10, 10)));
    expect(result.current.orientation.current.yaw).toBeCloseTo(Math.PI / 2);
    act(() => result.current.handlers.onClick({ detail: 1 } as MouseEvent<HTMLElement>));
    expect(result.current.orientation.current.yaw).toBeCloseTo(Math.PI / 2);
    expect(onInteract).toHaveBeenCalledOnce();
    act(() => result.current.handlers.onClick({ detail: 0 } as MouseEvent<HTMLElement>));
    expect(result.current.orientation.current.yaw).toBeCloseTo(Math.PI);
    expect(onInteract).toHaveBeenCalledTimes(2);
  });

  it("leaves unrelated shortcuts alone and supports reversing keyboard direction", () => {
    const onInteract = vi.fn();
    const { result } = renderHook(() => useCrystalOrbit({ reduced: false, onInteract }));
    const shortcut = key("ArrowLeft", { ctrlKey: true });
    const unknown = key("x");
    act(() => result.current.handlers.onKeyDown(shortcut));
    act(() => result.current.handlers.onKeyDown(unknown));
    act(() => result.current.handlers.onKeyDown(key("Enter", { repeat: true })));
    expect(onInteract).not.toHaveBeenCalled();
    expect(shortcut.preventDefault).not.toHaveBeenCalled();
    expect(unknown.preventDefault).not.toHaveBeenCalled();
    act(() => result.current.handlers.onKeyDown(key("ArrowLeft")));
    act(() => result.current.handlers.onKeyDown(key("ArrowDown")));
    expect(result.current.orientation.current.yaw).toBeLessThan(0);
    expect(result.current.orientation.current.pitch).toBeGreaterThan(0);
  });

  it("clears an active spin when the document becomes hidden", () => {
    const hidden = vi.spyOn(document, "hidden", "get");
    hidden.mockReturnValue(false);
    const { result } = renderHook(() => useCrystalOrbit({ reduced: false, onInteract: vi.fn() }));
    act(() => result.current.handlers.onKeyDown(key("Enter")));
    step(16);
    step(180);
    const yaw = result.current.orientation.current.yaw;
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(result.current.active).toBe(true);
    hidden.mockReturnValue(true);
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(result.current.active).toBe(false);
    expect(frames.size).toBe(0);
    step(1200);
    expect(result.current.orientation.current.yaw).toBe(yaw);
    hidden.mockRestore();
  });

  it("cancels pointer capture or active spin cleanly, including reduced setting change/unmount", () => {
    const el = surface();
    const { result, rerender, unmount } = renderHook(({ reduced }) => useCrystalOrbit({ reduced, onInteract: vi.fn() }), { initialProps: { reduced: false } });
    act(() => result.current.handlers.onPointerDown(pointer(el, 0, 0)));
    act(() => result.current.handlers.onPointerCancel(pointer(el, 0, 0)));
    expect(result.current.active).toBe(false);
    expect(result.current.dragging).toBe(false);
    expect(el.hasPointerCapture(1)).toBe(false);
    act(() => result.current.handlers.onPointerDown(pointer(el, 0, 0)));
    act(() => result.current.handlers.onLostPointerCapture(pointer(el, 0, 0)));
    expect(result.current.active).toBe(false);
    act(() => result.current.handlers.onKeyDown(key(" ")));
    expect(result.current.active).toBe(true);
    step(16);
    step(250);
    const yaw = result.current.orientation.current.yaw;
    rerender({ reduced: true });
    expect(result.current.active).toBe(false);
    expect(frames.size).toBe(0);
    step(1000);
    expect(result.current.orientation.current.yaw).toBe(yaw);
    rerender({ reduced: false });
    act(() => result.current.handlers.onKeyDown(key("Enter")));
    expect(frames.size).toBe(1);
    unmount();
    expect(frames.size).toBe(0);
  });
});
