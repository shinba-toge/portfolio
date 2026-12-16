"use client";

import {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import {
  DepthBackground,
  depthSectionClass,
} from "@/components/depth/depth-background";
import { hasGpu } from "@/components/has-gpu";
import type { CrownCanvasProps } from "./crown-canvas";
import { HeroDepthForeground } from "./hero-depth-foreground";
import { useHeroMotion } from "./hero-motion";
import { useCrystalOrbit } from "./orbit";
import { projects } from "@/data/portfolio";
import styles from "./hero-refinement.module.css";

function CrownUnavailable({ onUnavailable }: CrownCanvasProps) {
  useEffect(onUnavailable, [onUnavailable]);
  return null;
}

// The poster and all portfolio content are prerendered. Three.js is loaded
// only on a client with a GPU, in a separate chunk, and may fail without losing the hero.
const CrownCanvas = dynamic<CrownCanvasProps>(
  async () =>
    hasGpu() ? (await import("./crown-canvas")).CrownCanvas : CrownUnavailable,
  { ssr: false },
);

const projectIds = ["scheduler", "workflow", "desk"] as const;

class ArtBoundary extends Component<
  { children: ReactNode; onUnavailable: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.warn("CROWN is unavailable, using static poster:", error);
    this.props.onUnavailable();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function PortfolioHero() {
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">(
    "loading",
  );
  const ready = status === "ready";
  const panelRef = useRef<HTMLDivElement>(null);
  const touchOrigin = useRef<{
    pointerId: number;
    x: number;
    y: number;
  } | null>(null);
  const [controlsOpen, setControlsOpen] = useState(false);
  // Latch focus across native Tab traversal. A CSS-only visibility rule can
  // hide the next control during the browser's intermediate focus-out step.
  const [controlsFocused, setControlsFocused] = useState(false);
  const {
    artRef,
    motionRef,
    playing,
    active: ambientActive,
    reduced,
    inView,
    pageHidden,
    revision: motionRevision,
    pause,
    toggle,
    reset: resetMotion,
    onPointerMove,
    onPointerLeave,
  } = useHeroMotion(ready);
  const {
    orientation,
    active: orbitActive,
    revision: orbitRevision,
    dragging,
    reset: resetOrbit,
    stop: stopOrbit,
    step: stepOrbit,
    handlers: orbitHandlers,
  } = useCrystalOrbit({ reduced, onInteract: pause });
  const onReady = useCallback(() => setStatus("ready"), []);
  const onUnavailable = useCallback(() => {
    resetOrbit();
    touchOrigin.current = null;
    setControlsOpen(false);
    setControlsFocused(false);
    setStatus("fallback");
  }, [resetOrbit]);

  const reset = () => {
    resetOrbit();
    resetMotion();
  };

  const stopOrPlay = () => {
    if (orbitActive) {
      stopOrbit();
      pause();
    } else toggle();
  };
  // Touch devices have no hover. Reveal controls only after an intentional
  // tap or horizontal swipe, never merely from starting a vertical scroll.
  const beginTouch = (event: PointerEvent<HTMLElement>) => {
    if (
      (event.pointerType === "touch" || event.pointerType === "pen") &&
      event.isPrimary !== false &&
      event.button === 0
    ) {
      touchOrigin.current = {
        pointerId: event.pointerId,
        x: event.clientX,
        y: event.clientY,
      };
    }
  };
  const trackTouch = (event: PointerEvent<HTMLElement>) => {
    const origin = touchOrigin.current;
    if (!origin || origin.pointerId !== event.pointerId) return;
    const dx = Math.abs(event.clientX - origin.x);
    const dy = Math.abs(event.clientY - origin.y);
    if (dy > 6 && dy > dx) touchOrigin.current = null;
  };
  const endTouch = (event: PointerEvent<HTMLElement>) => {
    trackTouch(event);
    if (
      !touchOrigin.current ||
      touchOrigin.current.pointerId !== event.pointerId
    )
      return;
    touchOrigin.current = null;
    setControlsOpen(true);
  };
  const cancelTouch = (event: PointerEvent<HTMLElement>) => {
    if (touchOrigin.current?.pointerId === event.pointerId)
      touchOrigin.current = null;
  };
  useEffect(() => {
    if (!controlsOpen && !controlsFocused) return;
    const dismiss = (event: globalThis.PointerEvent) => {
      if (
        event.target instanceof Node &&
        !panelRef.current?.contains(event.target)
      ) {
        // Dismiss touch controls even when the browser retains a tapped
        // button's focus (e.g. after tapping non-focusable page content).
        const focused = document.activeElement;
        if (
          focused instanceof HTMLElement &&
          panelRef.current?.contains(focused)
        )
          focused.blur();
        setControlsOpen(false);
        setControlsFocused(false);
      }
    };
    document.addEventListener("pointerdown", dismiss, true);
    return () => document.removeEventListener("pointerdown", dismiss, true);
  }, [controlsOpen, controlsFocused]);

  const active = (ambientActive || orbitActive) && inView && !pageHidden;
  useEffect(() => {
    if (!inView && orbitActive) stopOrbit();
  }, [inView, orbitActive, stopOrbit]);
  return (
    <section
      id="home"
      className={`masthead ${depthSectionClass} ${styles.hero}`}
      aria-label="ポートフォリオのHero"
    >
      <DepthBackground variant="hero" />
      <HeroDepthForeground />
      <div className="hero-far" aria-hidden="true" data-layer="far">
        <div className="far-dots" />
        <div className="far-slash" />
      </div>
      <div className="hero-near" data-layer="near" aria-hidden="true">
        <span className="mini-angle" />
        <span className="mini-dot" />
      </div>
      <div className={styles.layout}>
        <div className="hero-copy">
          <div className="hero-eyebrow">
            <span aria-hidden="true" /> Web・モバイル / AI駆動開発
          </div>
          <h1 lang="en">
            Build with <br />
            intent.
          </h1>
          <p>速くつくる。深く考える。</p>
          <a className="skew-cta" href="#works">
            制作したデモを見る <b aria-hidden="true">↘</b>
          </a>
        </div>
        <div className={styles.visualColumn}>
          <div
            className={styles.crownPanel}
            ref={panelRef}
            data-crown-panel
            data-crown-ready={ready}
            data-controls-open={controlsOpen}
            data-controls-focused={controlsFocused}
            onFocusCapture={() => setControlsFocused(true)}
            onBlurCapture={(event) => {
              if (!(
                event.relatedTarget instanceof Node &&
                event.currentTarget.contains(event.relatedTarget)
              )) {
                setControlsFocused(false);
              }
            }}
          >
            <div
              className="hero-art"
              ref={artRef}
              onPointerMove={onPointerMove}
              onPointerLeave={onPointerLeave}
              data-crown-active={active}
              data-layer="mid"
            >
              {!ready && (
                <Image
                  className="crown-poster"
                  data-testid="crown-poster"
                  src="/art/crown-composition.png"
                  width={561}
                  height={620}
                  alt=""
                  unoptimized
                  preload
                />
              )}
              {status !== "fallback" && (
                <ArtBoundary onUnavailable={onUnavailable}>
                  <CrownCanvas
                    motionRef={motionRef}
                    orientation={orientation}
                    active={active}
                    revision={motionRevision + orbitRevision}
                    onReady={onReady}
                    onUnavailable={onUnavailable}
                  />
                </ArtBoundary>
              )}
              {ready && (
                <div
                  className="orbit-area"
                  role="button"
                  tabIndex={0}
                  aria-label={`クリスタルを回転：ドラッグまたは横スワイプ、${reduced ? "タップで90度" : "タップで慣性回転"}、矢印キーで回転。フォーカスまたはタップで操作ボタンを表示`}
                  data-dragging={dragging}
                  data-orbit-active={orbitActive}
                  {...orbitHandlers}
                  onPointerDownCapture={beginTouch}
                  onPointerMoveCapture={trackTouch}
                  onPointerUpCapture={endTouch}
                  onPointerCancelCapture={cancelTouch}
                />
              )}
            </div>
            <span
              role="status"
              className={styles.srOnly}
              lang={ready ? "en" : undefined}
            >
              {ready
                ? "Interactive 3D"
                : status === "fallback"
                  ? "静止画表示"
                  : "3D準備中"}
            </span>
            <div
              className="hero-actions"
              role="group"
              aria-label="クリスタル操作"
            >
              <div className={styles.buttons}>
                <button
                  type="button"
                  disabled={!ready}
                  aria-label="上に回転"
                  title="上に回転"
                  onClick={() => stepOrbit("up")}
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={!ready}
                  aria-label="下に回転"
                  title="下に回転"
                  onClick={() => stepOrbit("down")}
                >
                  ↓
                </button>
                <button type="button" disabled={!ready} onClick={reset}>
                  正面へ
                </button>
              </div>
            </div>
            <button
              className={styles.playbackButton}
              data-crystal-playback="true"
              type="button"
              aria-label={playing || orbitActive ? "停止" : "再生"}
              title={
                playing || orbitActive ? "クリスタルを停止" : "クリスタルを再生"
              }
              disabled={!ready || (reduced && !orbitActive)}
              onClick={stopOrPlay}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                {playing || orbitActive ? (
                  <path d="M4 3h3v10H4zM9 3h3v10H9z" />
                ) : (
                  <path d="m5 3 8 5-8 5z" />
                )}
              </svg>
            </button>
          </div>
          <div className="hero-projects">
            <p>制作したデモ</p>
            {projects.map((project, index) => (
              <a href={`#${projectIds[index]}`} key={project.name}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <strong lang="en">{project.name}</strong>
                <b aria-hidden="true">↘</b>
              </a>
            ))}
          </div>
        </div>
        <a className="scroll-cue" href="#engineering" lang="en">
          <span /> Scroll to explore
        </a>
      </div>
    </section>
  );
}
