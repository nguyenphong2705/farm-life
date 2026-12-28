import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import type { NatureVariant } from '../modelCatalog';

const treeColors:Partial<Record<NatureVariant,string>>={cherry:'#ee91b6',maple:'#b74837',willow:'#7fa767',apple:'#6b984a',ancient:'#517c42'};
const flowers:Partial<Record<NatureVariant,string>>={tulip:'#f09b35',lavender:'#9873c4',rose:'#d94965',flower_bed:'#ffd46b'};
export function NatureDecoration({kind}:{kind:NatureVariant}) {
  const crown=useRef<THREE.Group>(null);
  useFrame(({clock})=>{if(crown.current)crown.current.rotation.z=Math.sin(clock.elapsedTime*.8)*.018;});
  if (treeColors[kind]) {
    const willow=kind==='willow', ancient=kind==='ancient';
    return <group>
      <mesh position={[0,.65,0]} castShadow><cylinderGeometry args={[ancient?.19:.11,ancient?.27:.16,1.3,7]}/><meshStandardMaterial color="#76523b" roughness={1}/></mesh>
      <group ref={crown} position={[0,1.25,0]}>
        {[[0,.28,0,.58],[-.4,.08,.05,.42],[.38,.13,-.05,.43],[0,.16,.34,.37]].map(([x,y,z,r],i)=><mesh key={i} position={[x,y,z]} scale={[1,willow?.7:.82,1]} castShadow><dodecahedronGeometry args={[r,1]}/><meshStandardMaterial color={treeColors[kind]} roughness={.95}/></mesh>)}
        {willow&&[-.45,-.15,.15,.45].map((x,i)=><mesh key={i} position={[x,-.25,.13]}><coneGeometry args={[.18,.7,6]}/><meshStandardMaterial color="#6d995f" roughness={1}/></mesh>)}
        {kind==='apple'&&[[-.3,.25,.32],[.3,.18,.3],[0,.48,.43]].map(([x,y,z],i)=><mesh key={i} position={[x,y,z]}><sphereGeometry args={[.075,7,5]}/><meshStandardMaterial color="#d54238"/></mesh>)}
      </group>
    </group>;
  }
  if(kind==='snow_pine') return <group><mesh position={[0,.35,0]}><cylinderGeometry args={[.1,.14,.7,6]}/><meshStandardMaterial color="#75523b"/></mesh>{[0,1,2].map(i=><group key={i} position={[0,.65+i*.37,0]}><mesh castShadow><coneGeometry args={[.58-i*.11,.9,7]}/><meshStandardMaterial color="#426a50"/></mesh><mesh position={[0,.26,0]}><coneGeometry args={[(.58-i*.11)*.52,.4,7]}/><meshStandardMaterial color="#f0f7f4"/></mesh></group>)}</group>;
  if(kind==='fish_pond') return <group><mesh position={[0,.07,0]} scale={[.9,.12,.67]} receiveShadow><sphereGeometry args={[1,16,10]}/><meshStandardMaterial color="#807e70" roughness={1}/></mesh><mesh position={[0,.18,0]} rotation={[-Math.PI/2,0,0]} scale={[.76,.55,1]}><circleGeometry args={[1,24]}/><meshStandardMaterial color="#419aa6" roughness={.3} metalness={.12}/></mesh>{[-.25,.15].map((x,i)=><mesh key={i} position={[x,.2,i?.1:-.15]} rotation={[-Math.PI/2,0,i]}><circleGeometry args={[.06,6]}/><meshBasicMaterial color={i?'#f5d8a2':'#e87d56'}/></mesh>)}</group>;
  if(kind==='garden_rock') return <mesh position={[0,.23,0]} scale={[.46,.3,.38]} castShadow><dodecahedronGeometry args={[1,0]}/><meshStandardMaterial color="#8c9690" roughness={1}/></mesh>;
  const flowerColor=flowers[kind];
  return <group>
    <mesh position={[0,.16,0]} scale={[.43,.2,.4]}><sphereGeometry args={[1,9,6]}/><meshStandardMaterial color="#4e8647" roughness={1}/></mesh>
    {flowerColor&&[[-.22,-.18],[.18,-.15],[0,.12],[.25,.2],[-.2,.23]].map(([x,z],i)=><mesh key={i} position={[x,.32+(i%2)*.06,z]} scale={kind==='lavender'?[.07,.18,.07]:[.1,.09,.1]}><sphereGeometry args={[1,7,5]}/><meshStandardMaterial color={kind==='flower_bed'&&i%2?'#f59ab5':flowerColor} roughness={.9}/></mesh>)}
  </group>;
}
