import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import type { UtilityKind } from '../modelCatalog';

function Block({position,size,color}:{position:[number,number,number];size:[number,number,number];color:string}){return <mesh position={position} castShadow receiveShadow><boxGeometry args={size}/><meshStandardMaterial color={color} roughness={.8}/></mesh>;}
export function UtilityModel({kind}:{kind:UtilityKind}){
  const rotor=useRef<THREE.Group>(null);
  useFrame((_,dt)=>{if(rotor.current)rotor.current.rotation.z+=Math.min(dt,.1)*(kind==='wind_generator'?1.2:.6);});
  if(kind==='wind_generator')return <group><mesh position={[0,1.1,0]} castShadow><cylinderGeometry args={[.08,.15,2.2,8]}/><meshStandardMaterial color="#e7e8de"/></mesh><group ref={rotor} position={[0,2.15,.12]}>{[0,1,2].map(i=><mesh key={i} rotation={[0,0,i*Math.PI*2/3]} position={[-Math.sin(i*Math.PI*2/3)*.42,Math.cos(i*Math.PI*2/3)*.42,0]}><boxGeometry args={[.1,.8,.04]}/><meshStandardMaterial color="#f3f2e8"/></mesh>)}<mesh><sphereGeometry args={[.13,8,6]}/><meshStandardMaterial color="#d4d9d1"/></mesh></group></group>;
  if(kind==='solar_array')return <group><Block position={[0,.16,0]} size={[1.4,.3,.8]} color="#808f80"/><group position={[0,.54,0]} rotation={[-.38,0,0]}><Block position={[0,0,0]} size={[1.45,.08,.9]} color="#203b65"/>{[-.45,0,.45].map(x=><Block key={x} position={[x,.05,0]} size={[.025,.02,.85]} color="#b7d2d8"/>)}</group></group>;
  if(kind==='energy_storage')return <group><Block position={[0,.5,0]} size={[1.2,1,.8]} color="#728a78"/><Block position={[0,.5,.42]} size={[.7,.5,.04]} color="#245344"/><Block position={[0,.5,.45]} size={[.09,.35,.02]} color="#f5c453"/></group>;
  if(kind==='water_reservoir')return <group><mesh position={[0,.22,0]}><cylinderGeometry args={[.8,.85,.44,16]}/><meshStandardMaterial color="#858e87" roughness={1}/></mesh><mesh position={[0,.45,0]} rotation={[-Math.PI/2,0,0]}><circleGeometry args={[.68,16]}/><meshStandardMaterial color="#56a4b0" roughness={.3}/></mesh></group>;
  if(kind==='water_pump')return <group><Block position={[0,.22,0]} size={[1.25,.44,.8]} color="#7e8d83"/><Block position={[0,.65,0]} size={[.6,.5,.5]} color="#447d7e"/><mesh position={[.44,.45,0]} rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[.09,.09,.55,8]}/><meshStandardMaterial color="#b5c4bc"/></mesh></group>;
  return <group><Block position={[0,.5,0]} size={[1.65,1,.95]} color="#b0b1a0"/><Block position={[0,1.05,0]} size={[1.8,.12,1.1]} color="#52685e"/><group ref={rotor} position={[.55,.45,.54]}><mesh><torusGeometry args={[.32,.07,6,12]}/><meshStandardMaterial color="#628a96"/></mesh>{[0,1,2,3].map(i=><mesh key={i} rotation={[0,0,i*Math.PI/2]}><boxGeometry args={[.55,.06,.06]}/><meshStandardMaterial color="#628a96"/></mesh>)}</group></group>;
}
