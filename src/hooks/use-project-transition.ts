"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { wrapIndex } from "@/lib/wrap-index";

export type TransitionPhase = "idle" | "wipe";

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
// Keep the preview-only wipe duration aligned with globals.css.
const SETTLE_MS = 320;

export function useProjectTransition(count: number) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [phase, setPhase] = useState<TransitionPhase>("idle");
  const [transitionId, setTransitionId] = useState(0);
  const target = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const settle = useCallback(() => {
    clearTimer();
    setPhase("idle");
  }, [clearTimer]);

  const select = useCallback(
    (index: number) => {
      const nextIndex = wrapIndex(index, count);
      if (nextIndex === target.current) return;

      // Keep rapid interactions in sync even before React renders the new selection.
      target.current = nextIndex;
      setActiveIndex(nextIndex);
      clearTimer();

      if (window.matchMedia(REDUCED_MOTION_QUERY).matches) {
        settle();
        return;
      }

      setTransitionId((id) => id + 1);
      setPhase("wipe");
      timer.current = setTimeout(settle, SETTLE_MS);
    },
    [clearTimer, count, settle],
  );

  const move = useCallback(
    (delta: number) => select(target.current + delta),
    [select],
  );

  useEffect(() => {
    const query = window.matchMedia(REDUCED_MOTION_QUERY);
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) settle();
    };

    query.addEventListener("change", onChange);

    return () => {
      query.removeEventListener("change", onChange);
      clearTimer();
    };
  }, [clearTimer, settle]);

  return { activeIndex, phase, transitionId, select, move };
}
