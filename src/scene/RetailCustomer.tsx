import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import type { GameState } from '../state';

/** A visitor approaches for a scheduled sale and walks away after buying. */
export function RetailCustomer({state}:{state:GameState}) {
  const visitor=useRef<THREE.Group>(null);
  useFrame(()=>{
    if(!visitor.current)return;
    const now=Date.now(),sale=(state.retail||[]).find(item=>item.readyAt-now<=8000&&now-item.readyAt<3000);
    visitor.current.visible=!!sale;if(!sale)return;
    const distance=sale.readyAt>now?Math.min(1,(sale.readyAt-now)/8000):Math.min(1,(now-sale.readyAt)/3000);
    visitor.current.position.set(2.2*distance,0,1.1*distance);
    visitor.current.rotation.y=sale.readyAt>now?-2.1:1.04;
  });
  return <group ref={visitor} visible={false}>
    <mesh position={[0,.35,0]} raycast={()=>null} userData={{noShadow:true}}><boxGeometry args={[.3,.45,.2]}/><meshStandardMaterial color="#6d8fa3"/></mesh>
    <mesh position={[0,.69,0]} raycast={()=>null} userData={{noShadow:true}}><sphereGeometry args={[.16,10,8]}/><meshStandardMaterial color="#e8bd91"/></mesh>
    <mesh position={[0,.87,0]} raycast={()=>null} userData={{noShadow:true}}><cylinderGeometry args={[.17,.2,.08,10]}/><meshStandardMaterial color="#a77b4a"/></mesh>
  </group>;
}
