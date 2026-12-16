"use client";

import { memo, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { MotionFrame } from "./scene-pose";
import type { CrystalOrientation } from "./orbit";
import { getFormPose, normalizeParts } from "./forms";
import { createCobaltCrown } from "./prisms";
import { GemSculpture } from "./gem-sculpture";
import { CrownFloating, CrownInlay } from "./crown-decor";

export type CrownCanvasProps = {
  motionRef: RefObject<MotionFrame>;
  orientation: RefObject<CrystalOrientation>;
  active: boolean;
  revision: number;
  onReady: () => void;
  onUnavailable: () => void;
};

const CAMERA = new THREE.Vector3(3.4, 2.1, 10).normalize();
const FOV = 30;

function StudyCamera() {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const renderer = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);

  useLayoutEffect(() => {
    const aspect = Math.max(0.2, size.width / Math.max(size.height, 1));
    // Only the wide two-column desktop stage opts into this closer framing.
    const requestedDistance = Number.parseFloat(getComputedStyle(renderer.domElement).getPropertyValue("--crown-camera-distance"));
    const distance = Number.isFinite(requestedDistance) ? requestedDistance : 10.9;
    camera.position.copy(CAMERA).multiplyScalar(distance * Math.max(1, 0.86 / aspect));
    camera.lookAt(0, -0.12, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, renderer, size.width, size.height, invalidate]);

  return null;
}

/** External renderer-owned Three.js state is intentionally imperative. */
function setStudioEnvironment(scene: THREE.Scene, environment: THREE.Texture | null, intensity: number) {
  scene.environment = environment;
  scene.environmentIntensity = intensity;
}

/** One shared photographic HDR rig for an equal visual comparison of silhouettes. */
function StudioEnvironment() {
  const renderer = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);

  useLayoutEffect(() => {
    const studio = new THREE.Scene();
    studio.background = new THREE.Color("#71839b");
    const specifications: {
      position: THREE.Vector3Tuple;
      size: [number, number];
      color: string;
      luminance: number;
    }[] = [
      { position: [-4, 4.5, 4], size: [4.5, 4], color: "#fffaf1", luminance: 4.2 },
      { position: [4.5, 3, -2], size: [1.6, 5.5], color: "#d4e5ff", luminance: 3.4 },
      { position: [0, 5.7, 0], size: [5.2, 2.2], color: "#ffffff", luminance: 2.8 },
      { position: [0, 0.5, 5.8], size: [2.8, 2.8], color: "#eef5ff", luminance: 1.2 },
    ];
    const panels = specifications.map(({ position, size, color, luminance }) => {
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(...size),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(color).multiplyScalar(luminance),
          side: THREE.DoubleSide,
          toneMapped: false,
        }),
      );
      panel.position.set(...position);
      panel.lookAt(0, 0, 0);
      studio.add(panel);
      return panel;
    });

    const pmrem = new THREE.PMREMGenerator(renderer);
    let target: THREE.WebGLRenderTarget;
    try {
      target = pmrem.fromScene(studio, 0.038, 0.1, 100);
    } finally {
      pmrem.dispose();
      panels.forEach((panel) => {
        panel.geometry.dispose();
        panel.material.dispose();
      });
    }

    const previous = scene.environment;
    const previousIntensity = scene.environmentIntensity;
    setStudioEnvironment(scene, target.texture, 1);
    invalidate();
    return () => {
      setStudioEnvironment(scene, previous, previousIntensity);
      target.dispose();
    };
  }, [renderer, scene, invalidate]);

  return null;
}

const SHADOW_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const SHADOW_FRAGMENT = `
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float opacity = exp(-4.6 * dot(p, p)) * (1.0 - smoothstep(0.62, 1.0, length(p)));
    gl_FragColor = vec4(0.26, 0.39, 0.58, opacity * 0.20);
  }
`;

function StudyLighting() {
  return (
    <>
      <hemisphereLight args={["#f2f7ff", "#b8cde7", 0.35]} />
      <directionalLight
        position={[-1.8, 7.5, 3.1]}
        color="#fffdf8"
        intensity={1.55}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-3.7}
        shadow-camera-right={3.7}
        shadow-camera-top={3.7}
        shadow-camera-bottom={-3.7}
        shadow-camera-near={0.5}
        shadow-camera-far={18}
        shadow-normalBias={0.02}
        shadow-bias={-0.0001}
        shadow-radius={5}
      />
      <directionalLight position={[3.8, 2.8, -4.2]} color="#dbe7ff" intensity={0.8} />
      <mesh position={[0.16, -2.20, 0.05]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[10, 10]} />
        <shadowMaterial color="#576d90" transparent opacity={0.04} depthWrite={false} />
      </mesh>
      <mesh position={[0.14, -2.185, 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[5.1, 3.8]} />
        <shaderMaterial
          vertexShader={SHADOW_VERTEX}
          fragmentShader={SHADOW_FRAGMENT}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </>
  );
}


function CrownScene({ motionRef, orientation, active, revision, onReady, onUnavailable }: CrownCanvasProps) {
  const sculpture = useRef<THREE.Group>(null);
  const renderer = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  const pendingFrame = useRef(0);
  const ready = useRef(false);
  const lost = useRef(false);

  const parts = useMemo(() => createCobaltCrown(), []);
  const { center, scale } = useMemo(() => normalizeParts(parts), [parts]);

  useEffect(() => () => {
    for (const geometry of new Set(parts.map((part) => part.geometry))) geometry.dispose();
  }, [parts]);

  useLayoutEffect(() => {
    const canvas = renderer.domElement;
    const handleLoss = () => {
      lost.current = true;
      cancelAnimationFrame(pendingFrame.current);
      onUnavailable();
    };
    canvas.addEventListener("webglcontextlost", handleLoss);
    return () => canvas.removeEventListener("webglcontextlost", handleLoss);
  }, [renderer, onUnavailable]);

  useLayoutEffect(() => {
    ready.current = false;
    invalidate();
    return () => cancelAnimationFrame(pendingFrame.current);
  }, [invalidate]);
  useLayoutEffect(() => { invalidate(); }, [active, revision, invalidate]);

  useFrame(() => {
    const pose = getFormPose(motionRef.current);
    sculpture.current?.position.set(...pose.position);
    sculpture.current?.rotation.set(
      pose.rotation[0] + orientation.current.pitch,
      pose.rotation[1] + orientation.current.yaw,
      pose.rotation[2],
    );
    if (!ready.current && !lost.current) {
      ready.current = true;
      pendingFrame.current = requestAnimationFrame(() => {
        if (!lost.current && !renderer.getContext().isContextLost()) onReady();
      });
    }
  });

  return (
    <>
      <StudyCamera />
      <StudioEnvironment />
      <StudyLighting />
      <group ref={sculpture}>
        <GemSculpture parts={parts} center={center} scale={scale} finish="cobalt" />
        <CrownInlay parts={parts} center={center} scale={scale} />
      </group>
      <CrownFloating motionRef={motionRef} />
    </>
  );
}

export const CrownCanvas = memo(function CrownCanvas(props: CrownCanvasProps) {
  return (
    <div className="study-canvas" aria-hidden="true" data-testid="study-canvas">
      {/* Native canvas fallback is always mounted; the error boundary handles real renderer failures. */}
      <Canvas
        frameloop={props.active ? "always" : "demand"}
        camera={{ fov: FOV, near: 0.1, far: 60 }}
        dpr={[1, 1.6]}
        shadows={{ type: THREE.PCFShadowMap }}
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1,
        }}
        fallback={<div className="study-fallback" />}
        style={{ width: "100%", height: "100%" }}
        onCreated={({ gl }) => {
          gl.setClearColor(0xffffff, 0);
          gl.transmissionResolutionScale = 0.8;
        }}
      >
        <CrownScene {...props} />
      </Canvas>
    </div>
  );
});
