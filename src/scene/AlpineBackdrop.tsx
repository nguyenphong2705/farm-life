import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { sampleValleyHeight, type ValleyDimensions } from './CinematicValley';

function mountainLayer(seed: number) {
  const count = 25, positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const lower = new THREE.Color(seed === 0 ? '#526d79' : seed === 1 ? '#7795a7' : '#a3bfce');
  const snow = new THREE.Color(seed === 0 ? '#eef6f5' : '#e3f2f8');
  for (let i = 0; i <= count; i++) {
    const x = -180 + i * 360 / count;
    const height = 28 + Math.abs(Math.sin(i * 1.47 + seed * 2.1)) * 48 + Math.abs(Math.sin(i * .48 + seed)) * 29;
    positions.push(x, -80, 0, x, height * .68, 0, x, height, 0);
    for (const color of [lower, lower, snow]) colors.push(color.r, color.g, color.b);
    if (i) for (let j = 0; j < 2; j++) { const a = (i - 1) * 3 + j, b = i * 3 + j; indices.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

export function AlpineBackdrop() {
  const layers = useMemo(() => [0, 1, 2].map(mountainLayer), []);
  useEffect(() => () => layers.forEach(geometry => geometry.dispose()), [layers]);
  return <group>
    {layers.map((geometry, i) => <mesh key={i} geometry={geometry} position={[0, 0, -115 - i * 38]} raycast={() => null}>
      <meshBasicMaterial vertexColors side={THREE.DoubleSide} fog={false}/>
    </mesh>)}
    {[[-45,84,-110],[-15,98,-145],[36,88,-130],[75,104,-175]].map(([x,y,z], i) => <group key={i} position={[x,y,z]}>
      {[[-9,0,0],[0,2,0],[10,0,0]].map(([dx,dy,dz], j) => <mesh key={j} position={[dx,dy,dz]} scale={[12,4,4]} raycast={() => null}><sphereGeometry args={[1,12,8]}/><meshBasicMaterial color="#ffffff" transparent opacity={.78} depthWrite={false} fog={false}/></mesh>)}
    </group>)}
  </group>;
}

export function StaubbachFall({ dims, side = 1, z = -12, width = 1.3 }: { dims: ValleyDimensions; side?: 1 | -1; z?: number; width?: number }) {
  const mist = useRef<THREE.Group>(null);
  const waterMaterial = useRef<THREE.MeshBasicMaterial>(null);
  const waterfall = useMemo(() => {
    const positions: number[] = [], indices: number[] = [];
    const steps = 48, top = Math.max(3, Math.min(48, sampleValleyHeight(side * 49, z, dims) - 1));
    let baseX = side * dims.flatHalfWidth;
    const ledges: {x:number;y:number}[] = [];
    for (let i = 0; i <= steps; i++) {
      const y = 2 + (top - 2) * i / steps;
      let low = dims.flatHalfWidth, high = 49;
      for (let j = 0; j < 18; j++) { const mid = (low + high) / 2; if (sampleValleyHeight(side * mid, z, dims) < y) low = mid; else high = mid; }
      const x = side * (low - .25); if (i === 0) baseX = x;
      if (i > 0 && i < steps && i % 12 === 0) ledges.push({x,y});
      const taper = width * (.42 + .08 * Math.sin(i * .45));
      positions.push(x, y, z - taper, x, y, z + taper);
      if (i) { const a = (i - 1) * 2, b = i * 2; indices.push(a, b, a + 1, b, b + 1, a + 1); }
    }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setIndex(indices); geometry.computeVertexNormals();
    return { geometry, baseX, ledges };
  }, [dims, side, z, width]);
  useEffect(() => () => waterfall.geometry.dispose(), [waterfall]);
  useFrame(({clock}) => { if (mist.current) mist.current.position.z = z + Math.sin(clock.elapsedTime * .6) * .3; if(waterMaterial.current) waterMaterial.current.opacity=.66+Math.sin(clock.elapsedTime*1.5+z)*.06; });
  return <group>
    <mesh geometry={waterfall.geometry} raycast={() => null}>
      <meshBasicMaterial ref={waterMaterial} color="#eefbff" transparent opacity={.7} depthWrite={false} side={THREE.DoubleSide}/>
    </mesh>
    {waterfall.ledges.map((ledge,i)=><mesh key={i} position={[ledge.x-side*.08,ledge.y,z]} scale={[.45,.13,width*.65]} raycast={() => null}><sphereGeometry args={[1,8,5]}/><meshBasicMaterial color="#e8fcff" transparent opacity={.32} depthWrite={false}/></mesh>)}
    <group ref={mist} position={[waterfall.baseX,2,z]}>{[0,1,2].map(i => <mesh key={i} position={[-side*i*.3,i*.18,i*.25]} scale={[.7,.3,.6]} raycast={() => null}><sphereGeometry args={[1,8,6]}/><meshBasicMaterial color="#efffff" transparent opacity={.13} depthWrite={false}/></mesh>)}</group>
  </group>;
}
