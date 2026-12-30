import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { sampleValleyHeight, type ValleyDimensions } from './CinematicValley';

function mountainLayer(seed: number) {
  const count = 48, positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const lower = new THREE.Color(seed === 0 ? '#405d6e' : seed === 1 ? '#5c7e93' : '#85a6ba');
  const mid = new THREE.Color(seed === 0 ? '#5b7885' : seed === 1 ? '#7999ab' : '#9fbccf');
  const snow = new THREE.Color(seed === 0 ? '#f4fafc' : seed === 1 ? '#ebf5fa' : '#e0eff7');
  for (let i = 0; i <= count; i++) {
    const x = -210 + i * 420 / count;
    const jagged = Math.abs(Math.sin(i * 1.31 + seed * 2.1)) * 46 + Math.abs(Math.sin(i * .47 + seed * 1.4)) * 32 + Math.abs(Math.cos(i * 2.7 + seed)) * 11;
    const height = 26 + jagged;
    positions.push(x, -80, 0, x, height * .64, 0, x, height, 0);
    for (const color of [lower, mid, snow]) colors.push(color.r, color.g, color.b);
    if (i) for (let j = 0; j < 2; j++) { const a = (i - 1) * 3 + j, b = i * 3 + j; indices.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

const CLOUD_PUFFS: [number, number, number, number, number, number][] = [
  [-11, -1, 0, 9.5, 3.2, 4.2], [-4, 1.5, .4, 11.5, 4.1, 4.5], [4, 2.2, -.3, 10.5, 3.8, 4.3], [11.5, -.5, .2, 8.5, 2.9, 3.8],
];

export function AlpineBackdrop() {
  const clouds = useRef<THREE.Group>(null);
  const layers = useMemo(() => [0, 1, 2].map(mountainLayer), []);
  useEffect(() => () => layers.forEach(geometry => geometry.dispose()), [layers]);
  useFrame(({ clock }) => {
    if (!clouds.current) return;
    clouds.current.children.forEach((child, i) => {
      child.position.x = [-52, -16, 36, 78][i] + Math.sin(clock.elapsedTime * .035 + i * 1.9) * 8;
    });
  });
  return <group>
    {layers.map((geometry, i) => <mesh key={i} geometry={geometry} position={[0, 0, -112 - i * 38]} raycast={() => null}>
      <meshBasicMaterial vertexColors side={THREE.DoubleSide} fog={false}/>
    </mesh>)}
    <group ref={clouds}>
      {[[-52,82,-108],[-16,96,-142],[36,88,-126],[78,102,-172]].map(([x,y,z], i) => <group key={i} position={[x,y,z]}>
        {CLOUD_PUFFS.map(([dx,dy,dz,sx,sy,sz], j) => <mesh key={j} position={[dx,dy,dz]} scale={[sx,sy,sz]} raycast={() => null}><sphereGeometry args={[1,12,8]}/><meshBasicMaterial color="#ffffff" transparent opacity={.74} depthWrite={false} fog={false}/></mesh>)}
      </group>)}
    </group>
  </group>;
}

export function StaubbachFall({ dims, side = 1, z = -12, width = 1.3 }: { dims: ValleyDimensions; side?: 1 | -1; z?: number; width?: number }) {
  const mist = useRef<THREE.Group>(null);
  const splash = useRef<THREE.Mesh>(null);
  const waterfall = useMemo(() => {
    const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
    const steps = 48, top = Math.max(3, Math.min(48, sampleValleyHeight(side * 49, z, dims) - 1));
    let baseX = side * dims.flatHalfWidth;
    const ledges: {x:number;y:number}[] = [];
    for (let i = 0; i <= steps; i++) {
      const v = i / steps;
      const y = 1.4 + (top - 1.4) * v;
      let low = dims.flatHalfWidth, high = 49;
      for (let j = 0; j < 18; j++) { const mid = (low + high) / 2; if (sampleValleyHeight(side * mid, z, dims) < y) low = mid; else high = mid; }
      const x = side * (low - .25); if (i === 0) baseX = x;
      if (i > 0 && i < steps && i % 10 === 0) ledges.push({x,y});
      const taper = width * (.46 + .1 * Math.sin(i * .45));
      positions.push(x, y, z - taper, x, y, z + taper);
      uvs.push(0, v, 1, v);
      if (i) { const a = (i - 1) * 2, b = i * 2; indices.push(a, b, a + 1, b, b + 1, a + 1); }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        void main() {
          float edge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
          float streak1 = noise(vec2(vUv.x * 9.0, vUv.y * 12.0 + uTime * 2.8));
          float streak2 = noise(vec2(vUv.x * 16.0 + 3.1, vUv.y * 18.0 + uTime * 4.2));
          float foam = smoothstep(0.32, 0.85, streak1 * 0.65 + streak2 * 0.45);
          float baseFoam = 1.0 - smoothstep(0.0, 0.2, vUv.y);
          vec3 col = mix(vec3(0.68, 0.90, 0.96), vec3(0.97, 0.99, 1.0), clamp(foam + baseFoam * 0.6, 0.0, 1.0));
          float alpha = clamp((0.55 + foam * 0.4 + baseFoam * 0.2) * edge, 0.0, 0.92);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    return { geometry, material, baseX, ledges };
  }, [dims, side, z, width]);
  useEffect(() => () => { waterfall.geometry.dispose(); waterfall.material.dispose(); }, [waterfall]);
  useFrame(({clock}) => {
    waterfall.material.uniforms.uTime.value = clock.elapsedTime;
    if (mist.current) mist.current.position.z = z + Math.sin(clock.elapsedTime * .6) * .35;
    if (splash.current) { const s = 1 + Math.sin(clock.elapsedTime * 3.1 + z) * .1; splash.current.scale.set(width * 1.15 * s, .22, width * 1.15 * s); }
  });
  return <group>
    <mesh geometry={waterfall.geometry} material={waterfall.material} raycast={() => null}/>
    {waterfall.ledges.map((ledge,i)=><mesh key={i} position={[ledge.x-side*.1,ledge.y,z]} scale={[.55,.16,width*.72]} raycast={() => null}><sphereGeometry args={[1,8,5]}/><meshBasicMaterial color="#eefcff" transparent opacity={.42} depthWrite={false}/></mesh>)}
    <mesh ref={splash} position={[waterfall.baseX - side * .3, 1.35, z]} raycast={() => null}><sphereGeometry args={[1,12,8]}/><meshBasicMaterial color="#f2fcff" transparent opacity={.42} depthWrite={false}/></mesh>
    <group ref={mist} position={[waterfall.baseX - side * .3, 1.85, z]}>
      {[0,1,2,3].map(i => <mesh key={i} position={[-side*i*.38, i*.24, (i%2 ? 1 : -1) * i*.3]} scale={[width*.7, .36, width*.65]} raycast={() => null}><sphereGeometry args={[1,9,6]}/><meshBasicMaterial color="#f2ffff" transparent opacity={.18} depthWrite={false}/></mesh>)}
    </group>
  </group>;
}
