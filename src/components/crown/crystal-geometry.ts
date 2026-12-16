import * as THREE from "three";
import type { Vector } from "./form-types";
import type { MotionFrame } from "./scene-pose";

export type CrystalTint = "ice" | "cobalt" | "mist";

/**
 * A small asymmetric double-terminated crystal.
 *
 * Each face is deliberately independent (flat facet normals). The varied
 * prismatic shoulders produce distinct light planes without noisy textures.
 * The crystal's long axis points along +Y, so an inlay can be mounted with
 * the lower tip embedded in a sculpture's surface.
 */
export function createCrystalGeometry(): THREE.BufferGeometry {
  const sides = 6;
  const radius = [0.46, 0.43, 0.48, 0.4, 0.45, 0.42];
  const lowerHeights = [-0.26, -0.3, -0.23, -0.29, -0.26, -0.31];
  const upperHeights = [0.28, 0.24, 0.32, 0.25, 0.31, 0.23];
  const lower: THREE.Vector3[] = [];
  const upper: THREE.Vector3[] = [];
  for (let i = 0; i < sides; i++) {
    const angle = i * 2 * Math.PI / sides + 0.13;
    lower.push(new THREE.Vector3(Math.cos(angle) * radius[i], lowerHeights[i], Math.sin(angle) * radius[i]));
    upper.push(new THREE.Vector3(Math.cos(angle) * radius[i] * 0.91 + 0.025, upperHeights[i], Math.sin(angle) * radius[i] * 0.91 - 0.015));
  }
  const tip = new THREE.Vector3(-0.075, 0.67, 0.095);
  const bottom = new THREE.Vector3(0.055, -0.55, -0.025);
  const positions: number[] = [];
  const groups: Array<{start:number;count:number;materialIndex:number}> = [];
  const emit = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, materialIndex = 0) => {
    // A convex crystal surrounds its origin: an outward normal points away from it.
    const normal = b.clone().sub(a).cross(c.clone().sub(a));
    const center = a.clone().add(b).add(c).multiplyScalar(1 / 3);
    if (normal.dot(center) < 0) [b, c] = [c, b];
    groups.push({start:positions.length / 3,count:3,materialIndex});
    positions.push(...a.toArray(), ...b.toArray(), ...c.toArray());
  };
  for (let i=0; i<sides; i++) {
    const next=(i+1)%sides;
    const sideTint = i === 1 || i === 4 ? 1 : 0;
    emit(lower[i], lower[next], upper[next], sideTint);
    emit(lower[i], upper[next], upper[i], sideTint);
    emit(upper[i], upper[next], tip, i === 2 ? 1 : 0);
    emit(lower[i], bottom, lower[next], 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions,3));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  // Subtle cold facet shades create contrast while retaining one draw call
  // per crystal. A single material consumes the per-facet color attribute.
  const colors: number[] = Array.from({length:positions.length},()=>1);
  for (const group of groups) {
    const tint = group.materialIndex ? [0.64,0.79,1] : [1,1,1];
    for(let i=group.start;i<group.start+group.count;i++) {
      colors[i*3]=tint[0]; colors[i*3+1]=tint[1]; colors[i*3+2]=tint[2];
    }
  }
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  return geometry;
}

export interface AttachedPlacement {
  /** Contact lies on the actual normalized mesh, not a surrounding box. */
  contact: Vector;
  normal: Vector;
  /** Width in normalized study coordinates. */
  size: number;
  height: number;
  roll: number;
  tint: CrystalTint;
}
export interface FloatingCrystal {
  position:Vector;
  rotation:Vector;
  size:number;
  tint:CrystalTint;
  offset:number;
  depth:number;
}

export function getFloatingPose(crystal:FloatingCrystal,frame:MotionFrame): {position:Vector;rotation:Vector} {
  const theta = 2*Math.PI*frame.phase+crystal.offset;
  return {
    position:[
      crystal.position[0]+Math.cos(theta)*0.045+frame.pointerX*0.09*crystal.depth,
      crystal.position[1]+Math.sin(theta)*0.085-frame.pointerY*0.065*crystal.depth,
      crystal.position[2]+Math.sin(theta)*0.035,
    ],
    rotation:[
      crystal.rotation[0]+Math.sin(theta)*0.12,
      crystal.rotation[1]+Math.cos(theta)*0.18,
      crystal.rotation[2]+Math.sin(theta)*0.10,
    ]
  };
}
