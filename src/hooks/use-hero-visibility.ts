"use client";

import { type RefObject, useEffect } from "react";

/** Stop the decorative loop while the hero or document is not visible. */
export function useHeroVisibility(ref: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const hero = ref.current;
    if (!hero) return;

    const updateVisibility = () => {
      hero.dataset.pageHidden = String(document.hidden);
    };

    updateVisibility();
    document.addEventListener("visibilitychange", updateVisibility);

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            ([entry]) => {
              if (entry) hero.dataset.inView = String(entry.isIntersecting);
            },
            { threshold: 0.03 },
          )
        : null;

    observer?.observe(hero);

    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, [ref]);
}
