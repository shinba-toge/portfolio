"use client";

import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { REDUCED_MOTION_QUERY } from "./use-project-transition";

type ParallaxLayer = Readonly<{
  xVariable: string;
  yVariable: string;
  xDistance: number;
  yDistance: number;
}>;

const PRECISE_POINTER_QUERY = "(hover: hover) and (pointer: fine)";

function normalizePosition(position: number, start: number, size: number) {
  return Math.max(-1, Math.min(1, (2 * (position - start)) / size - 1));
}

/** Move decorative layers without rerendering the page for each pointer event. */
export function useParallax(
  ref: RefObject<HTMLDivElement | null>,
  layers: readonly ParallaxLayer[],
  enabled = true,
) {
  const frame = useRef<number | null>(null);
  const latestPosition = useRef<{ x: number; y: number } | null>(null);
  const media = useRef<{
    reduced: MediaQueryList;
    precise: MediaQueryList;
  } | null>(null);

  const reset = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    latestPosition.current = null;

    const element = ref.current;
    if (!element) return;

    for (const layer of layers) {
      element.style.setProperty(layer.xVariable, "0px");
      element.style.setProperty(layer.yVariable, "0px");
    }
  }, [ref, layers]);

  useEffect(() => {
    const reduced = window.matchMedia(REDUCED_MOTION_QUERY);
    const precise = window.matchMedia(PRECISE_POINTER_QUERY);
    media.current = { reduced, precise };

    const onPreferenceChange = () => {
      if (reduced.matches || !precise.matches) reset();
    };

    reduced.addEventListener("change", onPreferenceChange);
    precise.addEventListener("change", onPreferenceChange);

    return () => {
      reduced.removeEventListener("change", onPreferenceChange);
      precise.removeEventListener("change", onPreferenceChange);
      media.current = null;
      reset();
    };
  }, [reset]);

  useEffect(() => {
    if (!enabled) reset();
  }, [enabled, reset]);

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const queries = media.current;
      if (
        !enabled ||
        !queries ||
        queries.reduced.matches ||
        !queries.precise.matches ||
        event.pointerType !== "mouse"
      ) {
        return;
      }

      latestPosition.current = { x: event.clientX, y: event.clientY };
      if (frame.current !== null) return;

      frame.current = requestAnimationFrame(() => {
        frame.current = null;
        const element = ref.current;
        const position = latestPosition.current;
        if (!element || !position) return;

        const rect = element.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        const x = normalizePosition(position.x, rect.left, rect.width);
        const y = normalizePosition(position.y, rect.top, rect.height);

        for (const layer of layers) {
          element.style.setProperty(
            layer.xVariable,
            `${(x * layer.xDistance).toFixed(1)}px`,
          );
          element.style.setProperty(
            layer.yVariable,
            `${(y * layer.yDistance).toFixed(1)}px`,
          );
        }
      });
    },
    [enabled, layers, ref],
  );

  return { onPointerMove, onPointerLeave: reset, reset };
}
