import * as THREE from "three";

export type CrystalFinish = "clear" | "ice" | "cobalt" | "frost";

type Palette = Readonly<{
  shell: readonly [string,string,string];
  attenuation: readonly [string,string,string];
  core: readonly [string,string,string];
  transmission: number;
  roughness: number;
  ior: number;
  dispersion: number;
  edgeColor: string;
  edgeOpacity: number;
}>;

const PALETTES: Record<CrystalFinish,Palette> = {
  clear: {
    shell:["#f3fcff","#e0efff","#d3e6ff"],
    attenuation:["#dcefff","#a8c8f5","#b5d7fd"],
    core:["#c6dbea","#a8c6ee","#b5cdeb"],
    transmission:.97,roughness:.045,ior:1.55,dispersion:.07,edgeColor:"#a6c4e4",edgeOpacity:.28,
  },
  ice:{
    shell:["#d2edff","#abd4ff","#b0d7ff"],
    attenuation:["#a3d7ff","#74b8f7","#8ec1f7"],
    core:["#a8d6f5","#6fabea","#a2c7ef"],
    transmission:.90,roughness:.075,ior:1.65,dispersion:.08,edgeColor:"#d2eaff",edgeOpacity:.33,
  },
  cobalt:{
    shell:["#80b7ff","#4b83ff","#699dff"],
    attenuation:["#498bf1","#1f4fc2","#467ce5"],
    core:["#5a92d9","#1947aa","#4282d2"],
    transmission:.77,roughness:.085,ior:1.72,dispersion:.1,edgeColor:"#b0d5ff",edgeOpacity:.40,
  },
  frost:{
    shell:["#eff8f9","#b5d6fb","#d5e7f5"],
    attenuation:["#e2f5ff","#9dbbe9","#c2dcf4"],
    core:["#d1e7f0","#a1bbe5","#c7d8e9"],
    transmission:.53,roughness:.37,ior:1.49,dispersion:0,edgeColor:"#c1d6e8",edgeOpacity:.20,
  },
};

export function createCrystalBodyMaterials(finish:CrystalFinish){
  const p=PALETTES[finish];
  const shell=p.shell.map((color,i)=>new THREE.MeshPhysicalMaterial({
    color, vertexColors:true, metalness:0, roughness:i===2?p.roughness*.65:p.roughness,
    transmission:p.transmission, ior:p.ior, thickness:.30,
    attenuationColor:p.attenuation[i], attenuationDistance:.62,
    dispersion:p.dispersion, envMapIntensity:1.4, specularIntensity:1,
    clearcoat:.75,clearcoatRoughness:Math.min(.25,p.roughness*.58),
  }));
  const core=p.core.map(color=>new THREE.MeshStandardMaterial({
    color, vertexColors:true,metalness:.32,roughness:finish==="frost"?.38:.20,envMapIntensity:1.2,
  }));
  const edge=new THREE.LineBasicMaterial({
    color:p.edgeColor, transparent:true,opacity:p.edgeOpacity,depthWrite:false,
  });
  return {shell,core,edge,dispose(){[...shell,...core,edge].forEach(material=>material.dispose());}};
}
