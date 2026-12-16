"use client";

import { Component, useCallback, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import type { MascotCanvasProps, MascotCue } from "./mascot-canvas";
import styles from "./assistant.module.css";

const MascotCanvas = dynamic<MascotCanvasProps>(
  () => import("./mascot-canvas").then((module) => module.MascotCanvas),
  { ssr: false },
);

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/** Compiling the fur on a CPU renderer freezes the page, so ask before loading it. */
function hasGpu() {
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return false;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return !SOFTWARE_RENDERER.test(name);
}

class FigureBoundary extends Component<{ children: ReactNode; onUnavailable: () => void }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onUnavailable();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** A still picture that becomes the live figure once WebGL has drawn a frame. */
export function MascotFigure({ cue, still }: { readonly cue: MascotCue; readonly still: boolean }) {
  const [status, setStatus] = useState<"waiting" | "loading" | "ready" | "unavailable">("waiting");
  const onReady = useCallback(() => setStatus("ready"), []);
  const onUnavailable = useCallback(() => setStatus("unavailable"), []);

  // The page and the Hero sculpture load first.
  useEffect(() => {
    if (still) return;
    const timer = setTimeout(
      () => setStatus((now) => (now !== "waiting" ? now : hasGpu() ? "loading" : "unavailable")),
      1200,
    );
    return () => clearTimeout(timer);
  }, [still]);

  const live = !still && (status === "loading" || status === "ready");
  return (
    <div className={styles.figure} data-mascot={live && status === "ready" ? "live" : "still"} aria-hidden="true">
      <Image src="/art/mascot.webp" width={300} height={330} alt="" unoptimized />
      {live && (
        <div className={styles.canvas}>
          <FigureBoundary onUnavailable={onUnavailable}>
            <MascotCanvas cue={cue} onReady={onReady} onUnavailable={onUnavailable} />
          </FigureBoundary>
        </div>
      )}
    </div>
  );
}
