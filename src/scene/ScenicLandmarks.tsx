import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { normalizeModelScale } from './normalizeModelScale';
import { CinematicWater } from './CinematicWater';
import { sampleValleyHeight, type ValleyDimensions } from './CinematicValley';
import { SOUTH_RAIL_Z } from '../mapBounds';

function RidgeWindTurbine({ x, z, dims, phase }: { x: number; z: number; dims: ValleyDimensions; phase: number }) {
  const rotor = useRef<THREE.Group>(null);
  const y = useMemo(() => sampleValleyHeight(x, z, dims) - .15, [x, z, dims]);
  useFrame((_, dt) => {
    if (rotor.current) rotor.current.rotation.z -= Math.min(dt, .1) * 1.45;
  });
  return <group position={[x, y, z]}>
    <mesh position={[0, 2.4, 0]} castShadow><cylinderGeometry args={[.1, .2, 4.8, 10]}/><meshStandardMaterial color="#eef2f3" roughness={.55}/></mesh>
    <mesh position={[0, 4.75, .08]} castShadow><boxGeometry args={[.3, .3, .55]}/><meshStandardMaterial color="#e2e8ec" roughness={.5}/></mesh>
    <group ref={rotor} position={[0, 4.75, .36]} rotation={[0, 0, phase]}>
      <mesh><sphereGeometry args={[.18, 10, 8]}/><meshStandardMaterial color="#dde5e9" roughness={.45}/></mesh>
      {[0, 1, 2].map(i => {
        const a = i * Math.PI * 2 / 3;
        return <mesh key={i} rotation={[0, 0, a]} position={[-Math.sin(a) * 1.15, Math.cos(a) * 1.15, 0]} castShadow>
          <boxGeometry args={[.15, 2.25, .05]}/>
          <meshStandardMaterial color="#f8fbfc" roughness={.45}/>
        </mesh>;
      })}
    </group>
  </group>;
}

function RidgeSolarPanels({ dims }: { dims: ValleyDimensions }) {
  const panels = useMemo(() => [-22, -18.5, -15].map(x => ({ x, z: -38.5, y: sampleValleyHeight(x, -38.5, dims) - .1 })), [dims]);
  return <group>
    {panels.map((p, i) => <group key={i} position={[p.x, p.y, p.z]}>
      <mesh position={[0, .38, 0]} castShadow><cylinderGeometry args={[.08, .12, .76, 6]}/><meshStandardMaterial color="#6e7c85" roughness={.7}/></mesh>
      <group position={[0, .82, 0]} rotation={[.48, 0, 0]}>
        <mesh castShadow><boxGeometry args={[2.5, .1, 1.45]}/><meshStandardMaterial color="#1d3d6e" metalness={.45} roughness={.28}/></mesh>
        {[-.8, 0, .8].map(gx => <mesh key={gx} position={[gx, .06, 0]}><boxGeometry args={[.05, .02, 1.42]}/><meshStandardMaterial color="#bdd6e8" roughness={.4}/></mesh>)}
      </group>
    </group>)}
  </group>;
}

function RidgeBeaconTower({ dims }: { dims: ValleyDimensions }) {
  const beacon = useRef<THREE.MeshStandardMaterial>(null);
  const pos = useMemo(() => ({ x: 21, z: -39, y: sampleValleyHeight(21, -39, dims) - .15 }), [dims]);
  useFrame(({ clock }) => {
    if (beacon.current) beacon.current.emissiveIntensity = 1.2 + Math.sin(clock.elapsedTime * 3.4) * 1.1;
  });
  return <group position={[pos.x, pos.y, pos.z]}>
    <mesh position={[0, .35, 0]} castShadow><cylinderGeometry args={[.65, .85, .7, 8]}/><meshStandardMaterial color="#8d9692" roughness={.9}/></mesh>
    {[0, 1, 2, 3, 4].map(i => <mesh key={i} position={[0, 1.1 + i * .92, 0]} castShadow>
      <cylinderGeometry args={[.44 - i * .06, .5 - i * .06, .92, 8]}/>
      <meshStandardMaterial color={i % 2 === 0 ? '#cf423c' : '#f4f4ee'} roughness={.68}/>
    </mesh>)}
    <mesh position={[0, 5.45, 0]} castShadow><cylinderGeometry args={[.52, .52, .18, 10]}/><meshStandardMaterial color="#3c494e" roughness={.6}/></mesh>
    <mesh position={[0, 5.95, 0]}><cylinderGeometry args={[.05, .08, .9, 6]}/><meshStandardMaterial color="#d2d8dc" metalness={.4}/></mesh>
    <mesh position={[0, 6.45, 0]}><sphereGeometry args={[.16, 10, 8]}/><meshStandardMaterial ref={beacon} color="#ff5544" emissive="#ff3b2e" emissiveIntensity={1.5} toneMapped={false}/></mesh>
  </group>;
}

function HotAirBalloon({ baseX, baseY, baseZ, speed, colorA, colorB }: { baseX: number; baseY: number; baseZ: number; speed: number; colorA: string; colorB: string }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime * speed;
    ref.current.position.set(baseX + Math.sin(t) * 6.5, baseY + Math.sin(t * 1.9) * 1.6, baseZ + Math.cos(t * .7) * 3.5);
    ref.current.rotation.y = t * .4;
  });
  return <group ref={ref} position={[baseX, baseY, baseZ]} raycast={() => null}>
    <mesh position={[0, 2.2, 0]} scale={[1.85, 2.35, 1.85]}><sphereGeometry args={[1, 16, 12]}/><meshStandardMaterial color={colorA} roughness={.7}/></mesh>
    <mesh position={[0, 2.1, 0]} scale={[1.9, 1.05, 1.9]}><sphereGeometry args={[1, 16, 8]}/><meshStandardMaterial color={colorB} roughness={.68}/></mesh>
    <mesh position={[0, .4, 0]}><cylinderGeometry args={[.9, .45, 1.2, 10]}/><meshStandardMaterial color="#f5e7c4" roughness={.7}/></mesh>
    {[-.35, .35].map(x => <mesh key={x} position={[x, -.6, 0]}><cylinderGeometry args={[.03, .03, 1.3, 4]}/><meshStandardMaterial color="#594432"/></mesh>)}
    <mesh position={[0, -1.25, 0]}><boxGeometry args={[.95, .75, .95]}/><meshStandardMaterial color="#875c39" roughness={.92}/></mesh>
    <mesh position={[0, -.45, 0]}><sphereGeometry args={[.18, 8, 6]}/><meshBasicMaterial color="#ffbc5e" toneMapped={false}/></mesh>
  </group>;
}

function CableTramModel() {
  const gltf=useGLTF('/models/alpine-cable-tram.glb');
  const model=useMemo(()=>{const object=cloneSkeleton(gltf.scene);return {object,...normalizeModelScale(object,{w:1.8,h:1.8,targetHeight:1.3},1)};},[gltf.scene]);
  return <group position={[0,-1.6,0]}><group position={model.offset} scale={model.scale}><primitive object={model.object} dispose={null}/></group></group>;
}
function CableCarLift({ dims }: { dims: ValleyDimensions }) {
  const cabinA = useRef<THREE.Group>(null);
  const cabinB = useRef<THREE.Group>(null);
  const { start, end, dir, len, pylonPos } = useMemo(() => {
    const s = new THREE.Vector3(33.5, Math.max(4, sampleValleyHeight(33.5, -20, dims) + 4.5), -20);
    const e = new THREE.Vector3(53.5, Math.max(28, sampleValleyHeight(53.5, -36, dims) + 3.5), -36);
    const d = new THREE.Vector3().subVectors(e, s);
    const l = d.length();
    const mid = new THREE.Vector3().lerpVectors(s, e, .46);
    return { start: s, end: e, dir: d.clone().normalize(), len: l, pylonPos: mid };
  }, [dims]);
  const cableQuat = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir), [dir]);
  const cableMid = useMemo(() => new THREE.Vector3().lerpVectors(start, end, .5), [start, end]);
  const pylonGround = useMemo(() => sampleValleyHeight(pylonPos.x, pylonPos.z, dims), [pylonPos, dims]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime * .065;
    const uA = .5 + .38 * Math.sin(t);
    const uB = .5 - .38 * Math.sin(t);
    if (cabinA.current) cabinA.current.position.lerpVectors(start, end, uA);
    if (cabinB.current) cabinB.current.position.lerpVectors(start, end, uB);
  });

  const renderCabin = (ref: React.RefObject<THREE.Group | null>) => (
    <group ref={ref} raycast={() => null}>
      <mesh position={[0, -.18, 0]}><cylinderGeometry args={[.04, .04, .36, 5]}/><meshStandardMaterial color="#3c464a" metalness={.6}/></mesh>
      <Suspense fallback={null}><CableTramModel/></Suspense>
    </group>
  );

  return <group>
    {[-.35, .35].map((offset, i) => <mesh key={i} position={[cableMid.x, cableMid.y, cableMid.z + offset]} quaternion={cableQuat} raycast={() => null}>
      <cylinderGeometry args={[.035, .035, len, 6]}/><meshStandardMaterial color="#394449" metalness={.65} roughness={.4}/>
    </mesh>)}
    <mesh position={[start.x, start.y / 2, start.z]} castShadow><boxGeometry args={[1.2, start.y, 1.2]}/><meshStandardMaterial color="#6b7470" roughness={.9}/></mesh>
    <mesh position={[pylonPos.x, (pylonPos.y + pylonGround) / 2, pylonPos.z]} castShadow>
      <cylinderGeometry args={[.22, .42, Math.max(2, pylonPos.y - pylonGround), 6]}/><meshStandardMaterial color="#627175" metalness={.4} roughness={.6}/>
    </mesh>
    <mesh position={[pylonPos.x, pylonPos.y + .15, pylonPos.z]}><boxGeometry args={[.4, .22, 1.1]}/><meshStandardMaterial color="#49575b" metalness={.5}/></mesh>
    {renderCabin(cabinA)}
    {renderCabin(cabinB)}
  </group>;
}

function FlyingBird({url,phase,height,radius}:{url:string;phase:number;height:number;radius:number}) {
  const flight=useRef<THREE.Group>(null);
  const gltf=useGLTF(url);
  const model=useMemo(()=>{const object=cloneSkeleton(gltf.scene);const transform=normalizeModelScale(object,{w:2.8,h:2.8,targetHeight:1.5},1);return {object,...transform};},[gltf.scene]);
  const mixer=useMemo(()=>new THREE.AnimationMixer(model.object),[model]);
  useEffect(()=>{const clip=gltf.animations.find(item=>/fly/i.test(item.name))??gltf.animations[0];if(clip)mixer.clipAction(clip).play();return()=>{mixer.stopAllAction();mixer.uncacheRoot(model.object);};},[gltf.animations,mixer,model]);
  useFrame(({clock},dt)=>{mixer.update(Math.min(dt,.1));const t=clock.elapsedTime*.18+phase;if(flight.current){flight.current.position.set(2+Math.cos(t)*radius,height+Math.sin(t*1.7)*1.1,-26+Math.sin(t)*radius*.65);flight.current.rotation.y=-t;flight.current.rotation.z=.12;}});
  return <group ref={flight} raycast={()=>null}><group position={model.offset} scale={model.scale}><primitive object={model.object} dispose={null}/></group></group>;
}
function WesternStreamAndDeer() {
  const {scene}=useThree();
  const sun=useMemo(()=>new THREE.Vector3(-.6,.4,-.6).normalize(),[]);
  const water = useMemo(() => {
    const water=new CinematicWater({width:1,length:1,centerX:0,centerZ:0,waterY:0,stream:true});
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-33.5, .14, -14), new THREE.Vector3(-31.8, .12, -2),
      new THREE.Vector3(-32.8, .12, 10), new THREE.Vector3(-31.5, .11, 22), new THREE.Vector3(-32.5, .1, 32),
    ]);
    const pts = curve.getPoints(48);
    const positions: number[] = [], uvs:number[]=[], indices: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], t = curve.getTangentAt(i / (pts.length - 1));
      const len = Math.hypot(t.x, t.z) || 1, nx = -t.z / len, nz = t.x / len;
      const taper=THREE.MathUtils.smoothstep(i,0,4)*(1-THREE.MathUtils.smoothstep(i,44,48));
      const w = (1.05 + Math.sin(i * .4) * .15)*taper;
      positions.push(p.x + nx * w, .09, p.z + nz * w, p.x - nx * w, .09, p.z - nz * w);
      uvs.push(0,i/48,1,i/48);
      if (i) { const a = (i - 1) * 2, b = i * 2; indices.push(a, a + 1, b, b, a + 1, b + 1); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    geo.setIndex(indices); geo.computeVertexNormals();
    water.mesh.geometry.dispose();water.mesh.geometry=geo;
    return water;
  }, []);
  useEffect(() => () => water.dispose(), [water]);
  useFrame(({clock},dt)=>{const mood=scene.userData.farmAtmosphere as {sunDirection?:THREE.Vector3;isNight?:boolean}|undefined;water.update(Math.min(dt,.1),mood?.sunDirection??sun,!!mood?.isNight,clock.elapsedTime);});
  return <group>
    <primitive object={water.group} dispose={null}/>
    <Suspense fallback={null}><StreamStag x={-30.2} z={14.5} yaw={.8}/><StreamStag x={-30.8} z={16.4} yaw={1.35}/></Suspense>
  </group>;
}

function StreamStag({x,z,yaw}:{x:number;z:number;yaw:number}) {
  const gltf=useGLTF('/models/animal-stag.glb');
  const model=useMemo(()=>{const object=cloneSkeleton(gltf.scene);return {object,...normalizeModelScale(object,{w:1.1,h:1.1,targetHeight:1.3},1)};},[gltf.scene]);
  const mixer=useMemo(()=>new THREE.AnimationMixer(model.object),[model]);
  useEffect(()=>{const clip=gltf.animations.find(item=>/^idle$/i.test(item.name));if(clip)mixer.clipAction(clip).play();return()=>{mixer.stopAllAction();mixer.uncacheRoot(model.object);};},[gltf.animations,mixer,model]);
  useFrame((_,dt)=>mixer.update(Math.min(dt,.1)));
  return <group position={[x,0,z]} rotation={[0,yaw,0]} raycast={()=>null}><group position={model.offset} scale={model.scale}><primitive object={model.object} dispose={null}/></group></group>;
}

function ScenicCherryTree({ x, z, scale = 1 }: { x: number; z: number; scale?: number }) {
  return <group position={[x, 0, z]} scale={scale} raycast={() => null}>
    <mesh position={[0, .85, 0]} castShadow><cylinderGeometry args={[.14, .22, 1.7, 7]}/><meshStandardMaterial color="#6e4b38" roughness={1}/></mesh>
    {[[0, 1.95, 0, .95, '#f69ec1'], [-.6, 1.68, .12, .68, '#f384b1'], [.62, 1.72, -.1, .7, '#f9b7d2'], [0, 1.78, .55, .62, '#f493ba'], [.2, 2.25, .15, .62, '#fbcce0']].map(([cx, cy, cz, r, col], i) => (
      <mesh key={i} position={[cx as number, cy as number, cz as number]} scale={[1, .78, 1]} castShadow>
        <dodecahedronGeometry args={[r as number, 1]}/><meshStandardMaterial color={col as string} roughness={.92}/>
      </mesh>
    ))}
  </group>;
}

function SouthStationAndPlaza() {
  const { scene } = useThree();
  const fountainJet = useRef<THREE.Mesh>(null);
  const windowMat = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    if (fountainJet.current) {
      const pulse = 1 + Math.sin(clock.elapsedTime * 5.2) * .16;
      fountainJet.current.scale.set(1, pulse, 1);
    }
    if (windowMat.current) {
      const mood = scene.userData.farmAtmosphere as { isNight?: boolean; nightLevel?: number } | undefined;
      const strength = THREE.MathUtils.clamp(mood?.nightLevel ?? (mood?.isNight ? 1 : 0), 0, 1);
      windowMat.current.emissiveIntensity = .25 + strength * 2.1;
    }
  });
  const stationZ = SOUTH_RAIL_Z + 2.85;
  const plazaZ = stationZ + 3.4;
  return <group>
    {/* Semicircular cobblestone station plaza */}
    <mesh position={[-1.5, .025, plazaZ - 1.3]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={() => null}>
      <circleGeometry args={[6.2, 32]}/><meshStandardMaterial color="#b7b2a2" roughness={.92}/>
    </mesh>
    <mesh position={[-1.5, .032, plazaZ - 1.3]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={() => null}>
      <ringGeometry args={[5.9, 6.25, 32]}/><meshStandardMaterial color="#878374" roughness={.95}/>
    </mesh>

    {/* Alpine Chalet Train Station */}
    <group position={[-1.5, 0, stationZ]} raycast={() => null}>
      <mesh position={[0, .2, 0]} castShadow receiveShadow><boxGeometry args={[6.8, .4, 2.8]}/><meshStandardMaterial color="#9e998b" roughness={.92}/></mesh>
      <mesh position={[0, 1.35, 0]} castShadow receiveShadow><boxGeometry args={[5.6, 1.9, 2.2]}/><meshStandardMaterial color="#efe8d5" roughness={.86}/></mesh>
      {/* Timber trim & gable roof */}
      <mesh position={[0, 2.8, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1.35, .65, 1.35]} castShadow><coneGeometry args={[3.2, 2.1, 4]}/><meshStandardMaterial color="#4a5861" roughness={.75}/></mesh>
      <mesh position={[0, 2.45, 1.15]} castShadow><boxGeometry args={[1.6, 1.2, .35]}/><meshStandardMaterial color="#f2ebd9" roughness={.85}/></mesh>
      <mesh position={[0, 3.25, 1.15]} rotation={[0, 0, Math.PI / 4]} castShadow><boxGeometry args={[1.25, 1.25, .42]}/><meshStandardMaterial color="#4a5861" roughness={.75}/></mesh>
      {/* Station clock & windows */}
      <mesh position={[0, 2.75, 1.36]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[.3, .3, .06, 16]}/><meshStandardMaterial color="#fff9e6" roughness={.5}/></mesh>
      {[-1.7, -.9, .9, 1.7].map(wx => <mesh key={wx} position={[wx, 1.45, 1.12]}><boxGeometry args={[.52, .66, .06]}/>
        <meshStandardMaterial ref={wx === -1.7 ? windowMat : undefined} color="#fff0c2" emissive="#ffc663" emissiveIntensity={.25} roughness={.3}/>
      </mesh>)}
      <mesh position={[0, 1.05, 1.12]}><boxGeometry args={[.9, 1.25, .08]}/><meshStandardMaterial color="#69462d" roughness={.85}/></mesh>
      {[-2.35, 2.35].map(bx => <group key={bx} position={[bx, 1.45, 1.14]}>
        <mesh><boxGeometry args={[.26, .65, .05]}/><meshStandardMaterial color="#c9392f" roughness={.7}/></mesh>
      </group>)}
    </group>

    {/* Central Tiered Plaza Fountain */}
    <group position={[-1.5, 0, plazaZ + .6]} raycast={() => null}>
      <mesh position={[0, .2, 0]} castShadow receiveShadow><cylinderGeometry args={[1.65, 1.85, .4, 24]}/><meshStandardMaterial color="#9fa39d" roughness={.88}/></mesh>
      <mesh position={[0, .41, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1.45, 24]}/><meshStandardMaterial color="#4cb5c9" roughness={.22} metalness={.1}/></mesh>
      <mesh position={[0, .68, 0]} castShadow><cylinderGeometry args={[.28, .38, .65, 12]}/><meshStandardMaterial color="#aeb2ac" roughness={.85}/></mesh>
      <mesh position={[0, 1.02, 0]} castShadow><cylinderGeometry args={[.78, .55, .2, 16]}/><meshStandardMaterial color="#a6aaa4" roughness={.85}/></mesh>
      <mesh ref={fountainJet} position={[0, 1.55, 0]}><coneGeometry args={[.35, 1.05, 12]}/><meshBasicMaterial color="#dff9ff" transparent opacity={.72} depthWrite={false}/></mesh>
    </group>

    {/* Plaza Benches */}
    {[-4.2, 1.2].map(bx => <group key={bx} position={[bx, 0, plazaZ + 1.2]} raycast={() => null}>
      <mesh position={[0, .26, 0]} castShadow><boxGeometry args={[1.15, .08, .42]}/><meshStandardMaterial color="#7d5434" roughness={.9}/></mesh>
      <mesh position={[0, .48, -.17]} castShadow><boxGeometry args={[1.15, .34, .07]}/><meshStandardMaterial color="#7d5434" roughness={.9}/></mesh>
    </group>)}

    {/* Scenic Cherry Blossoms framing southern plaza & corners */}
    {[[-11.5, 56.8, 1.25], [-7.5, 58.2, 1.05], [4.5, 58.2, 1.05], [8.5, 56.8, 1.25], [16.5, 57.4, 1.2], [-16.5, 57.2, 1.15]].map(([x, z, s], i) => (
      <ScenicCherryTree key={i} x={x} z={z} scale={s}/>
    ))}

    {/* Southeast Scenic Lily Pond */}
    <group position={[21.5, 0, 57.5]} raycast={() => null}>
      <mesh position={[0, .06, 0]} scale={[2.9, .14, 2.1]} receiveShadow><sphereGeometry args={[1, 20, 10]}/><meshStandardMaterial color="#7c7d70" roughness={.95}/></mesh>
      <mesh position={[0, .15, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[2.55, 1.75, 1]}><circleGeometry args={[1, 24]}/><meshStandardMaterial color="#43a5b3" roughness={.22} metalness={.1}/></mesh>
      {[[-.8, .3], [.7, -.4], [0, .5], [1.1, .2]].map(([lx, lz], i) => <mesh key={i} position={[lx, .17, lz]} rotation={[-Math.PI / 2, 0, i]}><circleGeometry args={[.22, 10]}/><meshStandardMaterial color="#4f944b" roughness={.8}/></mesh>)}
      <ScenicCherryTree x={3.4} z={-.8} scale={1.15}/>
    </group>

    {/* Southwest Lavender Meadow Patch */}
    <group position={[-22, 0, 57.5]} raycast={() => null}>
      {[-1.8, -.9, 0, .9, 1.8].map((rx, row) => <group key={row} position={[rx, 0, 0]}>
        {[-1.1, -.35, .4, 1.15].map((rz, col) => <mesh key={col} position={[0, .24, rz]} scale={[.36, .34, .36]} castShadow>
          <dodecahedronGeometry args={[1, 0]}/><meshStandardMaterial color={(row + col) % 2 ? '#8e67c9' : '#a17be0'} roughness={.9}/>
        </mesh>)}
      </group>)}
    </group>
  </group>;
}

export function ScenicLandmarks({ dims }: { dims: ValleyDimensions }) {
  return <group>
    <RidgeSolarPanels dims={dims}/>
    {[-5, 0, 5].map((x, i) => <RidgeWindTurbine key={x} x={x} z={-40} dims={dims} phase={i * 1.9}/>)}
    <RidgeBeaconTower dims={dims}/>
    <HotAirBalloon baseX={-20} baseY={34} baseZ={-78} speed={.12} colorA="#e86e52" colorB="#f5c95b"/>
    <HotAirBalloon baseX={-4} baseY={39} baseZ={-92} speed={.09} colorA="#599ad4" colorB="#f48fb1"/>
    <CableCarLift dims={dims}/>
    <Suspense fallback={null}><FlyingBird url="/models/flying-eagle.glb" phase={0} height={26} radius={18}/><FlyingBird url="/models/flying-hawk.glb" phase={2.4} height={29} radius={15}/></Suspense>
    <WesternStreamAndDeer/>
    <SouthStationAndPlaza/>
  </group>;
}
