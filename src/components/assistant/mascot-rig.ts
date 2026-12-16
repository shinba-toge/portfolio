import * as THREE from "three";
import { createFur } from "./mascot-fur";

export type MascotMood = "idle" | "greet" | "think" | "happy";

const NAVY = "#142238";
const AWAKE_SECONDS = 4.5;
const MOOD_SECONDS: Readonly<Record<MascotMood, number>> = {
  idle: 0,
  greet: 2,
  think: Infinity,
  happy: 2,
};
const { damp, clamp } = THREE.MathUtils;

function createCrystal(radius: number, height: number) {
  const bottom = -0.2;
  const profile = [
    [0, bottom],
    [radius * 0.7, bottom * 0.84],
    [radius, bottom * 0.3],
    [radius * 0.95, height * 0.42],
    [0, height],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const geometry = new THREE.LatheGeometry(profile, 6).toNonIndexed().rotateY(Math.PI / 6);
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const deep = new THREE.Color("#0a2a8c");
  const pale = new THREE.Color("#9cc6ff");
  for (let i = 0; i < position.count; i += 1) {
    const height01 = (position.getY(i) - bottom) / (height - bottom);
    deep.clone().lerp(pale, clamp(height01, 0, 1)).toArray(colors, i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const crystal = new THREE.Mesh(
    geometry,
    new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.08,
      metalness: 0.12,
      clearcoat: 1,
      emissive: "#1238b0",
      emissiveIntensity: 0.22,
      envMapIntensity: 1.7,
    }),
  );
  crystal.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry, 12),
      new THREE.LineBasicMaterial({ color: "#d8e8ff", transparent: true, opacity: 0.75 }),
    ),
  );
  return crystal;
}

function createCrown() {
  const specifications = [
    { x: 0, y: 0.98, z: 0.1, tilt: 0, radius: 0.17, height: 0.62 },
    { x: -0.2, y: 0.93, z: 0.12, tilt: 0.5, radius: 0.115, height: 0.4 },
    { x: 0.2, y: 0.93, z: 0.06, tilt: -0.46, radius: 0.125, height: 0.46 },
  ];
  return specifications.map(({ x, y, z, tilt, radius, height }) => {
    const crystal = createCrystal(radius, height);
    crystal.position.set(x, y, z);
    crystal.rotation.z = tilt;
    return crystal;
  });
}

function createFace() {
  const eyeY = 0.1;
  const faceZ = 0.93;
  const width = 0.17;
  const height = 0.235;
  const sphere = new THREE.SphereGeometry(1, 32, 24);
  const navy = new THREE.MeshPhysicalMaterial({ color: NAVY, roughness: 0.18, clearcoat: 1 });
  const white = new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    roughness: 0.25,
    clearcoat: 0.8,
    emissive: "#ffffff",
    emissiveIntensity: 0.18,
  });
  const face = new THREE.Group();

  const eyes = [-1, 1].map((side) => {
    const open = new THREE.Group();
    open.position.set(side * 0.27, eyeY, faceZ);
    const sclera = new THREE.Mesh(sphere, white);
    sclera.scale.set(width, height, 0.07);
    const iris = new THREE.Mesh(sphere, navy);
    iris.scale.set(width * 0.62, height * 0.62, 0.05);
    const shine = new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ color: "#ffffff" }));
    shine.scale.setScalar(width * 0.22);
    shine.position.set(width * 0.2, height * 0.24, 0.045);
    const pupil = new THREE.Group();
    pupil.position.z = 0.045;
    pupil.add(iris, shine);
    open.add(sclera, pupil);
    const closed = new THREE.Mesh(new THREE.TorusGeometry(width * 1.02, 0.038, 12, 32, Math.PI), white);
    closed.position.set(side * 0.27, eyeY - 0.03, faceZ + 0.05);
    face.add(open, closed);
    return { open, pupil, closed };
  });

  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 10, 28, Math.PI * 0.8), white);
  smile.rotation.z = Math.PI * 1.1;
  smile.position.set(0, eyeY - 0.29, faceZ + 0.03);

  const mouthShape = new THREE.Shape();
  mouthShape.absarc(0, 0, 0.17, Math.PI, 0, false);
  mouthShape.closePath();
  const mouth = new THREE.Mesh(
    new THREE.ExtrudeGeometry(mouthShape, {
      depth: 0.02,
      bevelSize: 0.025,
      bevelThickness: 0.015,
      bevelSegments: 4,
      curveSegments: 24,
    }),
    new THREE.MeshStandardMaterial({ color: "#0c1830", roughness: 0.5 }),
  );
  const tongue = new THREE.Mesh(sphere, new THREE.MeshStandardMaterial({ color: "#ff9aa9", roughness: 0.5 }));
  tongue.scale.set(0.085, 0.06, 0.02);
  tongue.position.set(0, -0.115, 0.04);
  mouth.add(tongue);
  mouth.position.set(0, eyeY - 0.28, faceZ + 0.02);

  face.add(smile, mouth);
  return {
    face,
    pose({ blink, gazeX, gazeY, glad, talking }: { blink: number; gazeX: number; gazeY: number; glad: boolean; talking: boolean }) {
      eyes.forEach(({ open, pupil, closed }) => {
        open.visible = !glad;
        closed.visible = glad;
        open.scale.y = blink;
        pupil.position.x = gazeX * width * 0.34;
        pupil.position.y = gazeY * height * 0.3;
      });
      smile.visible = !talking;
      mouth.visible = talking;
      mouth.scale.setScalar(glad ? 1 : 0.74);
    },
  };
}

function createLimbs() {
  const skin = new THREE.MeshPhysicalMaterial({ color: "#f3f7ff", roughness: 0.42, clearcoat: 0.5 });
  const arms = [-1, 1].map((side) => {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.34, 8, 20), skin);
    arm.position.y = -0.2;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 18), skin);
    hand.position.y = -0.48;
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 1.1, -0.1, 0.28);
    shoulder.add(arm, hand);
    return { shoulder, side };
  });
  const feet = [-1, 1].map((side) => {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.24, 28, 20), skin);
    foot.scale.set(1, 0.62, 1.28);
    foot.position.set(side * 0.4, -1.2, 0.42);
    return foot;
  });
  return { arms, feet };
}

function createGroundShadow() {
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 1),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uOpacity: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec2 vUv; uniform float uOpacity; void main() { float d = length((vUv - 0.5) * 2.0); gl_FragColor = vec4(0.08, 0.18, 0.43, 0.5 * uOpacity * (1.0 - smoothstep(0.05, 1.0, d))); }`,
    }),
  );
  shadow.rotation.x = -Math.PI / 2 + 0.25;
  shadow.position.y = -1.34;
  return shadow;
}

function disposeAll(root: THREE.Object3D) {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh || object instanceof THREE.LineSegments)) return;
    object.geometry.dispose();
    (Array.isArray(object.material) ? object.material : [object.material]).forEach((material: THREE.Material) =>
      material.dispose(),
    );
  });
}

/** Moves only for a few seconds after being addressed, then holds still and lets rendering stop. */
export function createMascot(hairCount: number) {
  const fur = createFur(hairCount);
  const { face, pose } = createFace();
  const { arms, feet } = createLimbs();
  const shadow = createGroundShadow();
  fur.body.position.y = 0.06;
  fur.body.add(face, ...createCrown());
  const figure = new THREE.Group();
  figure.add(fur.body, ...arms.map(({ shoulder }) => shoulder), ...feet);
  const root = new THREE.Group();
  root.add(figure, shadow);

  let time = 0;
  let mood: MascotMood = "idle";
  let moodStart = 0;
  let awakeUntil = AWAKE_SECONDS;
  let blinkStart = 1.6;
  let energy = 1;
  let look = { x: 0, y: 0 };
  let gaze = { x: 0, y: 0 };
  let levels = { happy: 0, greet: 0, think: 0 };
  let velocity = { x: 0, y: 0 };
  let lastHeight = 0;

  const wake = () => {
    awakeUntil = time + AWAKE_SECONDS;
  };

  return {
    root,
    wake,
    setMood(next: MascotMood) {
      mood = next;
      moodStart = time;
      wake();
    },
    lookAt(x: number, y: number) {
      look = { x: clamp(x, -1, 1), y: clamp(y, -1, 1) };
      wake();
    },
    blink() {
      blinkStart = time;
    },
    /** Returns whether another frame is needed. */
    update(delta: number) {
      const dt = Math.min(delta, 0.05);
      time += dt;
      const elapsed = time - moodStart;
      if (elapsed > MOOD_SECONDS[mood]) mood = "idle";
      const awake = mood !== "idle" || time < awakeUntil;
      energy = damp(energy, awake ? 1 : 0, 3, dt);
      levels = {
        happy: damp(levels.happy, mood === "happy" ? 1 : 0, 9, dt),
        greet: damp(levels.greet, mood === "greet" ? 1 : 0, 9, dt),
        think: damp(levels.think, mood === "think" ? 1 : 0, 6, dt),
      };
      const target = mood === "think" ? { x: 0.55, y: 0.75 } : look;
      const previousGaze = gaze.x;
      gaze = { x: damp(gaze.x, target.x, 7, dt), y: damp(gaze.y, target.y, 7, dt) };

      const fade = mood === "happy" ? Math.max(0, 1 - elapsed / MOOD_SECONDS.happy) : 0;
      const hop = Math.abs(Math.sin(elapsed * 5.4)) * 0.34 * fade;
      const breath = Math.sin(time * 1.9) * energy;
      const squash = fade > 0 ? Math.max(0, 1 - hop * 8) * 0.07 * fade : breath * 0.012;
      const height = breath * 0.02 + hop;
      figure.position.y = height;
      figure.scale.set(1 + squash, 1 - squash, 1 + squash);
      figure.rotation.y = gaze.x * 0.14;
      fur.body.rotation.set(
        -gaze.y * 0.2,
        gaze.x * 0.42,
        Math.sin(time * 0.95) * 0.025 * energy - levels.think * 0.11 + Math.sin(time * 6) * 0.035 * levels.greet,
      );

      const blinkPhase = (time - blinkStart) / 0.16;
      const blinking = blinkPhase >= 0 && blinkPhase < 1;
      if (blinkPhase >= 1 && awake) blinkStart = time + 2 + Math.random() * 3;
      pose({
        blink: blinking ? 1 - Math.sin(blinkPhase * Math.PI) * 0.94 : 1,
        gazeX: gaze.x,
        gazeY: gaze.y,
        glad: levels.happy > 0.5,
        talking: levels.happy > 0.5 || levels.greet > 0.5,
      });

      arms.forEach(({ shoulder, side }) => {
        const right = side > 0 ? 1 : 0;
        const raise = Math.max(levels.happy, right * levels.greet);
        const think = right * levels.think;
        shoulder.position.set(side * 1.1 - think * 0.28, -0.1 - think * 0.12, 0.28 + think * 0.45);
        shoulder.rotation.set(
          -think * 2.05,
          0,
          side * (0.35 + Math.sin(time * 1.9 + side) * 0.05 * energy + raise * 2.25) +
            Math.sin(time * 11) * 0.3 * right * levels.greet +
            think * 0.35,
        );
      });
      feet.forEach((foot) => {
        foot.rotation.x = hop > 0 ? 0.3 : 0;
      });

      if (dt > 0) {
        velocity = {
          x: damp(velocity.x, (gaze.x - previousGaze) / dt, 8, dt),
          y: damp(velocity.y, (height - lastHeight) / dt, 12, dt),
        };
      }
      lastHeight = height;
      fur.update(time, velocity);
      shadow.scale.setScalar(1 - height * 0.6);
      shadow.material.uniforms.uOpacity.value = 1 - hop;
      return awake || energy > 0.01 || blinking;
    },
    dispose: () => disposeAll(root),
  };
}

export type Mascot = ReturnType<typeof createMascot>;
