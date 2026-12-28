import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

// Positions stay on the existing southern road corridor; no save data or
// construction collision rules are changed. Point lights never cast shadows.
export function StreetLights(){
  const {scene}=useThree();
  const poles=useRef<THREE.InstancedMesh>(null),bulbs=useRef<THREE.InstancedMesh>(null);
  const lamps=useRef<(THREE.PointLight|null)[]>([]);
  const data=useMemo(()=>({box:new THREE.BoxGeometry(1,1,1),sphere:new THREE.SphereGeometry(1,8,6),pole:new THREE.MeshStandardMaterial({color:'#5c6258',roughness:.8}),bulb:new THREE.MeshStandardMaterial({color:'#f5e8bd',emissive:'#ffc46d',emissiveIntensity:0,roughness:.4}),dummy:new THREE.Object3D(),positions:[-7.12,5.12].flatMap(x=>[31.5,38,44.5].map(z=>({x,z})))}),[]);
  useEffect(()=>{const poleMesh=poles.current,bulbMesh=bulbs.current;if(!poleMesh||!bulbMesh)return;data.positions.forEach((p,i)=>{const d=data.dummy;d.rotation.set(0,0,0);d.position.set(p.x, .75,p.z);d.scale.set(.07,1.5,.07);d.updateMatrix();poleMesh.setMatrixAt(i*2,d.matrix);d.position.set(p.x+.13,1.48,p.z);d.scale.set(.3,.06,.06);d.updateMatrix();poleMesh.setMatrixAt(i*2+1,d.matrix);d.position.set(p.x+.25,1.42,p.z);d.scale.set(.11,.11,.11);d.updateMatrix();bulbMesh.setMatrixAt(i,d.matrix);});poleMesh.instanceMatrix.needsUpdate=true;bulbMesh.instanceMatrix.needsUpdate=true;poleMesh.computeBoundingSphere();bulbMesh.computeBoundingSphere();return()=>{poleMesh.dispose();bulbMesh.dispose();data.box.dispose();data.sphere.dispose();data.pole.dispose();data.bulb.dispose();};},[data]);
  useFrame(()=>{const mood=scene.userData.farmAtmosphere as {isNight?:boolean;nightLevel?:number}|undefined;const amount=THREE.MathUtils.clamp(mood?.nightLevel??(mood?.isNight?1:0),0,1);data.bulb.emissiveIntensity=amount*2.2;for(const light of lamps.current)if(light)light.intensity=amount*1.5;});
  return <group dispose={null}>
    <instancedMesh ref={poles} args={[data.box,data.pole,data.positions.length*2]} raycast={()=>null}/>
    <instancedMesh ref={bulbs} args={[data.sphere,data.bulb,data.positions.length]} raycast={()=>null}/>
    {[data.positions[1],data.positions[4]].map((p,i)=><pointLight key={i} ref={node=>{lamps.current[i]=node;}} position={[p.x+.25,1.42,p.z]} color="#ffd190" intensity={0} distance={4} decay={2}/>)}
  </group>;
}
