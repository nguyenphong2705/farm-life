import { useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import type { NatureVariant } from '../modelCatalog';

const treeColors: Partial<Record<NatureVariant, string>> = { cherry: '#f69ac0', maple: '#c24a38', willow: '#7ca864', apple: '#6b984a', ancient: '#4f7b40' };
const flowers: Partial<Record<NatureVariant, string>> = { tulip: '#f59e0b', lavender: '#8b5cf6', rose: '#e11d48', flower_bed: '#fbbf24' };

export function NatureDecoration({ kind }: { kind: NatureVariant }) {
  const { scene } = useThree();
  const crown = useRef<THREE.Group>(null);
  const wheel = useRef<THREE.Group>(null);
  const jet = useRef<THREE.Mesh>(null);
  const lampMat = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    if (crown.current) crown.current.rotation.z = Math.sin(t * .85) * .02;
    if (wheel.current) {
      if (kind === 'ferris_wheel') wheel.current.rotation.z += Math.min(dt, .1) * .35;
      else if (kind === 'carousel') wheel.current.rotation.y += Math.min(dt, .1) * .75;
    }
    if (jet.current) {
      const s = 1 + Math.sin(t * 4.8) * .15;
      jet.current.scale.set(1, s, 1);
    }
    if (lampMat.current) {
      const mood = scene.userData.farmAtmosphere as { isNight?: boolean; nightLevel?: number } | undefined;
      const night = THREE.MathUtils.clamp(mood?.nightLevel ?? (mood?.isNight ? 1 : 0), 0, 1);
      lampMat.current.emissiveIntensity = .25 + night * 2.4;
    }
  });

  if (kind === 'ferris_wheel') {
    const gondolas = 8;
    return <group>
      <mesh position={[0, .1, 0]} castShadow receiveShadow><boxGeometry args={[1.6, .2, 1.2]}/><meshStandardMaterial color="#8f958e" roughness={.9}/></mesh>
      {[-.45, .45].map(z => <group key={z} position={[0, 0, z]}>
        <mesh position={[-.45, 1.05, 0]} rotation={[0, 0, -.32]} castShadow><boxGeometry args={[.1, 2.2, .1]}/><meshStandardMaterial color="#d8dee0" roughness={.5}/></mesh>
        <mesh position={[.45, 1.05, 0]} rotation={[0, 0, .32]} castShadow><boxGeometry args={[.1, 2.2, .1]}/><meshStandardMaterial color="#d8dee0" roughness={.5}/></mesh>
      </group>)}
      <group ref={wheel} position={[0, 2.05, 0]}>
        <mesh><torusGeometry args={[1.45, .06, 8, 28]}/><meshStandardMaterial color="#f5e6c8" roughness={.45}/></mesh>
        <mesh position={[0, 0, .25]}><torusGeometry args={[1.45, .04, 8, 28]}/><meshStandardMaterial color="#f5e6c8" roughness={.45}/></mesh>
        <mesh position={[0, 0, -.25]}><torusGeometry args={[1.45, .04, 8, 28]}/><meshStandardMaterial color="#f5e6c8" roughness={.45}/></mesh>
        {Array.from({ length: gondolas }, (_, i) => {
          const a = i * Math.PI * 2 / gondolas;
          const colors = ['#e1584f', '#f4b43a', '#4aa7b5', '#8767c4'];
          return <group key={i}>
            <mesh rotation={[0, 0, a]}><boxGeometry args={[.04, 2.9, .04]}/><meshStandardMaterial color="#dce2e6" roughness={.5}/></mesh>
            <mesh position={[Math.cos(a) * 1.45, Math.sin(a) * 1.45, 0]} castShadow>
              <boxGeometry args={[.36, .34, .36]}/><meshStandardMaterial color={colors[i % colors.length]} roughness={.65}/>
            </mesh>
          </group>;
        })}
      </group>
    </group>;
  }

  if (kind === 'carousel') {
    const horses = 6;
    return <group>
      <mesh position={[0, .14, 0]} castShadow receiveShadow><cylinderGeometry args={[1.25, 1.35, .28, 20]}/><meshStandardMaterial color="#dfd4be" roughness={.8}/></mesh>
      <group ref={wheel}>
        <mesh position={[0, 1.15, 0]} castShadow><cylinderGeometry args={[.18, .22, 1.9, 12]}/><meshStandardMaterial color="#f3d27a" roughness={.5}/></mesh>
        <mesh position={[0, 2.25, 0]} castShadow><coneGeometry args={[1.38, .85, 12]}/><meshStandardMaterial color="#d84a42" roughness={.65}/></mesh>
        <mesh position={[0, 1.85, 0]}><cylinderGeometry args={[1.32, 1.32, .14, 16]}/><meshStandardMaterial color="#f7ebd2" emissive="#ffd47a" emissiveIntensity={.45} roughness={.5}/></mesh>
        {Array.from({ length: horses }, (_, i) => {
          const a = i * Math.PI * 2 / horses;
          return <group key={i} position={[Math.cos(a) * .9, 0, Math.sin(a) * .9]} rotation={[0, -a, 0]}>
            <mesh position={[0, 1.05, 0]}><cylinderGeometry args={[.03, .03, 1.65, 6]}/><meshStandardMaterial color="#f5ca5c" metalness={.4}/></mesh>
            <mesh position={[0, .72 + (i % 2) * .16, 0]} castShadow><boxGeometry args={[.18, .22, .38]}/><meshStandardMaterial color={i % 2 ? '#faf5ea' : '#c77c4e'} roughness={.75}/></mesh>
          </group>;
        })}
      </group>
    </group>;
  }

  if (kind === 'fountain') {
    return <group>
      <mesh position={[0, .18, 0]} castShadow receiveShadow><cylinderGeometry args={[.88, .96, .36, 20]}/><meshStandardMaterial color="#9aa09b" roughness={.88}/></mesh>
      <mesh position={[0, .37, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[.76, 20]}/><meshStandardMaterial color="#4bb3c7" roughness={.22} metalness={.1}/></mesh>
      <mesh position={[0, .58, 0]} castShadow><cylinderGeometry args={[.16, .24, .55, 12]}/><meshStandardMaterial color="#aeb3ad" roughness={.85}/></mesh>
      <mesh position={[0, .86, 0]} castShadow><cylinderGeometry args={[.44, .32, .14, 16]}/><meshStandardMaterial color="#a6aba5" roughness={.85}/></mesh>
      <mesh ref={jet} position={[0, 1.25, 0]}><coneGeometry args={[.22, .75, 10]}/><meshBasicMaterial color="#def9ff" transparent opacity={.74} depthWrite={false}/></mesh>
    </group>;
  }

  if (kind === 'statue') {
    return <group>
      <mesh position={[0, .14, 0]} castShadow receiveShadow><boxGeometry args={[1.15, .28, 1.15]}/><meshStandardMaterial color="#8f948e" roughness={.92}/></mesh>
      <mesh position={[0, .62, 0]} castShadow><boxGeometry args={[.72, .72, .72]}/><meshStandardMaterial color="#a4a9a2" roughness={.88}/></mesh>
      <mesh position={[0, 1.38, 0]} castShadow><cylinderGeometry args={[.18, .24, .82, 10]}/><meshStandardMaterial color="#c9a55b" metalness={.45} roughness={.42}/></mesh>
      <mesh position={[0, 1.9, 0]} castShadow><sphereGeometry args={[.18, 10, 8]}/><meshStandardMaterial color="#d4b168" metalness={.45} roughness={.4}/></mesh>
    </group>;
  }

  if (kind === 'street_lamp') {
    return <group>
      <mesh position={[0, .14, 0]} castShadow><cylinderGeometry args={[.16, .2, .28, 8]}/><meshStandardMaterial color="#3c4542" roughness={.7}/></mesh>
      <mesh position={[0, 1.05, 0]} castShadow><cylinderGeometry args={[.06, .09, 1.75, 8]}/><meshStandardMaterial color="#424b48" roughness={.7}/></mesh>
      <mesh position={[0, 2.02, 0]}><cylinderGeometry args={[.19, .14, .28, 6]}/><meshStandardMaterial ref={lampMat} color="#fff0c4" emissive="#ffc764" emissiveIntensity={.35} roughness={.3} toneMapped={false}/></mesh>
      <mesh position={[0, 2.22, 0]}><coneGeometry args={[.24, .18, 6]}/><meshStandardMaterial color="#333c39" roughness={.75}/></mesh>
    </group>;
  }

  if (kind === 'greenhouse') {
    return <group>
      <mesh position={[0, .2, 0]} castShadow receiveShadow><boxGeometry args={[2.3, .4, 1.7]}/><meshStandardMaterial color="#8f8c7d" roughness={.92}/></mesh>
      <mesh position={[0, .92, 0]} castShadow><boxGeometry args={[2.22, 1.05, 1.62]}/><meshStandardMaterial color="#cdebf2" transparent opacity={.48} roughness={.15} metalness={.1}/></mesh>
      <mesh position={[0, 1.45, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[.81, .81, 2.24, 12, 1, false, 0, Math.PI]}/><meshStandardMaterial color="#d8f2f7" transparent opacity={.52} roughness={.15}/></mesh>
      {[-.8, 0, .8].map(x => <mesh key={x} position={[x, .42, 0]}><boxGeometry args={[.45, .36, 1.2]}/><meshStandardMaterial color="#4c8c42" roughness={.9}/></mesh>)}
    </group>;
  }

  if (treeColors[kind]) {
    const willow = kind === 'willow', ancient = kind === 'ancient', cherry = kind === 'cherry';
    return <group>
      <mesh position={[0, .65, 0]} castShadow><cylinderGeometry args={[ancient ? .19 : .11, ancient ? .27 : .16, 1.3, 7]}/><meshStandardMaterial color="#76523b" roughness={1}/></mesh>
      <group ref={crown} position={[0, 1.25, 0]}>
        {[[0, .32, 0, .62], [-.42, .1, .06, .45], [.4, .14, -.06, .46], [0, .18, .36, .4], ...(cherry ? [[.18, .48, -.16, .38], [-.2, .42, .22, .36]] : [])].map(([x, y, z, r], i) => (
          <mesh key={i} position={[x, y, z]} scale={[1, willow ? .7 : .82, 1]} castShadow>
            <dodecahedronGeometry args={[r, 1]}/>
            <meshStandardMaterial color={cherry ? (i % 2 ? '#f9b7d2' : '#f486b4') : treeColors[kind]} roughness={.94}/>
          </mesh>
        ))}
        {willow && [-.45, -.15, .15, .45].map((x, i) => <mesh key={i} position={[x, -.25, .13]}><coneGeometry args={[.18, .7, 6]}/><meshStandardMaterial color="#6d995f" roughness={1}/></mesh>)}
        {kind === 'apple' && [[-.3, .25, .32], [.3, .18, .3], [0, .48, .43]].map(([x, y, z], i) => <mesh key={i} position={[x, y, z]}><sphereGeometry args={[.075, 7, 5]}/><meshStandardMaterial color="#d54238"/></mesh>)}
      </group>
    </group>;
  }
  if (kind === 'snow_pine') return <group><mesh position={[0, .35, 0]}><cylinderGeometry args={[.1, .14, .7, 6]}/><meshStandardMaterial color="#75523b"/></mesh>{[0, 1, 2].map(i => <group key={i} position={[0, .65 + i * .37, 0]}><mesh castShadow><coneGeometry args={[.58 - i * .11, .9, 7]}/><meshStandardMaterial color="#426a50"/></mesh><mesh position={[0, .26, 0]}><coneGeometry args={[(.58 - i * .11) * .52, .4, 7]}/><meshStandardMaterial color="#f0f7f4"/></mesh></group>)}</group>;
  if (kind === 'fish_pond') return <group><mesh position={[0, .07, 0]} scale={[.94, .13, .72]} receiveShadow><sphereGeometry args={[1, 18, 10]}/><meshStandardMaterial color="#807e70" roughness={1}/></mesh><mesh position={[0, .18, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[.8, .58, 1]}><circleGeometry args={[1, 24]}/><meshStandardMaterial color="#419aa6" roughness={.26} metalness={.12}/></mesh>{[[-.3, .12], [.24, -.16], [.05, .24]].map(([lx, lz], i) => <mesh key={i} position={[lx, .195, lz]} rotation={[-Math.PI / 2, 0, i]}><circleGeometry args={[.11, 8]}/><meshStandardMaterial color="#4f944b" roughness={.8}/></mesh>)}{[-.25, .15].map((x, i) => <mesh key={i} position={[x, .205, i ? .1 : -.15]} rotation={[-Math.PI / 2, 0, i]}><circleGeometry args={[.065, 6]}/><meshBasicMaterial color={i ? '#f5d8a2' : '#e87d56'}/></mesh>)}</group>;
  if (kind === 'garden_rock') return <mesh position={[0, .23, 0]} scale={[.46, .3, .38]} castShadow><dodecahedronGeometry args={[1, 0]}/><meshStandardMaterial color="#8c9690" roughness={1}/></mesh>;
  const flowerColor = flowers[kind];
  return <group>
    <mesh position={[0, .15, 0]} scale={[.46, .18, .44]} receiveShadow><sphereGeometry args={[1, 10, 6]}/><meshStandardMaterial color="#4a8444" roughness={1}/></mesh>
    {flowerColor && [[-.26, -.2], [0, -.24], [.26, -.18], [-.22, .05], [.02, .02], [.24, .06], [-.22, .24], [.04, .25], [.25, .22]].map(([x, z], i) => (
      <mesh key={i} position={[x, .3 + (i % 2) * .06, z]} scale={kind === 'lavender' ? [.08, .22, .08] : [.1, .09, .1]} castShadow>
        <sphereGeometry args={[1, 7, 5]}/>
        <meshStandardMaterial color={kind === 'flower_bed' && i % 2 ? '#f59ab5' : kind === 'lavender' && i % 2 ? '#a78bfa' : flowerColor} roughness={.9}/>
      </mesh>
    ))}
  </group>;
}
