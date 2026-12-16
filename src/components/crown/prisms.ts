import * as THREE from "three";
import {ConvexGeometry} from "three/addons/geometries/ConvexGeometry.js";
import type {FormPart,Vector} from "./form-types";

/** Irregular six-sided quartz sections. Three unequal shoulder heights give
 * natural, long crystalline faces and the slanted crown is sculpted, not a
 * cone placed on a cylinder. Convex-hull construction removes any internal
 * or redundant vertices and closes both ends. */
type QuartzSpec = Readonly<{
  length:number;
  radiusX:number;
  radiusZ:number;
  phase:number;
  taper:number;
  lean:number;
  tipX:number;
  tipZ:number;
}>;

const SECTORS=[-.27,.73,1.91,2.93,4.02,5.12];
const RADII=[1.0,.91,1.08,.94,1.03,.90];
const CROWN=[.236,.30,.23,.275,.19,.255];
const BASE=[.16,.125,.19,.095,.14,.12];

function quartzGeometry(spec:QuartzSpec):THREE.BufferGeometry {
  const points:THREE.Vector3[]=[];
  for (let i=0;i<SECTORS.length;i++) {
    const a=SECTORS[i]+spec.phase;
    const x=Math.cos(a)*spec.radiusX*RADII[i];
    const z=Math.sin(a)*spec.radiusZ*RADII[i];
    // Lower and upper girdles are slightly oblique. The broad tapered
    // body retains the recognizable quartz habit while avoiding symmetry.
    points.push(new THREE.Vector3(x*(.78+spec.taper*.09)-spec.lean*.18,
      spec.length*(-.5+BASE[i]),z*.79));
    points.push(new THREE.Vector3(x*(.94-spec.taper*.09)+spec.lean*.24,
      spec.length*(.5-CROWN[i]),z*.94));
    points.push(new THREE.Vector3(x*.99+spec.lean*.09,
      spec.length*(-.025+(.5-i%3)*.025),z*.99));
  }
  points.push(new THREE.Vector3(-spec.radiusX*.28,-spec.length*.5,spec.radiusZ*.14));
  points.push(new THREE.Vector3(spec.tipX+spec.lean*.56,spec.length*.5,spec.tipZ));
  // A secondary slanted cleavage plane on the crown gives a visibly
  // asymmetric termination. The other tip remains a slender silhouette.
  points.push(new THREE.Vector3(-spec.radiusX*.47+spec.lean*.39,
    spec.length*.395,-spec.radiusZ*.52));
  const geometry=new ConvexGeometry(points);
  geometry.center();
  const normals=geometry.getAttribute("normal");
  const positions=geometry.getAttribute("position");
  const colors:number[]=[];
  for(let i=0;i<positions.count;i+=3) {
    const nx=normals.getX(i),ny=normals.getY(i),nz=normals.getZ(i);
    // Slightly weight broad faces separately from inclined facets. Actual
    // reflection/refraction is supplied by the shared ICE/COBALT materials.
    const luminance=.87+.10*(.5+.5*Math.sin(nx*3.4+nz*.8))-.045*Math.abs(ny);
    for(let j=0;j<3;j++)colors.push(luminance,Math.min(1,luminance+.025),Math.min(1,luminance+.06));
  }
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

function crystalBetween(
  bottom:Vector, top:Vector, radiusX:number,radiusZ:number,phase:number,
  taper:number,lean:number,palette:FormPart["palette"]
):FormPart {
  const root=new THREE.Vector3(...bottom);
  const tip=new THREE.Vector3(...top);
  const axis=tip.clone().sub(root);
  const length=axis.length();
  const quaternion=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize());
  const euler=new THREE.Euler().setFromQuaternion(quaternion);
  const midpoint=root.clone().lerp(tip,.5);
  return {
    geometry:quartzGeometry({
      length,radiusX,radiusZ,phase,taper,lean,
      tipX:radiusX*.16,tipZ:-radiusZ*.25,
    }),
    position:midpoint.toArray(),
    rotation:[euler.x,euler.y,euler.z],
    palette,
  };
}

/** CROWN — four different crystalline growth habits emerging at one root.
 * The short foreground crystal and narrow rear point create depth; the
 * two main divergent stems create a clean V of negative space. */
export function createCobaltCrown():FormPart[] {
  return [
    crystalBetween([-.12,-1.63,-.10],[-.50,1.76,-.13],.57,.49,.16,.28,.15,"blue"),
    crystalBetween([.12,-1.58,.045],[1.38,.99,.16],.47,.43,.62,.8,-.10,"blue"),
    crystalBetween([-.25,-1.52,.25],[-1.43,.34,.40],.37,.31,.45,.5,.02,"white"),
    crystalBetween([.02,-1.59,.30],[.29,.46,1.11],.27,.24,-.22,.35,.07,"edge")
  ];
}
