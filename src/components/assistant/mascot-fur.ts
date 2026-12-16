import * as THREE from "three";

const VERTEX = `
  attribute vec3 aRoot;
  attribute vec3 aNormal;
  attribute vec4 aRandom;
  uniform float uTime;
  uniform vec3 uSway;
  varying float vHeight;
  varying float vShade;
  varying vec3 vNormalView;
  varying vec3 vPositionView;
  void main() {
    float t = position.y;
    vec3 n = normalize(aNormal);
    vec3 up = abs(n.y) > 0.95 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
    vec3 a = normalize(cross(up, n));
    vec3 b = cross(n, a);
    float angle = aRandom.x * 6.283;
    vec3 side = a * cos(angle) + b * sin(angle);
    vec3 across = cross(n, side);
    float reach = mix(0.17, 0.30, aRandom.y) * aRandom.w;
    vec3 breeze = vec3(sin(uTime * 1.5 + aRoot.y * 3.0 + aRandom.x * 2.0), 0.0, cos(uTime * 1.2 + aRoot.x * 3.0)) * 0.06;
    vec3 bend = side * (aRandom.z - 0.2) * 0.5 + vec3(0.0, -0.42, 0.0) + uSway + breeze;
    vec3 p = aRoot + n * (t * reach - 0.02) + bend * reach * t * t + (side * position.x + across * position.z) * 0.021;
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    vHeight = t;
    vShade = aRandom.z;
    vPositionView = view.xyz;
    vNormalView = normalize(normalMatrix * normalize(n + side * position.x * 0.75 + bend * t * 0.35));
    gl_Position = projectionMatrix * view;
  }
`;

const FRAGMENT = `
  uniform vec3 uRootColor;
  uniform vec3 uMiddleColor;
  uniform vec3 uTipColor;
  varying float vHeight;
  varying float vShade;
  varying vec3 vNormalView;
  varying vec3 vPositionView;
  void main() {
    vec3 n = normalize(vNormalView);
    vec3 light = normalize(vec3(-0.35, 0.8, 0.6));
    vec3 eye = normalize(-vPositionView);
    vec3 color = mix(uRootColor, uMiddleColor, smoothstep(0.0, 0.55, vHeight));
    color = mix(color, uTipColor, smoothstep(0.45, 1.0, vHeight) * (0.35 + 0.5 * vShade));
    color *= mix(0.42, 1.28, clamp(dot(n, light) * 0.55 + 0.5, 0.0, 1.0));
    color += vec3(0.35, 0.55, 1.0) * pow(1.0 - max(dot(n, eye), 0.0), 2.5) * 0.35 * vHeight;
    color += vec3(0.6, 0.75, 1.0) * pow(max(dot(n, normalize(light + eye)), 0.0), 18.0) * 0.22 * vHeight;
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

function bodyPoint(longitude: number, latitude: number) {
  const y = Math.cos(latitude);
  const ring = Math.sin(latitude);
  const width = 1 + 0.13 * Math.max(0, -y) - 0.1 * Math.max(0, y) ** 2;
  return new THREE.Vector3(
    ring * Math.sin(longitude) * 0.98 * width,
    y * 0.98 - 0.02,
    ring * Math.cos(longitude) * 0.86 * width,
  );
}

function bodyNormal(longitude: number, latitude: number, point: THREE.Vector3) {
  const step = 0.01;
  const normal = bodyPoint(longitude + step, latitude)
    .sub(point)
    .cross(bodyPoint(longitude, latitude + step).sub(point))
    .normalize();
  return normal.dot(point) < 0 ? normal.negate() : normal;
}

/** Hair is kept short around the eyes and mouth so the face stays readable. */
function hairLength(point: THREE.Vector3) {
  if (point.z <= 0.4) return point.y < -0.7 ? 0.62 : 1;
  const toEye = Math.hypot(Math.abs(point.x) - 0.27, (point.y - 0.1) * 0.72);
  const toMouth = Math.hypot(point.x * 0.8, point.y + 0.23);
  const clear = Math.min(
    THREE.MathUtils.smoothstep(toEye, 0.12, 0.34),
    THREE.MathUtils.smoothstep(toMouth, 0.08, 0.24),
  );
  return (0.22 + 0.78 * clear) * (point.y < -0.7 ? 0.62 : 1);
}

function seededRandom(seed: number) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
}

function createSkin() {
  const geometry = new THREE.SphereGeometry(1, 48, 32);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i += 1) {
    const latitude = Math.acos(THREE.MathUtils.clamp(position.getY(i), -1, 1));
    const point = bodyPoint(Math.atan2(position.getX(i), position.getZ(i)), latitude);
    position.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: "#0c2f86", roughness: 1 }));
}

export function createFur(hairCount: number) {
  const blade = new THREE.ConeGeometry(1, 1, 3, 4, true).translate(0, 0.5, 0);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex(blade.index);
  geometry.setAttribute("position", blade.attributes.position);

  const roots = new Float32Array(hairCount * 3);
  const normals = new Float32Array(hairCount * 3);
  const randoms = new Float32Array(hairCount * 4);
  const random = seededRandom(7);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < hairCount; i += 1) {
    const latitude = Math.acos(1 - (2 * (i + 0.5)) / hairCount);
    const longitude = i * goldenAngle + random() * 0.05;
    const point = bodyPoint(longitude, latitude);
    point.toArray(roots, i * 3);
    bodyNormal(longitude, latitude, point).toArray(normals, i * 3);
    randoms.set([random(), random(), random(), hairLength(point)], i * 4);
  }
  geometry.setAttribute("aRoot", new THREE.InstancedBufferAttribute(roots, 3));
  geometry.setAttribute("aNormal", new THREE.InstancedBufferAttribute(normals, 3));
  geometry.setAttribute("aRandom", new THREE.InstancedBufferAttribute(randoms, 4));
  geometry.instanceCount = hairCount;

  const sway = new THREE.Vector3();
  const time = { value: 0 };
  const hair = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: time,
        uSway: { value: sway },
        uRootColor: { value: new THREE.Color("#0b2a7c") },
        uMiddleColor: { value: new THREE.Color("#2460d8") },
        uTipColor: { value: new THREE.Color("#8fbcff") },
      },
    }),
  );
  hair.frustumCulled = false;

  const body = new THREE.Group();
  body.add(createSkin(), hair);
  return {
    body,
    update(seconds: number, velocity: { readonly x: number; readonly y: number }) {
      time.value = seconds;
      sway.set(-velocity.x * 0.5, -velocity.y * 0.35, 0);
    },
  };
}
