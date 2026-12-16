import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import type { MotionFrame } from "./scene-pose";

const PERIOD_MS = 8000;
const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";
const FINE_QUERY = "(hover: hover) and (pointer: fine)";
const no = () => false;

function subscribeReduced(notify: () => void) {
  if (typeof window.matchMedia !== "function") return () => {};
  const query = window.matchMedia(REDUCE_QUERY);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

function reducedPreference() {
  return typeof window.matchMedia === "function" && window.matchMedia(REDUCE_QUERY).matches;
}

function subscribeHidden(notify: () => void) {
  document.addEventListener("visibilitychange", notify);
  return () => document.removeEventListener("visibilitychange", notify);
}

function hidden() {
  return document.hidden;
}

function normalizedPointer(x: number, y: number, rect: DOMRect) {
  if (rect.width <= 0 || rect.height <= 0 || !Number.isFinite(x) || !Number.isFinite(y)) {
    return { x: 0, y: 0 };
  }
  const clamp = (n: number) => Math.max(-1, Math.min(1, n));
  return {
    x: clamp(2 * (x - rect.left) / rect.width - 1),
    y: clamp(2 * (y - rect.top) / rect.height - 1),
  };
}

/** One clock for the sculpture. Frame updates go to a ref, never React state. */
export function useHeroMotion(ready: boolean) {
  const artRef = useRef<HTMLDivElement>(null);
  const pointerTarget = useRef({ x: 0, y: 0 });
  const pausedRef = useRef(false);
  const motionRef = useRef<MotionFrame>({ phase: 0, pointerX: 0, pointerY: 0 });
  // Server snapshots and prerendered markup do not depend on browser APIs.
  const reduced = useSyncExternalStore(subscribeReduced, reducedPreference, no);
  const pageHidden = useSyncExternalStore(subscribeHidden, hidden, no);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(true);
  const [revision, setRevision] = useState(0);
  const playing = ready && !paused && !reduced;
  const active = playing && inView && !pageHidden;

  // Leave returns the target to neutral through the existing ambient loop.
  // When paused, only the target changes — the sculpture remains frozen.
  const onPointerLeave = useCallback(() => {
    pointerTarget.current = { x: 0, y: 0 };
  }, []);

  const pause = useCallback(() => {
    pausedRef.current = true;
    setPaused(true);
    setRevision((value) => value + 1);
  }, []);

  const reset = useCallback(() => {
    motionRef.current = { phase: 0, pointerX: 0, pointerY: 0 };
    pointerTarget.current = { x: 0, y: 0 };
    pause();
  }, [pause]);

  const toggle = useCallback(() => {
    if (!ready || reduced) return;
    if (playing) pause();
    else {
      pausedRef.current = false;
      setPaused(false);
    }
  }, [pause, playing, ready, reduced]);

  useEffect(() => {
    const element = artRef.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      setInView(entry?.isIntersecting ?? true);
    }, { threshold: 0.03 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!active) return;
    let request = 0;
    let lastTime: number | null = null;
    const tick = (now: number) => {
      if (pausedRef.current) return;
      if (lastTime !== null) {
        const elapsed = Math.max(0, Math.min(100, now - lastTime));
        const frame = motionRef.current;
        frame.phase = (frame.phase + elapsed / PERIOD_MS) % 1;
        const ease = 1 - Math.exp(-elapsed / 90);
        frame.pointerX += (pointerTarget.current.x - frame.pointerX) * ease;
        frame.pointerY += (pointerTarget.current.y - frame.pointerY) * ease;
      }
      lastTime = now;
      request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(request);
    };
  }, [active]);

  const onPointerMove = useCallback((event: PointerEvent<HTMLElement>) => {
    if (!active || reduced || event.pointerType !== "mouse" || typeof matchMedia !== "function" || !matchMedia(FINE_QUERY).matches) return;
    const position = normalizedPointer(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect());
    pointerTarget.current = position;
  }, [active, reduced]);

  return {
    artRef, motionRef, playing, active, reduced, inView, pageHidden, revision,
    pause, toggle, reset, onPointerMove, onPointerLeave,
  };
}
