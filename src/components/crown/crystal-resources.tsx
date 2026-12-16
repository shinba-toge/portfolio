import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  createCrystalGeometry,
  type CrystalTint,
} from "./crystal-geometry";

export function useCrystalResources() {
  const geometry = useMemo(() => createCrystalGeometry(), []);
  const edges = useMemo(()=>new THREE.EdgesGeometry(geometry,16),[geometry]);
  const edgeMaterial = useMemo(()=>new THREE.LineBasicMaterial({
    color:"#d9ecff",transparent:true,opacity:0.64,depthWrite:false,
  }),[]);
  const materials = useMemo<Record<CrystalTint,THREE.MeshPhysicalMaterial>>(() => {
    const common:THREE.MeshPhysicalMaterialParameters = {
      flatShading:true, vertexColors:true, roughness:0.065, metalness:0,
      ior:1.7, thickness:0.26, clearcoat:0.74, clearcoatRoughness:0.04,
      attenuationDistance:0.62, envMapIntensity:1.4, specularIntensity:1,
      dispersion:0.1,
    };
    return {
      ice:new THREE.MeshPhysicalMaterial({
        ...common,color:"#e6f3ff", transmission:0.88, attenuationColor:"#9fbeed",
      }),
      mist:new THREE.MeshPhysicalMaterial({
        ...common,color:"#b3d7ff", transmission:0.82, attenuationColor:"#79a3ef",
      }),
      cobalt:new THREE.MeshPhysicalMaterial({
        ...common,color:"#86afff", transmission:0.76, attenuationColor:"#497bdc",
      }),
    };
  },[]);
  // A smaller reflective crystal core catches light through the clear facets
  // instead of letting the whole gemstone visually dissolve on a white page.
  const cores = useMemo<Record<CrystalTint,THREE.MeshStandardMaterial>>(() => {
    const common={flatShading:true,vertexColors:true,metalness:0.48,roughness:0.14,envMapIntensity:1.25};
    return {
      ice:new THREE.MeshStandardMaterial({...common,color:"#c3dfff"}),
      mist:new THREE.MeshStandardMaterial({...common,color:"#83b6fc"}),
      cobalt:new THREE.MeshStandardMaterial({...common,color:"#2855b7"}),
    };
  },[]);
  const invalidate = useThree(state=>state.invalidate);
  useEffect(()=>{
    invalidate();
    return ()=>{
      geometry.dispose();
      edges.dispose();
      edgeMaterial.dispose();
      Object.values(materials).forEach(material=>material.dispose());
      Object.values(cores).forEach(material=>material.dispose());
    };
  },[geometry,edges,edgeMaterial,materials,cores,invalidate]);
  return {geometry,edges,edgeMaterial,materials,cores};
}

type Resources=ReturnType<typeof useCrystalResources>;

export function CrystalFacets({tint,resources}:{tint:CrystalTint;resources:Resources}) {
  return <>
    <mesh geometry={resources.geometry} material={resources.cores[tint]} scale={0.55}/>
    <mesh geometry={resources.geometry} material={resources.materials[tint]}/>
    <lineSegments geometry={resources.edges} material={resources.edgeMaterial}/>
  </>;
}
