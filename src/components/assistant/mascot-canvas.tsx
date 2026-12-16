"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createMascot, type MascotMood } from "./mascot-rig";

/** A new object replays the same mood. */
export interface MascotCue {
  readonly mood: MascotMood;
}

export interface MascotCanvasProps {
  readonly cue: MascotCue;
  readonly onReady: () => void;
  readonly onUnavailable: () => void;
}

const HAIR_COUNT = 7000;
const RESTING_BLINK_MS = 4200;
const WARM_UP_FRAMES = 3;
const SLOW_FRAME_MS = 24;

/** Reading a pixel back waits for the frame, so this is the real cost of drawing it. */
function measureFrame(renderer: THREE.WebGLRenderer, draw: () => void) {
  const gl = renderer.getContext();
  const pixel = new Uint8Array(4);
  const start = performance.now();
  draw();
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  return performance.now() - start;
}

function setEnvironment(scene: THREE.Scene, texture: THREE.Texture | null) {
  scene.environment = texture;
  scene.environmentIntensity = 0.85;
}

function MascotScene({ cue, onReady, onUnavailable }: MascotCanvasProps) {
  const renderer = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);
  const mascot = useMemo(() => createMascot(HAIR_COUNT), []);
  const ready = useRef(false);

  useEffect(() => () => mascot.dispose(), [mascot]);

  useLayoutEffect(() => {
    const room = new RoomEnvironment();
    const generator = new THREE.PMREMGenerator(renderer);
    const target = generator.fromScene(room, 0.04);
    generator.dispose();
    room.dispose();
    setEnvironment(scene, target.texture);
    invalidate();
    return () => {
      setEnvironment(scene, null);
      target.dispose();
    };
  }, [renderer, scene, invalidate]);

  useEffect(() => {
    const canvas = renderer.domElement;
    canvas.addEventListener("webglcontextlost", onUnavailable);
    return () => canvas.removeEventListener("webglcontextlost", onUnavailable);
  }, [renderer, onUnavailable]);

  useEffect(() => {
    mascot.setMood(cue.mood);
    invalidate();
  }, [mascot, cue, invalidate]);

  useEffect(() => {
    const follow = (event: PointerEvent) => {
      const box = renderer.domElement.getBoundingClientRect();
      mascot.lookAt(
        (event.clientX - box.left - box.width / 2) / 320,
        (box.top + box.height / 2 - event.clientY) / 260,
      );
      invalidate();
    };
    const wake = () => {
      mascot.wake();
      invalidate();
    };
    const blink = setInterval(() => {
      if (document.hidden) return;
      mascot.blink();
      invalidate();
    }, RESTING_BLINK_MS);
    window.addEventListener("pointermove", follow, { passive: true });
    window.addEventListener("scroll", wake, { passive: true });
    return () => {
      clearInterval(blink);
      window.removeEventListener("pointermove", follow);
      window.removeEventListener("scroll", wake);
    };
  }, [mascot, renderer, invalidate]);

  useFrame(({ camera }, delta) => {
    if (mascot.update(delta)) invalidate();
    if (ready.current) return;
    ready.current = true;
    const draw = () => renderer.render(scene, camera);
    const cost = Math.min(...Array.from({ length: WARM_UP_FRAMES }, () => measureFrame(renderer, draw)));
    // Without a capable GPU the still picture is better than a slow page.
    if (cost > SLOW_FRAME_MS) onUnavailable();
    else requestAnimationFrame(onReady);
  });

  return (
    <>
      <directionalLight position={[-2.5, 4, 4]} intensity={2.2} />
      <directionalLight position={[4, 1, 2]} intensity={1.1} color="#a9c8ff" />
      <primitive object={mascot.root} />
    </>
  );
}

export function MascotCanvas(props: MascotCanvasProps) {
  return (
    <Canvas
      frameloop="demand"
      camera={{ fov: 26, near: 0.1, far: 30, position: [0, 0.28, 8.1] }}
      dpr={[1, 2]}
      resize={{ offsetSize: true, scroll: false }}
      gl={{
        alpha: true,
        antialias: true,
        toneMapping: THREE.NeutralToneMapping,
        toneMappingExposure: 1.05,
      }}
      onCreated={({ camera }) => camera.lookAt(0, 0.02, 0)}
      style={{ pointerEvents: "none" }}
    >
      <MascotScene {...props} />
    </Canvas>
  );
}
