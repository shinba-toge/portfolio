import * as THREE from "three";
import type { FormPart } from "./form-types";
import type { MotionFrame } from "./scene-pose";
import {
  getFloatingPose,
  type AttachedPlacement,
  type CrystalTint,
  type FloatingCrystal,
} from "./crystal-geometry";


const ATTACHED_COUNT = 8;
const FLOATING_COUNT = 6;

type Target = readonly [x:number, y:number, size:number, tint:CrystalTint];

/**
 * Artwork-relative screen-plane anchors, rather than randomized positions.
 * Large growth clusters live toward the shoulders, while smaller crystals
 * trace the lower stem bevels. Each richer density adds to the previous
 * design instead of reshuffling its composition.
 */
const ANCHORS: readonly Target[] = [
  [-0.45, -0.62, 0.34, "cobalt"],
  [ 0.76, -0.06, 0.30, "mist"],
  [-0.43,  0.59, 0.25, "ice"],
  [ 0.12, -1.10, 0.31, "cobalt"],
  [-0.96, -0.42, 0.25, "mist"],
  [ 1.02,  0.36, 0.24, "cobalt"],
  [-0.17, -0.34, 0.22, "mist"],
  [ 0.56, -0.55, 0.26, "ice"],
  [-0.60,  0.22, 0.20, "cobalt"],
  [ 0.29, -1.28, 0.19, "mist"],
  [-0.67, -1.12, 0.23, "ice"],
  [ 0.75, -0.92, 0.22, "cobalt"],
];
const ROLL = [0.22,-0.4,0.64,-0.18,0.37,-0.52,0.86,-0.65,0.13,0.79,-0.8,0.48] as const;
const HEIGHT = [1.52,1.36,1.48,1.62,1.38,1.33,1.42,1.4,1.4,1.32,1.35,1.46] as const;
const VIEW = new THREE.Vector3(3.4,2.1,10).normalize();
const RIGHT = new THREE.Vector3(0,1,0).cross(VIEW).normalize();
const UP = VIEW.clone().cross(RIGHT).normalize();

/** The crystal contacts are actual intersections with the transformed Crown meshes. */
export function getCrownInlay(
  parts:readonly FormPart[], center:THREE.Vector3, scale:number,
):AttachedPlacement[] {
  if(!parts.length) return [];
  const result:AttachedPlacement[]=[];
  const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  const meshes=parts.map(part=>{
    const mesh=new THREE.Mesh(part.geometry,material);
    mesh.position.copy(new THREE.Vector3(...(part.position??[0,0,0])).sub(center).multiplyScalar(scale));
    mesh.rotation.set(...(part.rotation??[0,0,0]));
    mesh.scale.setScalar(scale);
    mesh.updateMatrixWorld();
    return mesh;
  });
  const ray=new THREE.Raycaster();
  const direction=VIEW.clone().negate();
  const normalMatrix=new THREE.Matrix3();
  try {
    for(const [anchor,x] of ANCHORS.slice(0,ATTACHED_COUNT).map((a,i)=>[a,i] as const)){
      const [targetX,targetY,size,tint]=anchor;
      let found=false;
      // Search nearest eligible facet when an intentional screen-space anchor
      // lands in negative space. Never attach to an invisible back surface.
      for(let radius=0;radius<=8 && !found;radius++){
        const steps=radius===0?1:16;
        for(let i=0;i<steps;i++){
          const angle=(i+radius/3)*2*Math.PI/steps;
          const r=radius*.075;
          const origin=VIEW.clone().multiplyScalar(9)
            .addScaledVector(RIGHT,targetX+Math.cos(angle)*r)
            .addScaledVector(UP,targetY+Math.sin(angle)*r);
          ray.set(origin,direction);
          const hit=ray.intersectObjects(meshes,false)[0];
          if(!hit?.face) continue;
          const normal=hit.face.normal.clone().applyNormalMatrix(normalMatrix.getNormalMatrix(hit.object.matrixWorld));
          if(normal.dot(VIEW)<.24) continue;
          if(result.some(prior=>hit.point.distanceTo(new THREE.Vector3(...prior.contact))<Math.max(.15,(prior.size+size)*.49))) continue;
          result.push({
            contact:hit.point.toArray(),normal:normal.toArray(),size,
            height:size*HEIGHT[x],roll:ROLL[x],tint,
          });
          found=true;
          break;
        }
      }
    }
    return result;
  }finally{
    material.dispose();
  }
}

const FLOATS: readonly FloatingCrystal[] = [
  { position:[-1.86,0.42,-0.75], rotation:[.38,.12,-.47],size:.45,tint:"mist",offset:.8,depth:.55 },
  { position:[1.56,1.56,-1.12],rotation:[.42,-.63,.42],size:.31,tint:"ice",offset:2.4,depth:.35 },
  { position:[1.92,-.52,.86],rotation:[-.22,.59,.66],size:.49,tint:"cobalt",offset:3.8,depth:1 },
  { position:[-1.60,-1.14,.72],rotation:[.54,.33,-.72],size:.28,tint:"mist",offset:1.6,depth:.85 },
  { position:[1.72,.57,-.42],rotation:[.18,.37,.48],size:.26,tint:"cobalt",offset:4.4,depth:.65 },
  { position:[-.94,1.60,.54],rotation:[.62,-.30,-.50],size:.25,tint:"mist",offset:5.3,depth:.8 },
  { position:[-2.17,-.29,.34],rotation:[.25,.62,-.21],size:.21,tint:"cobalt",offset:3.4,depth:.7 },
  { position:[.89,-1.54,-.84],rotation:[-.25,.45,.41],size:.23,tint:"ice",offset:1.2,depth:.45 },
  { position:[1.39,.17,1.18],rotation:[.61,.33,-.39],size:.19,tint:"mist",offset:2.9,depth:.9 },
];

export function getCrownFloating():readonly FloatingCrystal[] {
  return FLOATS.slice(0,FLOATING_COUNT);
}

export function getCrownFloatPose(crystal:FloatingCrystal, frame:MotionFrame) {
  return getFloatingPose(crystal,frame);
}
