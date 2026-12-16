import * as THREE from "three";
import type {FormPart} from "./form-types";

/**
 * Every authored crystal component is convex. The average of its vertices is
 * guaranteed to be inside that convex piece, unlike its AABB centre.
 */
export function gemInteriorCenter(geometry:THREE.BufferGeometry):THREE.Vector3 {
  const positions=geometry.getAttribute("position");
  if(!positions?.count)throw new Error("Crystal has no vertices.");
  const center=new THREE.Vector3();
  const vertex=new THREE.Vector3();
  for(let index=0;index<positions.count;index++)center.add(vertex.fromBufferAttribute(positions,index));
  return center.multiplyScalar(1/positions.count);
}
export function gemPaletteIndex(palette:FormPart["palette"]):0|1|2 {
  return palette==="blue"?1:palette==="edge"?2:0;
}

/**
 * Keep an optically clear shell and an inner polished reflector inside every
 * piece. The shell copies the authored silhouette; uniform scaling about an
 * interior point keeps the convex reflector strictly within that shell.
 * All returned resources are owned by the caller, never the source mesh.
 */
export function createGemOptics(geometry:THREE.BufferGeometry){
  const center=gemInteriorCenter(geometry);
  const shell=geometry.clone();
  const count=shell.getAttribute("position").count;
  const color=shell.getAttribute("color");
  if(!color||color.count!==count){
    shell.setAttribute("color",new THREE.Float32BufferAttribute(new Float32Array(count*3).fill(1),3));
  }
  if(!shell.getAttribute("normal"))shell.computeVertexNormals();
  shell.computeBoundingBox();shell.computeBoundingSphere();
  const core=shell.clone()
    .translate(-center.x,-center.y,-center.z)
    .scale(.55,.55,.55)
    .translate(center.x,center.y,center.z);
  const edges=new THREE.EdgesGeometry(shell,18);
  return {shell,core,edges,dispose(){shell.dispose();core.dispose();edges.dispose();}};
}
