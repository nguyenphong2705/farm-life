import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { RIVER_TUNNEL, TRAIN_TUNNEL } from './trainPath';

function opening(path: THREE.Path, radius: number, spring: number) {
  path.moveTo(-radius, -.08); path.lineTo(radius, -.08);
  path.lineTo(radius, spring); path.absarc(0, spring, radius, 0, Math.PI, false);
  path.lineTo(-radius, -.08);
}

function portalGeometry(radius: number, spring: number) {
  const w = radius + 1.05, h = spring + radius + .65;
  const wall = new THREE.Shape();
  wall.moveTo(-w, 0); wall.lineTo(w, 0); wall.lineTo(w, h); wall.lineTo(-w, h); wall.closePath();
  const hole = new THREE.Path(); opening(hole, radius, spring); wall.holes.push(hole);
  const facade = new THREE.ExtrudeGeometry(wall, { depth: 1.35, bevelEnabled: false, curveSegments: 24 });
  // The lining starts behind the wall's extrusion: no coplanar surfaces.
  const shell = new THREE.Shape(), r = radius + .09;
  shell.moveTo(-r, 0); shell.lineTo(-r, spring); shell.absarc(0, spring, r, Math.PI, 0, true);
  shell.lineTo(r, 0); shell.closePath();
  const inner = new THREE.Path(); opening(inner, radius - .04, spring); shell.holes.push(inner);
  const lining = new THREE.ExtrudeGeometry(shell, { depth: 16.1, bevelEnabled: false, curveSegments: 24 });
  return { facade, lining, wallHeight: h, wallWidth: w * 2 };
}

function stoneTextures() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#424b47'; ctx.fillRect(0, 0, 512, 512);
  // Deterministic staggered masonry, with dark joints and moss at the base.
  for (let row = 0; row < 8; row++) for (let col = -1; col < 6; col++) {
    const x = col * 105 + (row % 2) * 52, y = row * 64;
    const n = (row * 41 + col * 29 + 107) % 23;
    ctx.fillStyle = `rgb(${102+n},${108+n},${104+n})`; ctx.fillRect(x + 2, y + 2, 101, 60);
    ctx.fillStyle = 'rgba(30,39,32,.12)';
    for (let i = 0; i < 10; i++) ctx.fillRect(x + ((i * 31 + row * 13) % 100), y + ((i * 19 + col * 7 + 64) % 58), 3, 2);
  }
  const moss = ctx.createLinearGradient(0, 400, 0, 512);
  moss.addColorStop(0, 'rgba(50,75,48,0)'); moss.addColorStop(1, 'rgba(38,67,43,.48)');
  ctx.fillStyle = moss; ctx.fillRect(0, 400, 512, 112);
  const color = new THREE.CanvasTexture(canvas); color.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(canvas);
  const roughCanvas = document.createElement('canvas'); roughCanvas.width = roughCanvas.height = 512;
  const roughCtx = roughCanvas.getContext('2d')!;
  roughCtx.drawImage(canvas, 0, 0); roughCtx.fillStyle = 'rgba(255,255,255,.82)'; roughCtx.fillRect(0, 0, 512, 512);
  const roughness = new THREE.CanvasTexture(roughCanvas);
  return { color, bump, roughness };
}

function RailPortalFacade() {
  const gltf=useGLTF('/models/rail-tunnel-archway.glb');
  const object=useMemo(()=>{const model=cloneSkeleton(gltf.scene);model.traverse(node=>{if((node as THREE.Mesh).isMesh){node.castShadow=true;node.receiveShadow=true;}});return model;},[gltf.scene]);
  // The arch spans local X. Its feet are below the asset origin, so raise
  // them to track level while matching the existing tunnel opening.
  return <group position={[0,1.029,0]} scale={[.15,.14,.15]}><primitive object={object} dispose={null}/></group>;
}

export function TunnelPortal({ x, z, river = false }: { x: number; z: number; river?: boolean }) {
  const { scene } = useThree();
  const lamp = useRef<THREE.MeshStandardMaterial>(null);
  const { halfWidth, spring } = river ? RIVER_TUNNEL : TRAIN_TUNNEL;
  const geometry = useMemo(() => portalGeometry(halfWidth, spring), [halfWidth, spring]);
  const textures = useMemo(stoneTextures, []);
  useEffect(() => () => { geometry.facade.dispose(); geometry.lining.dispose(); textures.color.dispose(); textures.bump.dispose(); textures.roughness.dispose(); }, [geometry, textures]);
  useFrame(() => { if (lamp.current) { const light = scene.userData.farmAtmosphere as { isNight?: boolean; mood?: string } | undefined; lamp.current.emissiveIntensity = light?.isNight ? 1.8 : light?.mood === 'sunset' ? .8 : .2; } });
  const top = spring + halfWidth;
  return <group position={[x, 0, z]}>
    {river ? <mesh geometry={geometry.facade} rotation={[0, Math.PI, 0]} castShadow receiveShadow>
      <meshStandardMaterial map={textures.color} bumpMap={textures.bump} bumpScale={.045} roughnessMap={textures.roughness} roughness={.96}/>
    </mesh> : <Suspense fallback={null}><RailPortalFacade/></Suspense>}
    <mesh geometry={geometry.lining} position={[0, 0, -1.4]} rotation={[0, Math.PI, 0]} receiveShadow>
      <meshStandardMaterial color="#202726" roughness={.9} side={THREE.DoubleSide}/>
    </mesh>
    <mesh position={[0, top / 2, -17.55]}><planeGeometry args={[halfWidth * 2, top + .2]}/><meshBasicMaterial color="#05070a"/></mesh>
    {river&&<mesh position={[0, geometry.wallHeight + .06, -.5]} castShadow receiveShadow><boxGeometry args={[geometry.wallWidth + .2, .15, 1.15]}/><meshStandardMaterial color="#777f78" roughness={.9}/></mesh>}
    {river&&[-1, 1].map(side=><mesh key={side} position={[side * (halfWidth + .83), geometry.wallHeight / 2, -.4]} rotation={[0, side * .13, 0]} castShadow receiveShadow><boxGeometry args={[.4, geometry.wallHeight, 1.45]}/><meshStandardMaterial map={textures.color} bumpMap={textures.bump} bumpScale={.035} roughnessMap={textures.roughness} roughness={.96}/></mesh>)}
    {river&&Array.from({ length: 11 }, (_, i) => {
      const a = Math.PI * (i + .5) / 11, radius = halfWidth + .13;
      return <mesh key={i} position={[Math.cos(a) * radius, spring + Math.sin(a) * radius, .08]} rotation={[0, 0, a - Math.PI / 2]} castShadow receiveShadow><boxGeometry args={[.16, .27, .16]}/><meshStandardMaterial color={i % 3 ? '#91948b' : '#a0a196'} roughness={.88}/></mesh>;
    })}
    {!river && <mesh position={[halfWidth + .48, top + .12, .14]}><sphereGeometry args={[.07, 10, 8]}/><meshStandardMaterial ref={lamp} color="#d9ac69" emissive="#ffb44c" emissiveIntensity={.2} roughness={.85}/></mesh>}
    {river && [-1, 1].map(side=><mesh key={side} position={[side * .82, .13, -.45]} castShadow receiveShadow><boxGeometry args={[.18, .26, 1.2]}/><meshStandardMaterial color="#303d3b" roughness={.3}/></mesh>)}
  </group>;
}
