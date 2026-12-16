"use client";

import Image from "next/image";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import styles from "./comic-scene.module.css";
import { observeComicScroll, showStaticComic } from "./scroll-motion";

type Scene = "engineering" | "quality" | "about";
type Asset = "C01" | "C02" | "C03" | "C04" | "C05" | "C06" | "C07" | "C08" | "C09";

const SCENE_FALLBACKS = {
  engineering: "process",
  quality: "quality",
  about: "accent",
} as const;
const IMAGE_SIZES = "(max-width: 690px) 100vw, (max-width: 1300px) 48vw, 650px";

function ComicLayer({
  asset,
  placement,
  onError,
  children,
}: {
  readonly asset: Asset;
  readonly placement: string;
  readonly onError: () => void;
  readonly children?: ReactNode;
}) {
  return (
    <div className={`${styles.layer} ${placement}`} data-comic-layer={asset}>
      {/* The local WebP files already have alpha and are sized for this stage. */}
      <Image
        src={`/art/comic/${asset}.webp`}
        alt=""
        fill
        sizes={IMAGE_SIZES}
        unoptimized
        loading="lazy"
        onError={onError}
      />
      {children}
    </div>
  );
}

function DesignWireframe() {
  return (
    <svg className={styles.wireframe} viewBox="0 0 260 130" aria-hidden="true" fill="none" focusable="false">
      <rect x="1.5" y="1.5" width="257" height="127" rx="2" fill="#F4F8FE" stroke="#142238" strokeWidth="3" />
      <path d="M2 21H258" stroke="#142238" strokeWidth="2" />
      <circle cx="12" cy="11" r="2.5" fill="#245CB0" />
      <circle cx="20" cy="11" r="2.5" fill="#245CB0" />
      <circle cx="28" cy="11" r="2.5" fill="#245CB0" />
      <path d="M45 22V128" stroke="#A4B5CB" strokeWidth="2" />
      <path d="M9 36H36M9 49H28M9 62H32" stroke="#245CB0" strokeWidth="3" strokeLinecap="round" />
      <rect x="57" y="34" width="74" height="47" fill="#E4EFFB" stroke="#245CB0" strokeWidth="2" />
      <path d="M59 78L129 37M59 37L129 78" stroke="#7BA6E0" />
      <path d="M143 35H244M143 48H229M143 61H235M143 74H206" stroke="#142238" strokeWidth="3" strokeLinecap="round" />
      <path d="M57 97H245M57 110H217M57 118H189" stroke="#9BB1CB" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function ReviewCard({ placement, second = false }: { readonly placement: string; readonly second?: boolean }) {
  return (
    <div className={`${styles.layer} ${styles.reviewCard} ${placement}`} data-graphic-layer={second ? "review-card-two" : "review-card-one"}>
      <svg viewBox="0 0 220 116" fill="none" aria-hidden="true" focusable="false">
        <rect x="3" y="3" width="214" height="110" rx="4" fill="#DCE9FA" stroke="#142238" strokeWidth="4" />
        <path d="M3 22H217" stroke="#142238" strokeWidth="3" />
        <circle cx="13" cy="12" r="2.6" fill="#245CB0" />
        <circle cx="22" cy="12" r="2.6" fill="#245CB0" />
        <circle cx="31" cy="12" r="2.6" fill="#245CB0" />
        {second ? (
          <path d="M18 43H93V58H151V78H201M91 43V88H133" stroke="#245CB0" strokeWidth="3" strokeLinejoin="round" />
        ) : (
          <>
            <path d="M22 40H88M22 55H112M22 70H72M22 85H100" stroke="#142238" strokeWidth="3" strokeLinecap="round" />
            <rect x="139" y="58" width="57" height="7" rx="3.5" fill="#B5CCE9" />
            <rect x="139" y="58" width="35" height="7" rx="3.5" fill="#245CB0" />
            <path d="M139 75H186" stroke="#91B0D8" strokeWidth="3" strokeLinecap="round" />
          </>
        )}
      </svg>
    </div>
  );
}

function SceneLayers({ scene, onError }: { readonly scene: Scene; readonly onError: () => void }) {
  switch (scene) {
    case "engineering":
      return (
        <>
          <ComicLayer asset="C01" placement={styles.engineeringBackground} onError={onError} />
          <ComicLayer asset="C03" placement={styles.designCard} onError={onError}>
            <DesignWireframe />
          </ComicLayer>
          <ComicLayer asset="C02" placement={styles.engineeringPerson} onError={onError} />
          <ComicLayer asset="C04" placement={styles.speech} onError={onError}>
            <span className={styles.speechWord} lang="en">IDEA!</span>
          </ComicLayer>
        </>
      );
    case "quality":
      return (
        <>
          <ComicLayer asset="C01" placement={styles.qualityBackground} onError={onError} />
          <ReviewCard placement={styles.firstReviewCard} />
          <ReviewCard placement={styles.secondReviewCard} second />
          <ComicLayer asset="C05" placement={styles.inspector} onError={onError} />
          <ComicLayer asset="C06" placement={styles.checkMark} onError={onError} />
        </>
      );
    case "about":
      return (
        <>
          <ComicLayer asset="C08" placement={styles.pen} onError={onError} />
          <ComicLayer asset="C07" placement={styles.burst} onError={onError}>
            <span className={styles.burstWord} lang="en">BUILD!</span>
          </ComicLayer>
          <ComicLayer asset="C09" placement={styles.sparkle} onError={onError} />
        </>
      );
  }
}

/** Static SSR markup; only the decorative stage animates when observed. */
export function ComicScene({ scene }: { readonly scene: Scene }) {
  const stage = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const fallback = SCENE_FALLBACKS[scene];

  useEffect(() => {
    const node = stage.current;
    if (!node) return;
    if (failed) {
      showStaticComic(node);
      return;
    }
    return observeComicScroll(node);
  }, [failed]);

  return (
    <figure className={`${styles.figure} comic-panel ${styles[scene] ?? ""}`} data-comic-scene={scene} aria-hidden="true">
      <div className={styles.stage} ref={stage} data-comic-stage data-reveal="static" style={{ "--comic-progress": 1 } as CSSProperties} aria-hidden="true">
        {failed ? (
          <div className={styles.fallback} data-comic-fallback>
            <Image
              src={`/art/fallback/${fallback}.svg`}
              fill
              sizes={IMAGE_SIZES}
              unoptimized
              alt=""
            />
          </div>
        ) : <SceneLayers scene={scene} onError={() => setFailed(true)} />}
      </div>
    </figure>
  );
}
