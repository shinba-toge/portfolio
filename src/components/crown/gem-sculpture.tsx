import {useEffect,useMemo} from "react";
import {useThree} from "@react-three/fiber";
import type * as THREE from "three";
import type {FormPart} from "./form-types";
import {createCrystalBodyMaterials} from "./crystal-materials";
import {createGemOptics,gemPaletteIndex} from "./gem-optics";

export type GemFinish="ice"|"cobalt";

/** Preserve the two selected colour families in a more optical, gem-specific finish. */
function createGemMaterials(finish:GemFinish){
  const materials=createCrystalBodyMaterials(finish);
  const ice=finish==="ice";
  const shellColors=ice?["#e5f3ff","#d1e7ff","#e0f1ff"]:["#c1ddff","#99baff","#acd2ff"];
  const absorption=ice?["#a4c9f4","#80b0e9","#9ac6f3"]:["#689aef","#507ad8","#71a0ea"];
  const coreColors=ice?["#8fbdec","#6095d8","#94bfec"]:["#3165c3","#1d429d","#4777c9"];
  materials.shell.forEach((shell,index)=>{
    shell.color.set(shellColors[index]);
    shell.attenuationColor.set(absorption[index]);
    shell.transmission=ice?.94:.88;
    shell.roughness=.04;
    shell.clearcoatRoughness=.03;
    shell.ior=1.7;
    shell.thickness=.42;
    shell.attenuationDistance=.82;
    shell.envMapIntensity=1.65;
  });
  materials.core.forEach((core,index)=>{
    core.color.set(coreColors[index]);
    core.metalness=.55;
    core.roughness=.12;
    core.envMapIntensity=1.45;
  });
  materials.edge.color.set(ice?"#d9eeff":"#c8e2ff");
  materials.edge.opacity=.62;
  return materials;
}
export function GemSculpture({parts,center,scale,finish}:{
  parts:readonly FormPart[];
  center:THREE.Vector3;
  scale:number;
  finish:GemFinish;
}){
  const pieces=useMemo(()=>parts.map(part=>createGemOptics(part.geometry)),[parts]);
  const materials=useMemo(()=>createGemMaterials(finish),[finish]);
  const offset=useMemo(()=>center.clone().negate(),[center]);
  const invalidate=useThree(state=>state.invalidate);
  useEffect(()=>()=>pieces.forEach(piece=>piece.dispose()),[pieces]);
  useEffect(()=>()=>materials.dispose(),[materials]);
  useEffect(()=>{invalidate();},[pieces,materials,invalidate]);
  return <group scale={scale} dispose={null}><group position={offset}>
    {parts.map((part,index)=>{
      const slot=gemPaletteIndex(part.palette);
      const shell=part.palette==="grouped"?materials.shell:materials.shell[slot];
      const core=part.palette==="grouped"?materials.core:materials.core[slot];
      const optics=pieces[index];
      return <group key={index} position={part.position} rotation={part.rotation}>
        <mesh geometry={optics.core} material={core} castShadow receiveShadow/>
        <mesh geometry={optics.shell} material={shell}/>
        <lineSegments geometry={optics.edges} material={materials.edge}/>
      </group>;
    })}
  </group></group>;
}
