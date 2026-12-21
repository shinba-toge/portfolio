"use client";

import { useEffect, useRef, useState } from "react";
import { shortVideos } from "@/data/portfolio";
import styles from "./section-nav.module.css";

const sectionLinks = [
  { href: "#engineering", label: "Engineering" },
  { href: "#works", label: "Works" },
  ...(shortVideos.length > 0 ? [{ href: "#shorts", label: "Shorts", wideOnly: true }] : []),
  { href: "#about", label: "About" },
  { href: "#contact", label: "Contact" },
  { href: "#github", label: "GitHub" },
] as const;

/** Native anchors in a compact navigation, shown only once the Hero has passed. */
export function SectionNav() {
  const [visible, setVisible] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const hero = document.getElementById("home");
    if (!hero || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      const entry = entries.find((candidate) => candidate.target === hero);
      if (entry) setVisible(!entry.isIntersecting && entry.boundingClientRect.bottom <= 0);
    }, { threshold: 0 });
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  // Keep native anchor/focus scrolling below the actual wrapping nav, and
  // preserve a CSS fallback before hydration or when ResizeObserver is absent.
  useEffect(() => {
    const nav = navRef.current;
    if (!visible || !nav) return;
    const root = document.documentElement;
    const syncOffset = () => {
      const offset = Math.ceil(nav.getBoundingClientRect().bottom + 12);
      root.style.setProperty("--section-nav-offset", `${offset}px`);
    };
    syncOffset();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(syncOffset);
    observer?.observe(nav);
    return () => {
      observer?.disconnect();
      root.style.removeProperty("--section-nav-offset");
    };
  }, [visible]);

  return (
    <nav
      ref={navRef}
      aria-label="ページ内ナビゲーション"
      data-section-nav
      className={styles.nav}
      hidden={!visible}
    >
      <div className={`${styles.rail} graphic-shadow`} data-nav-rail>
        {sectionLinks.map((link) => (
          <a
            href={link.href}
            key={link.href}
            lang="en"
            className={"wideOnly" in link ? styles.wideOnly : undefined}
          >
            {link.label}
          </a>
        ))}
      </div>
      <a className={`${styles.top} graphic-shadow`} data-nav-top href="#top" lang="en">
        Top <span aria-hidden="true">↑</span>
      </a>
    </nav>
  );
}
