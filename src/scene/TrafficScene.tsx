import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { normalizeModelScale } from './normalizeModelScale';
import { southRoadBridgeHeight } from './southRoadBridgeHeight';
import type { GameState } from '../state';
import type { GraphicsPreset } from '../graphics/CinematicPostFX';
import { createFleet, CROSSING_X, ROAD_CROSS_Z, trafficEnabled, updateTraffic, type VehicleState } from '../systems/traffic';
import { touristDestinations } from '../systems/tourists';
import { trainPath } from './trainPath';
import { trainProgress } from '../village';

type Resources = ReturnType<typeof makeResources>;
function VehicleModel({kind}:{kind:VehicleState['kind']}) {
  const van=kind==='bus',url=kind==='truck'?'/models/vehicle-truck.glb':van?'/models/vehicle-van.glb':'/models/vehicle-car.glb';
  const gltf=useGLTF(url);
  const model=useMemo(()=>{const object=cloneSkeleton(gltf.scene);object.traverse(child=>{if((child as THREE.Mesh).isMesh){child.castShadow=true;child.receiveShadow=true;}});return {object,...normalizeModelScale(object,{w:van?1.65:kind==='truck'?1.45:1.12,h:van?1.65:kind==='truck'?1.45:1.12,targetHeight:van?.65:.58},1)};},[gltf.scene,kind,van]);
  return <group rotation={[0,van?Math.PI/2:0,0]}><group position={model.offset} scale={model.scale}><primitive object={model.object} dispose={null}/></group></group>;
}
function makeResources(){
  const box=new THREE.BoxGeometry(1,1,1),wheel=new THREE.CylinderGeometry(.12,.12,.11,12);
  const bodies=[0xe9e3d2,0x263f5a,0x7d3038,0xadb5b4].map(color=>new THREE.MeshStandardMaterial({color,roughness:.55,metalness:.12}));
  return {box,wheel,bodies,glass:new THREE.MeshStandardMaterial({color:0x263d46,roughness:.28,metalness:.08}),rubber:new THREE.MeshStandardMaterial({color:0x202323,roughness:.9}),front:new THREE.MeshStandardMaterial({color:0xf6e8c1,emissive:0xffcb72,emissiveIntensity:0,roughness:.6}),rear:new THREE.MeshStandardMaterial({color:0x96343a,emissive:0xd02020,emissiveIntensity:0,roughness:.65})};
}
function Vehicle({vehicle,resources,light}:{vehicle:VehicleState;resources:Resources;light:boolean}){
  const group=useRef<THREE.Group>(null),spot=useRef<THREE.SpotLight>(null);
  const {scene}=useThree();
  const target=useMemo(()=>{const node=new THREE.Object3D();node.position.set(0,.2,4);return node;},[]);
  const length=vehicle.kind==='bus'?1.75:vehicle.kind==='truck'?1.5:1.12;
  useFrame(({clock},dt)=>{
    if(!group.current)return;
    const cross=vehicle.road==='cross';
    const x=cross?vehicle.position:(vehicle.road==='west'?-6.5:4.5)+vehicle.direction*.28;
    const z=cross?ROAD_CROSS_Z+vehicle.direction*.27:vehicle.position;
    group.current.position.set(x,Math.max(.14,southRoadBridgeHeight(x,z))+Math.sin(clock.elapsedTime*8)*vehicle.speed*.008,z);
    const desired=cross?vehicle.direction*Math.PI/2:(vehicle.direction>0?0:Math.PI);
    const difference=Math.atan2(Math.sin(desired-group.current.rotation.y),Math.cos(desired-group.current.rotation.y));
    group.current.rotation.y+=difference*Math.min(1,dt*5);
    if(spot.current){const mood=scene.userData.farmAtmosphere as {isNight?:boolean;mood?:string}|undefined;spot.current.intensity=mood?.isNight||mood?.mood==='sunset'?2:0;}
  });
  const body=resources.bodies[[0xe9e3d2,0x263f5a,0x7d3038,0xadb5b4].indexOf(vehicle.color)]||resources.bodies[0];
  return <group ref={group} dispose={null}>
    <Suspense fallback={<mesh geometry={resources.box} material={body} position={[0,.16,0]} scale={[.56,.25,length]}/>}><VehicleModel kind={vehicle.kind}/></Suspense>
    {[-1,1].map(side=><group key={side}><mesh geometry={resources.box} material={resources.front} position={[side*.19,.19,length/2+.006]} scale={[.1,.07,.03]}/><mesh geometry={resources.box} material={resources.rear} position={[side*.19,.19,-length/2-.006]} scale={[.1,.07,.03]}/></group>)}
    {light&&<><primitive object={target}/><spotLight ref={spot} position={[0,.24,length/2]} target={target} color="#ffe4af" distance={5} angle={.5} penumbra={.7} intensity={0}/></>}
  </group>;
}

export function TrafficScene({state,preset}:{state:GameState;preset:GraphicsPreset}){
  const {scene}=useThree(),fleet=useMemo(()=>createFleet(preset),[preset]),resources=useMemo(makeResources,[]);
  const root=useRef<THREE.Group>(null),westGate=useRef<THREE.Group>(null),eastGate=useRef<THREE.Group>(null);
  const trainPoint=useMemo(()=>new THREE.Vector3(),[]), destinations=useRef<ReturnType<typeof touristDestinations>>([]),nextScan=useRef(0);
  useEffect(()=>()=>{resources.box.dispose();resources.wheel.dispose();for(const material of [...resources.bodies,resources.glass,resources.rubber,resources.front,resources.rear])material.dispose();},[resources]);
  useFrame(({clock},dt)=>{
    const now=Date.now();if(root.current)root.current.visible=trafficEnabled();
    if(!trafficEnabled())return;
    const departure=state.ordersProgress?.trainDepartedAt||0,elapsed=now-departure;
    const progress=departure&&elapsed>=0&&elapsed<30000?.25+.75*elapsed/30000:trainProgress(now);
    let west=false,east=false;
    for(let i=0;i<3;i++){trainPath.getPointAt((progress-i*.015+1)%1,trainPoint);if(Math.abs(trainPoint.z-ROAD_CROSS_Z)<10){if(Math.abs(trainPoint.x+CROSSING_X)<5)west=true;if(Math.abs(trainPoint.x-CROSSING_X)<5)east=true;}}
    if(clock.elapsedTime>=nextScan.current){destinations.current=touristDestinations(state);nextScan.current=clock.elapsedTime+3;}
    for(const vehicle of fleet){if(vehicle.kind!=='bus'||vehicle.road==='cross'||now<vehicle.stopUntil+5000)continue;for(const venue of destinations.current){if((vehicle.road==='west')!==(venue.x<0))continue;if(Math.abs(venue.z-vehicle.position)<.35&&Math.abs(venue.z-ROAD_CROSS_Z)>2){vehicle.stopUntil=now+2200;break;}}}
    updateTraffic(fleet,dt,now,west,east);
    if(westGate.current)westGate.current.rotation.x=THREE.MathUtils.damp(westGate.current.rotation.x,west?-Math.PI/2:0,5,dt);
    if(eastGate.current)eastGate.current.rotation.x=THREE.MathUtils.damp(eastGate.current.rotation.x,east?-Math.PI/2:0,5,dt);
    const mood=scene.userData.farmAtmosphere as {isNight?:boolean;mood?:string}|undefined,night=mood?.isNight||mood?.mood==='sunset';
    resources.front.emissiveIntensity=night?1.7:0;resources.rear.emissiveIntensity=night?1.1:0;
  });
  return <group ref={root}>
    {fleet.map((vehicle,i)=><Vehicle key={i} vehicle={vehicle} resources={resources} light={vehicle.kind==='bus'||vehicle.kind==='truck'}/>)}
    {[-CROSSING_X,CROSSING_X].map((x,i)=><group key={x} position={[x-1.2,0,ROAD_CROSS_Z-.75]}><mesh position={[0,.38,0]} castShadow><boxGeometry args={[.1,.76,.1]}/><meshStandardMaterial color="#626963" roughness={.85}/></mesh><group ref={i===0?westGate:eastGate} position={[0,.7,0]}><mesh position={[0,0,.8]} castShadow><boxGeometry args={[.08,.09,1.6]}/><meshStandardMaterial color="#f1e4d2" roughness={.8}/></mesh><mesh position={[0,.006,.55]}><boxGeometry args={[.09,.1,.18]}/><meshStandardMaterial color="#aa3434" roughness={.8}/></mesh></group></group>)}
  </group>;
}
