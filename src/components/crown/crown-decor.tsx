import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { FormPart } from "./form-types";
import type { MotionFrame } from "./scene-pose";
import { CrystalFacets, useCrystalResources } from "./crystal-resources";
import { getCrownInlay, getCrownFloating, getCrownFloatPose } from "./crown-layout";


const GROWTH_UP = new THREE.Vector3(0,1,0);

export function CrownInlay({parts,center,scale}:{
  parts:readonly FormPart[]; center:THREE.Vector3; scale:number;
}) {
  const resources=useCrystalResources();
  const placements=useMemo(()=>getCrownInlay(parts,center,scale).map((entry,index)=>{
    const normal=new THREE.Vector3(...entry.normal);
    // Grow at a slight oblique angle to reveal the prism, while keeping its
    // axis outward and its lower tip securely intersecting the host face.
    const tangent=GROWTH_UP.clone().addScaledVector(normal,-GROWTH_UP.dot(normal)).normalize();
    const across=normal.clone().cross(tangent);
    const axis=normal.clone().addScaledVector(tangent,.94+(index%3)*.22)
      .addScaledVector(across,[.22,-.18,.12][index%3]).normalize();
    const quaternion=new THREE.Quaternion()
      .setFromUnitVectors(GROWTH_UP,axis)
      .multiply(new THREE.Quaternion().setFromAxisAngle(GROWTH_UP,entry.roll));
    const position=new THREE.Vector3(...entry.contact).addScaledVector(normal,entry.height*.16);
    return {...entry,position,quaternion};
  }),[parts,center,scale]);
  return <group dispose={null}>
    {placements.map((entry,index)=><group key={index} position={entry.position} quaternion={entry.quaternion}
      scale={[entry.size,entry.height,entry.size*.86]}>
      <CrystalFacets tint={entry.tint} resources={resources}/>
    </group>)}
  </group>;
}

export function CrownFloating({motionRef}:{
  motionRef:RefObject<MotionFrame>;
}) {
  const resources=useCrystalResources();
  const floats=useMemo(() => getCrownFloating(), []);
  const groups=useRef<Array<THREE.Group|null>>([]);
  useFrame(()=>{
    for(let i=0;i<floats.length;i++){
      const group=groups.current[i];
      if(!group)continue;
      const pose=getCrownFloatPose(floats[i],motionRef.current);
      group.position.set(...pose.position);
      group.rotation.set(...pose.rotation);
    }
  });
  return <group dispose={null}>
    {floats.map((crystal,index)=><group key={index} ref={group=>{groups.current[index]=group;}}
      position={crystal.position} rotation={crystal.rotation} scale={[crystal.size,crystal.size*1.48,crystal.size*.86]}>
      <CrystalFacets tint={crystal.tint} resources={resources}/>
    </group>)}
  </group>;
}
