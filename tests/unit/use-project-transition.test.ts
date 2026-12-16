import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useProjectTransition } from "@/hooks/use-project-transition";
import { REDUCED_MOTION, setMatches } from "./media";

describe("useProjectTransition", () => {
  it("starts with the first project and no animation", () => {
    const { result } = renderHook(() => useProjectTransition(3));
    expect(result.current.activeIndex).toBe(0);
    expect(result.current.phase).toBe("idle");
  });

  it("commits immediately and finishes the preview wipe within 350ms", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useProjectTransition(3));
    const initialId = result.current.transitionId;
    act(() => result.current.select(2));
    expect(result.current.phase).toBe("wipe");
    expect(result.current.activeIndex).toBe(2);
    expect(result.current.transitionId).not.toBe(initialId);
    act(() => vi.advanceTimersByTime(100));
    expect(result.current.activeIndex).toBe(2);
    expect(result.current.phase).toBe("wipe");
    act(() => vi.advanceTimersByTime(250));
    expect(result.current.phase).toBe("idle");
  });

  it("uses the most recent requested index for rapid wrap-around movement", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useProjectTransition(3));
    act(() => {
      result.current.move(-1);
      result.current.move(1);
      result.current.move(1);
    });
    expect(result.current.activeIndex).toBe(1);
    act(() => vi.advanceTimersByTime(350));
    expect(result.current.activeIndex).toBe(1);
    expect(result.current.phase).toBe("idle");

    act(() => result.current.move(2));
    act(() => vi.advanceTimersByTime(1_000));
    expect(result.current.activeIndex).toBe(0);
  });

  it("cancels a pending wipe before selecting a different project", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useProjectTransition(3));
    act(() => result.current.select(1));
    act(() => vi.advanceTimersByTime(200));
    act(() => result.current.select(2));
    expect(result.current.activeIndex).toBe(2);
    act(() => vi.advanceTimersByTime(150));
    expect(result.current.phase).toBe("wipe");
    expect(result.current.activeIndex).toBe(2);
    act(() => vi.advanceTimersByTime(200));
    expect(result.current.phase).toBe("idle");
    expect(result.current.activeIndex).toBe(2);
  });

  it("does not animate again when the same project is selected", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useProjectTransition(3));
    const initialId = result.current.transitionId;
    act(() => result.current.select(0));
    expect(result.current.transitionId).toBe(initialId);
    expect(result.current.phase).toBe("idle");
    expect(vi.getTimerCount()).toBe(0);

    act(() => result.current.select(1));
    const wipeId = result.current.transitionId;
    act(() => vi.advanceTimersByTime(200));
    act(() => result.current.select(1));
    expect(result.current.transitionId).toBe(wipeId);
    act(() => vi.advanceTimersByTime(150));
    expect(result.current.phase).toBe("idle");
    expect(result.current.activeIndex).toBe(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("updates immediately and wraps in reduced-motion mode", () => {
    vi.useFakeTimers();
    setMatches(REDUCED_MOTION, true);
    const { result } = renderHook(() => useProjectTransition(3));
    act(() => result.current.move(-1));
    expect(result.current.activeIndex).toBe(2);
    expect(result.current.phase).toBe("idle");
    act(() => result.current.move(1));
    expect(result.current.activeIndex).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("settles an active transition when reduced motion is enabled", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useProjectTransition(3));
    act(() => result.current.select(2));
    act(() => setMatches(REDUCED_MOTION, true));
    expect(result.current.activeIndex).toBe(2);
    expect(result.current.phase).toBe("idle");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("clears pending timers on unmount", () => {
    vi.useFakeTimers();
    const { result, unmount } = renderHook(() => useProjectTransition(3));
    act(() => result.current.select(1));
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
