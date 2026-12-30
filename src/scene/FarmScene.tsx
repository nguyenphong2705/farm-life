import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { tr } from '../i18n';
import type { CameraState } from '../camera';
import type { BridgeKind, CropId, GameState, House, ModelDecoration, Structure } from '../state';
import { CROPS, STRUCTURES, ZONES, HOUSE_TYPES, statusOf } from '../state';
import { bridgeStatus, cellStatus, crossingRow, footprintCells, getFenceCorners, getFenceTrims, selectionRotation, zoneAt, type Footprint, type Selection } from '../placement';
import { MODEL_CATALOG, modelFootprint, HOUSE_MODEL_KINDS, STRUCTURE_MODEL_KINDS, WATER_MODEL_KINDS, type ModelCatalogItem, type ModelKind } from '../modelCatalog';
import { trainProgress } from '../village';
import { River } from './River';
import { CinematicScene } from '../graphics/CinematicScene';
import { StoneRoad } from './StoneRoad';
import { createCinematicValleyMesh, sampleValleyHeight, type ValleyDimensions } from './CinematicValley';
import { AlpineInstances } from './AlpineInstances';
import { AtmosphereScene } from '../graphics/AtmosphereScene';
import { CropSparkles } from './CropSparkles';
import { ProductionStatus } from './ProductionStatus';
import { RetailCustomer } from './RetailCustomer';
import { cropSway } from '../systems/visualMotion';
import { CinematicCameraController, type CameraMode } from '../graphics/CinematicCameraController';
import { useGraphicsPreset } from '../graphics/graphicsSettings';
import { GRAPHICS_PRESETS, type GraphicsPreset } from '../graphics/CinematicPostFX';
import { helperActive, performHelperWork, selectHelperTarget } from '../systems/helpers';
import { normalizeModelScale } from './normalizeModelScale';
import { trainPath, TRAIN_PORTAL_X, TUNNEL_PORTAL_Z } from './trainPath';
import { TunnelPortal } from './TunnelPortal';
import { AlpineBackdrop, StaubbachFall } from './AlpineBackdrop';
import { TOWN_LOTS, type DistrictLot } from '../systems/townDistricts';
import { TownInstances, TOWN_INSTANCE_KINDS } from './TownInstances';
import { townBuildProgress } from '../systems/townBuildFx';
import { GRID_MIN_Z, GRID_MAX_Z, SOUTH_RAIL_Z, SOUTH_ROAD_BRIDGE_Z } from '../mapBounds';
import { SouthCreek } from './SouthCreek';
import { creekBanks, southCreekPath } from './southCreekPath';
import { southRoadBridgeHeight } from './southRoadBridgeHeight';
import { BoundaryFences } from './BoundaryFences';
import { TrafficScene } from './TrafficScene';
import { TouristsScene } from './TouristsScene';
import { LivingActors } from './LivingActors';
import { MountainRail } from './MountainRail';
import { NatureDecoration } from './NatureDecoration';
import { StreetLights } from './StreetLights';
import { UtilityModel } from './UtilityModel';
import { ScenicLandmarks } from './ScenicLandmarks';

export interface SceneBridge { state: GameState; player: {x:number;y:number;tx:number;ty:number}; camera: CameraState; cameraMode:CameraMode; placementFootprint:Footprint; helperEnabled:boolean; helperChanged:()=>void; arranging:boolean; bridgeMode:BridgeKind|null; selection:Selection|null; preview:{x:number;y:number}|null; previewModel?:ModelKind|null; batchCells?:{x:number;y:number;valid:boolean;selected?:boolean}[]; camera3d?:THREE.Camera; scene3d?:THREE.Scene; }
function PlacementGrid({bridge}:{bridge:SceneBridge}) {
  const mesh=useRef<THREE.InstancedMesh>(null);
  // Game state is mutated in place, so the snapshot deliberately excludes hover
  // while including every field that affects placement checks.
  const {state,selection,placementFootprint,bridgeMode}=bridge;
  const key=JSON.stringify([state.unlockedZones,state.unlockedPads,state.modelDecorations,state.houses,state.waterFacilities,state.sprinklers,state.obstacles,state.decorations,state.plots,state.structures.map(s=>[s.id,s.x,s.y,s.rotation,s.unlocked,s.visualScale]),state.bridges,selection,placementFootprint,bridgeMode]);
  const cells=useMemo(()=>{
    const result:{x:number;y:number;color:string}[]=[];
    if(bridgeMode){for(let y=GRID_MIN_Z;y<=GRID_MAX_Z;y++){const status=bridgeStatus(state,-1,y,bridgeMode);result.push({x:-1.5,y,color:status==='free'?'#50e385':status==='locked'?'#f6c34f':'#ed655c'});}return result;}
    for(let y=GRID_MIN_Z;y<=GRID_MAX_Z;y++)for(let x=-24;x<24;x++){const zone=zoneAt(x,y);if(zone&&state.unlockedZones.includes(zone))result.push({x,y,color:cellStatus(state,x,y,selection,placementFootprint)==='free'?'#50e385':'#ed655c'});}
    return result;
  },[key]);
  useLayoutEffect(()=>{const target=mesh.current;if(!target)return;const transform=new THREE.Object3D(),color=new THREE.Color();cells.forEach((cell,i)=>{const hover=!bridgeMode&&bridge.preview?.x===cell.x&&bridge.preview.y===cell.y;transform.position.set(cell.x,bridgeMode?.24:.2,cell.y);transform.rotation.set(-Math.PI/2,0,0);transform.scale.set(bridgeMode?1.8:hover?.99:.88,bridgeMode?.88:hover?.99:.88,1);transform.updateMatrix();target.setMatrixAt(i,transform.matrix);target.setColorAt(i,color.set(cell.color));});target.instanceMatrix.needsUpdate=true;if(target.instanceColor)target.instanceColor.needsUpdate=true;target.computeBoundingSphere();},[cells,bridgeMode,bridge.preview?.x,bridge.preview?.y]);
  return <instancedMesh ref={mesh} args={[undefined,undefined,cells.length]} renderOrder={2} frustumCulled={false}><planeGeometry args={[1,1]}/><meshBasicMaterial transparent opacity={bridgeMode?.55:.25} depthWrite={false}/></instancedMesh>;
}
function FootprintPreview({bridge}:{bridge:SceneBridge}) {
  const p=bridge.preview;if(!p)return null;
  if(bridge.bridgeMode){const valid=bridgeStatus(bridge.state,p.x,p.y,bridge.bridgeMode)==='free';return <mesh position={[-1.5,.55,p.y]}><boxGeometry args={[3,1,bridge.bridgeMode==='wide'?2.8:.9]}/><meshBasicMaterial color={valid?'#50e385':'#ed655c'} transparent opacity={.45} depthWrite={false}/></mesh>;}
  const valid=cellStatus(bridge.state,p.x,p.y,bridge.selection,bridge.placementFootprint)==='free';
  return <>{footprintCells(p.x,p.y,bridge.placementFootprint,selectionRotation(bridge.state,bridge.selection)).map(cell=><mesh key={`${cell.x}:${cell.y}`} position={[cell.x,.31,cell.y]} rotation={[-Math.PI/2,0,0]} renderOrder={6}><planeGeometry args={[.96,.96]}/><meshBasicMaterial color={valid?'#50e385':'#ed655c'} transparent opacity={.65} depthWrite={false}/></mesh>)}</>;
}
function Box({position,scale,color}: {position:[number,number,number];scale:[number,number,number];color:string}) {return <mesh position={position} castShadow receiveShadow><boxGeometry args={scale}/><meshStandardMaterial color={color} roughness={0.8}/></mesh>}
function useLabelTexture(name:string, detail?:string, sign=false) {
  const texture=useMemo(()=>{
    const canvas=document.createElement('canvas'); canvas.width=1024; canvas.height=sign?384:256;
    const ctx=canvas.getContext('2d')!;
    if(!sign){ctx.fillStyle='rgba(255,250,231,.96)';ctx.fillRect(12,20,1000,216);ctx.strokeStyle='#a58152';ctx.lineWidth=8;ctx.strokeRect(16,24,992,208);}
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=sign?'#fff4cf':'#533c28';
    ctx.font=sign?'bold 88px sans-serif':'bold 100px sans-serif';
    ctx.fillText(tr(name),512,detail?(sign?133:93):128,sign?930:950);
    if(detail){ctx.fillStyle=sign?'#ffe1a3':'#866132';ctx.font=sign?'bold 67px sans-serif':'bold 65px sans-serif';ctx.fillText(detail,512,sign?267:176,940);}
    const result=new THREE.CanvasTexture(canvas);result.colorSpace=THREE.SRGBColorSpace;return result;
  },[name,detail,sign]);
  useEffect(()=>()=>texture.dispose(),[texture]);return texture;
}
function VisibleObjectLabel({name,height,detail}:{name:string;height:number;detail?:string}) {
  const texture=useLabelTexture(name,detail);
  return <sprite position={[0,height,0]} scale={[2.25,.56,1]} raycast={()=>null} renderOrder={3}><spriteMaterial map={texture} transparent depthWrite={false} depthTest={false}/></sprite>;
}
function ObjectLabel({name,height=1.5,detail}:{name:string;height?:number;detail?:string}) {
  const [show,setShow]=useState(()=>document.body.dataset.showNames==='true');
  useEffect(()=>{const update=()=>setShow(document.body.dataset.showNames==='true');window.addEventListener('farm-labels',update);return()=>window.removeEventListener('farm-labels',update);},[]);
  return show?<VisibleObjectLabel name={name} height={height} detail={detail}/>:null;
}
function ZoneSignText({name,level,cost}:{name:string;level:number;cost:number}) {
  const texture=useLabelTexture(name,`LV. ${level} · $${cost}`,true);
  return <mesh position={[0,1.7,.106]}><planeGeometry args={[2.6,.88]}/><meshBasicMaterial map={texture} transparent toneMapped={false}/></mesh>;
}
function TownSign({lot,state}:{lot:DistrictLot;state:GameState}) {
  const ready=state.level>=lot.requiredLevel&&state.money>=lot.cost;
  const texture=useLabelTexture(ready?'🔑 Sẵn sàng mở khóa':`Lv.${lot.requiredLevel} · $${lot.cost}`);
  return <group position={[lot.x,0,lot.y]} userData={{farmTarget:{kind:'townLot',id:lot.id}}}>
    <mesh position={[0,.45,0]} castShadow><boxGeometry args={[.1,.9,.1]}/><meshStandardMaterial color="#795737" roughness={.9}/></mesh>
    <mesh position={[0,.95,0]} castShadow><boxGeometry args={[.85,.38,.1]}/><meshStandardMaterial color={ready?'#d7a94f':'#817c60'} roughness={.85}/></mesh>
    <sprite position={[0,1.38,0]} scale={[1.8,.45,1]} raycast={()=>null}><spriteMaterial map={texture} transparent depthWrite={false}/></sprite>
  </group>;
}
function TownSigns({bridge}:{bridge:SceneBridge}) {return bridge.cameraMode==='photo'?null:<>{TOWN_LOTS.filter(lot=>!bridge.state.unlockedDistrictLots.includes(lot.id)).map(lot=><TownSign key={lot.id} lot={lot} state={bridge.state}/>)}</>;}
function Tree({x,z}:{x:number;z:number}) {return <group position={[x,0,z]}><SafeModel url={MODEL.pine} width={1.25} height={2} fallback={<mesh position={[0,1,0]} castShadow><coneGeometry args={[.6,2,7]}/><meshStandardMaterial color="#426b47"/></mesh>}/></group>}
const MODEL = {
  house:'/models/town-house.glb', stable:'/models/fantasy-stable.glb', sheep:'/models/sheep.glb',
  farm:'/models/farm.glb', cow:'/models/cow.glb', openBarn:'/models/open-barn.glb',
  barn:'/models/barn.glb', cowVariant:'/models/cow-variant.glb', mountains:'/models/mountains.glb', valley:'/models/valley-terrain.glb', hotel:'/models/hotel.glb', farmer:'/models/farmer.glb', pine:'/models/pine.glb', market:'/models/market.glb', woodBridge:'/models/wood-bridge.glb', wideDock:'/models/wide-dock.glb', well:'/models/well.glb', waterTank:'/models/water-tank.glb', factory:'/models/processing-factory.glb', milkCarton:'/models/milk-carton.glb', bakeryProduct:'/models/bakery-product.glb', sailShip:'/models/sail-ship.glb', docks:'/models/docks.glb', chicken:'/models/chicken.glb', cropCarrot:'/models/crop-carrot.glb', cropCorn:'/models/crop-corn.glb', cropSunflower:'/models/crop-sunflower.glb', cropStrawberry:'/models/crop-strawberry.glb', cropWatermelon:'/models/crop-watermelon.glb', fruitStrawberry:'/models/fruit-strawberry.glb', fruitWatermelon:'/models/fruit-watermelon.glb', houseLarge:'/models/house-large.glb', houseSmall:'/models/house-small.glb', houseWooden:'/models/house-wooden.glb', restaurant:'/models/restaurant.glb', restaurantFood:'/models/restaurant-food.glb', straightPath:'/models/path-straight.glb', fence:'/models/fence.glb', fastFood:'/models/fast-food-stall.glb'
} as const;

class ModelErrorBoundary extends Component<{fallback:ReactNode;children:ReactNode},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed ? this.props.fallback : this.props.children;}
}
function GLBModel({url,width,height,animate=false,motion}:{url:string;width:number;height:number;animate?:boolean;motion?:{current:boolean}}) {
  const gltf=useGLTF(url);
  const model=useMemo(()=>{
    const object=cloneSkeleton(gltf.scene);
    const ownedMaterials:THREE.Material[]=[];
    const materialCopies=new Map<THREE.Material,THREE.Material>();
    object.traverse(child=>{const mesh=child as THREE.Mesh;if(!mesh.isMesh)return;
      // Animated skinned bounds may leave the bind pose; static meshes can use normal culling.
      mesh.frustumCulled=!(mesh as THREE.SkinnedMesh).isSkinnedMesh;
      mesh.castShadow=height>=.8;mesh.receiveShadow=true;
      if((mesh as THREE.InstancedMesh).isInstancedMesh){const inst=mesh as THREE.InstancedMesh;inst.instanceMatrix.needsUpdate=true;inst.computeBoundingSphere();}
      const copy=(source:THREE.Material)=>{const existing=materialCopies.get(source);if(existing)return existing;const material=source.clone();if(!source.transparent&&source.opacity>=1){material.transparent=false;material.depthWrite=true;}materialCopies.set(source,material);ownedMaterials.push(material);return material;};
      mesh.material=Array.isArray(mesh.material)?mesh.material.map(copy):copy(mesh.material);
    });
    const normalized=normalizeModelScale(object,{w:width/.9,h:width/.9,targetHeight:height},1);
    return {object,factor:normalized.scale,ownedMaterials,offset:normalized.offset};
  },[gltf.scene,width,height,url]);
  useEffect(()=>()=>model.ownedMaterials.forEach(material=>material.dispose()),[model]);
  const mixer=useMemo(()=>animate && gltf.animations.length ? new THREE.AnimationMixer(model.object) : null,[animate,gltf.animations,model.object]);
  const currentAction=useRef<THREE.AnimationAction|null>(null);
  useEffect(()=>{if(!mixer)return;const clip=gltf.animations.find(item=>/\|idle$/i.test(item.name))||gltf.animations.find(item=>/idle/i.test(item.name))||gltf.animations[0];currentAction.current=mixer.clipAction(clip);currentAction.current.play();return ()=>{mixer.stopAllAction();mixer.uncacheRoot(model.object);currentAction.current=null;};},[mixer,gltf.animations,model.object]);
  useFrame((_,dt)=>{if(!mixer)return;if(motion){const clip=motion.current?gltf.animations.find(item=>/\|walk$/i.test(item.name)):gltf.animations.find(item=>/\|idle$/i.test(item.name));if(clip){const action=mixer.clipAction(clip);if(action!==currentAction.current){currentAction.current?.fadeOut(.2);action.reset().fadeIn(.2).play();currentAction.current=action;}}}mixer.update(dt);});
  return <group position={model.offset} scale={model.factor}><primitive object={model.object} dispose={null}/></group>;
}
function SafeModel({url,width,height,animate=false,motion,fallback}:{url:string;width:number;height:number;animate?:boolean;motion?:{current:boolean};fallback:ReactNode}) {
  return <ModelErrorBoundary key={url} fallback={fallback}><Suspense fallback={fallback}><GLBModel url={url} width={width} height={height} animate={animate} motion={motion}/></Suspense></ModelErrorBoundary>;
}
// Some bundled GLBs have no named window materials. Small emissive overlays
// provide a consistent night cue without modifying cached source materials.
function WindowGlow({url,width,height}:{url:string;width:number;height:number}){
  const gltf=useGLTF(url),{scene}=useThree(),group=useRef<THREE.Group>(null);
  const material=useMemo(()=>new THREE.MeshBasicMaterial({color:'#ffd27d',transparent:true,opacity:0,depthWrite:false,toneMapped:false}),[]);
  const size=useMemo(()=>{const bounds=new THREE.Box3().setFromObject(gltf.scene),scaled=normalizeModelScale(gltf.scene,{w:width/.9,h:width/.9,targetHeight:height},1);return bounds.getSize(new THREE.Vector3()).multiplyScalar(scaled.scale);},[gltf.scene,width,height]);
  const geometry=useMemo(()=>new THREE.PlaneGeometry(Math.max(.08,size.x*.24),Math.max(.08,size.y*.16)),[size]);
  useEffect(()=>()=>material.dispose(),[material]);useEffect(()=>()=>geometry.dispose(),[geometry]);
  useFrame(()=>{const mood=scene.userData.farmAtmosphere as {isNight?:boolean;nightLevel?:number}|undefined;const strength=THREE.MathUtils.clamp(mood?.nightLevel??(mood?.isNight?1:0),0,1);material.opacity=strength*.78;if(group.current)group.current.visible=strength>.01;});
  return <group ref={group} visible={false} dispose={null}>{[-1,1].map((side,i)=><mesh key={side} position={[0,Math.max(.18,size.y*.48),side*(size.z*.5+.02)]} rotation={[0,i?0:Math.PI,0]} geometry={geometry} material={material} raycast={()=>null}/>)}</group>;
}
function ModelPlacementPreview({bridge}:{bridge:SceneBridge}) {
  const kind=bridge.previewModel, p=bridge.preview;if(!kind||!p)return null;
  const info=MODEL_CATALOG[kind],fp=bridge.placementFootprint,shiftX=fp.w%2===0?.5:0,shiftY=fp.h%2===0?.5:0;
  return <group position={[p.x+shiftX,.18,p.y+shiftY]}>{info.utility&&!info.file.startsWith('windmill-')?<UtilityModel kind={info.utility}/>:info.procedural?<NatureDecoration kind={info.procedural}/>:<SafeModel url={`/models/${info.file}`} width={fp.w>1?fp.w*.9:info.width} height={fp.w>1?info.targetHeight:info.height} fallback={null}/>}</group>;
}
function CreekBanks(){return <>{creekBanks.map((point,i)=><group key={i} position={[point.x,0,point.z]} rotation={[0,i*.83,0]}><SafeModel url={point.flower?'/models/flower-yellow.glb':'/models/rock-medium.glb'} width={point.flower?.45:.7} height={point.flower?.4:.45} fallback={null}/></group>)}</>;}
function SouthernRoads(){return <group>{[-6.5,4.5].map(x=><group key={x}>
  <mesh position={[x,.035,37.5]} rotation={[-Math.PI/2,0,0]} receiveShadow raycast={()=>null}><planeGeometry args={[1.7,18]}/><meshStandardMaterial color="#8c8a78" roughness={.95}/></mesh>
  {[-.95,.95].map(offset=><mesh key={offset} position={[x+offset,.055,37.5]} rotation={[-Math.PI/2,0,0]} receiveShadow raycast={()=>null}><planeGeometry args={[.2,18]}/><meshStandardMaterial color="#c2bd9d" roughness={.95}/></mesh>)}
</group>)}{[[-28.25,5.5],[27.75,6.5]].map(([x,length])=><mesh key={x} position={[x,.045,SOUTH_ROAD_BRIDGE_Z]} rotation={[-Math.PI/2,0,0]} receiveShadow raycast={()=>null}><planeGeometry args={[length,1.15]}/><meshStandardMaterial color="#8c8a78" roughness={.95}/></mesh>)}<mesh position={[4.5,.12,36.6]} receiveShadow raycast={()=>null}><boxGeometry args={[2.1,.12,2.2]}/><meshStandardMaterial color="#8c8a78" roughness={.95}/></mesh></group>;}
function VipBoat() {
  const ref=useRef<THREE.Group>(null);
  useFrame(({clock})=>{if(ref.current)ref.current.position.y=-.02+Math.sin(clock.elapsedTime*1.2)*.025;});
  return <group ref={ref} position={[-1.85,-.02,14]}><ObjectLabel name="Thuyền VIP" height={2}/><SafeModel url={MODEL.sailShip} width={2.5} height={1.8} fallback={<><Box position={[0,.15,0]} scale={[.65,.3,2.1]} color="#96613b"/><Box position={[0,.8,0]} scale={[.08,1.4,.08]} color="#74482f"/></>}/></group>;
}
function WaterFacilityModel({kind}:{kind:'well'|'water_tank'}) {
 const info=MODEL_CATALOG[WATER_MODEL_KINDS[kind]];
 return <SafeModel url={kind==='well'?MODEL.well:MODEL.waterTank} width={info.footprint.w*.9} height={info.targetHeight} fallback={<mesh position={[0,.35,0]}><cylinderGeometry args={[.35,.4,.7,12]}/><meshStandardMaterial color={kind==='well'?'#af9a79':'#9a7652'}/></mesh>}/>;
}
function BridgeModel({y,kind,label=true}:{y:number;kind:BridgeKind;label?:boolean}) {
  return <group position={[-1.5,0,y]}><group scale={[1,1,kind==='wide'?1.8:.6]}><group rotation={[0,kind==='wood'?Math.PI/2:0,0]}><SafeModel url={kind==='wide'?MODEL.woodBridge:MODEL.wideDock} width={3.2} height={1.4} fallback={<Box position={[0,.12,0]} scale={[3,.24,kind==='wide'?1.2:2]} color="#ae7949"/>}/></group></group>{label&&<ObjectLabel name={kind==='wide'?'Cầu đường lớn':'Cầu gỗ'} height={1.5}/>}</group>;
}
function SouthernRoadBridge(){
  return <group position={[-1.5,0,SOUTH_ROAD_BRIDGE_Z]}>
    <mesh position={[0,.16,0]} castShadow receiveShadow><boxGeometry args={[3.2,.12,1.25]}/><meshStandardMaterial color="#939b98" roughness={.9}/></mesh>
    {[-.65,.65].map(z=><group key={z} position={[0,0,z]}>
      <mesh position={[0,.48,0]} castShadow><boxGeometry args={[3.2,.07,.07]}/><meshStandardMaterial color="#835a46" roughness={.85}/></mesh>
      {[-1.45,-.7,0,.7,1.45].map(x=><mesh key={x} position={[x,.34,0]} castShadow><boxGeometry args={[.07,.3,.07]}/><meshStandardMaterial color="#835a46" roughness={.85}/></mesh>)}
    </group>)}
  </group>;
}
const BASE_VALLEY_DIMS = { totalSize:150, flatHalfWidth:34, flatHalfDepth:45, centerZ:15, riverCenterX:-1.5, riverHalfWidth:.7 };
// The central area, including the railway, remains exactly at y=0.
function ValleyTerrain({dims}:{dims:ValleyDimensions}) {
  const mesh=useMemo(()=>createCinematicValleyMesh(dims),[dims]);
  useEffect(()=>()=>{mesh.geometry.dispose();mesh.customDepthMaterial?.dispose();for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])material.dispose();},[mesh]);
  mesh.raycast=()=>null;
  return <primitive object={mesh} dispose={null}/>;
}
function GrassCluster() {
  return <>{[[-.22,-.18],[.2,-.12],[0,.2],[-.2,.18],[.22,.2]].map(([x,z],i)=><group key={i} position={[x,0,z]} rotation={[0,i*1.3,0]}><SafeModel url="/models/tall-grass.glb" width={.42} height={.5} fallback={<mesh position={[0,.2,0]}><coneGeometry args={[.14,.4,5]}/><meshStandardMaterial color="#4e8b40"/></mesh>}/></group>)}</>;
}
// The playable valley floor is level; keeping this in one place makes offsets explicit.
function getTerrainHeight(_x:number,_z:number){return 0;}
function AlpineScenery({dims,preset}:{dims:ValleyDimensions;preset:GraphicsPreset}) {
  const config=GRAPHICS_PRESETS[preset];
  const [detailsReady,setDetailsReady]=useState(false);
  useEffect(()=>{const timer=window.setTimeout(()=>setDetailsReady(true),700);return()=>window.clearTimeout(timer);},[]);
  return <group>
    <ModelErrorBoundary fallback={null}><Suspense fallback={null}>
      <AlpineInstances url="/models/pine.glb" count={Math.round(1650+1350*config.foliageDensity)} height={2.7} wind dims={dims}/>
      <AlpineInstances url="/models/rock-medium.glb" count={Math.round(110*config.foliageDensity)} height={.8} wind={false} dims={dims}/>
      <AlpineInstances url="/models/tall-grass.glb" count={Math.round(170*config.foliageDensity)} height={.55} wind dims={dims}/>
      <AlpineInstances url="/models/flower-pink.glb" count={Math.round(46*config.foliageDensity)} height={.5} wind dims={dims}/>
      <AlpineInstances url="/models/flower-purple.glb" count={Math.round(46*config.foliageDensity)} height={.5} wind dims={dims}/>
      <AlpineInstances url="/models/flower-yellow.glb" count={Math.round(46*config.foliageDensity)} height={.5} wind dims={dims}/>
    </Suspense></ModelErrorBoundary>
    {detailsReady&&<ModelErrorBoundary fallback={null}><Suspense fallback={null}>
      <AlpineInstances url="/models/alpine-pine-new.glb" count={Math.round(120+180*config.foliageDensity)} height={2.5} wind dims={dims}/>
      <AlpineInstances url="/models/alpine-flower-bush.glb" count={Math.round(35+75*config.foliageDensity)} height={.7} wind dims={dims}/>
      <AlpineInstances url="/models/alpine-grass-green.glb" count={Math.round(20+45*config.foliageDensity)} height={.5} wind dims={dims}/>
    </Suspense></ModelErrorBoundary>}
    {Array.from({length:48},(_,i)=>{const x=(i%2?1:-1)*(25+(i%4)*.45),z=-20+(i*13%48);return <mesh key={i} position={[x,.05,z]} rotation={[-Math.PI/2,0,0]}><circleGeometry args={[.12,5]}/><meshBasicMaterial color={i%2?'#fff8d7':'#f5dc70'}/></mesh>})}
    {[-2.45,-.55].map(x=><mesh key={x} position={[x,.01,4]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[.4,66]}/><meshStandardMaterial color="#9b9b88"/></mesh>)}
    <TunnelPortal x={dims.riverCenterX} z={TUNNEL_PORTAL_Z} river/>
    {[-TRAIN_PORTAL_X, TRAIN_PORTAL_X].map(x=><TunnelPortal key={x} x={x} z={TUNNEL_PORTAL_Z}/>)}
    {detailsReady&&<>
      {[dims.riverCenterX,-TRAIN_PORTAL_X,TRAIN_PORTAL_X].flatMap((x,index)=>[
        <group key={`${x}:rock-a`} position={[x-1.95,0,-29.3]} rotation={[0,.4+index*.6,0]}><SafeModel url="/models/rock-medium.glb" width={1.1} height={.75} fallback={null}/></group>,
        <group key={`${x}:rock-b`} position={[x+2.05,0,-29.6]} rotation={[0,1.2+index*.4,0]}><SafeModel url="/models/rock-medium.glb" width={.75} height={.55} fallback={null}/></group>,
        <group key={`${x}:pine`} position={[x+(index===1?-2.75:2.8),0,-29.4]}><SafeModel url={MODEL.pine} width={.9} height={1.7+index*.15} fallback={null}/></group>
      ])}
      {[-1,1].flatMap(side=>[-18,-8,3,14,24].map((z,i)=><group key={`${side}:${z}`} position={[side*29.5,0,z]}><SafeModel url={MODEL.pine} width={1.7} height={2.8+(i%2)*.5} fallback={null}/></group>))}
      {[-1,1].flatMap(side=>[-15,2,19].map((z,i)=><group key={`${side}:${z}`} position={[-1.5+side*1.8,0,z]}><SafeModel url={i===0?'/models/flower-pink.glb':i===1?'/models/flower-purple.glb':'/models/flower-yellow.glb'} width={.6} height={.5} fallback={null}/></group>))}
    </>}
  </group>;
}
function MountainTrain({state}:{state:GameState}) {
  const engine=useRef<THREE.Group>(null),carriage=useRef<THREE.Group>(null),carriage2=useRef<THREE.Group>(null);
  const point=useMemo(()=>new THREE.Vector3(),[]),tangent=useMemo(()=>new THREE.Vector3(),[]);
  const headlight=useRef<THREE.SpotLight>(null),smoke=useRef<THREE.Mesh>(null),smokeMaterial=useRef<THREE.MeshBasicMaterial>(null);
  const lightTarget=useMemo(()=>{const target=new THREE.Object3D();target.position.set(5,.45,0);return target;},[]);
  const previousZ=useRef<number|null>(null),smokeUntil=useRef(0);
  const pathLength=useMemo(()=>trainPath.getLength(),[]);
  useFrame(({clock})=>{const now=Date.now(),departure=state.ordersProgress?.trainDepartedAt||0,elapsed=now-departure;const t=departure&&elapsed>=0&&elapsed<30000?.25+.75*elapsed/30000:trainProgress(now);for(let i=0;i<3;i++){const group=i===0?engine.current:i===1?carriage.current:carriage2.current;if(!group)continue;const u=(t-(i===0?0:i===1?2.1:4.5)/pathLength+1)%1;trainPath.getPointAt(u,point);trainPath.getTangentAt(u,tangent);group.position.set(point.x,.15,point.z);group.rotation.y=-Math.atan2(tangent.z,tangent.x);if(i===0){const z=point.z;if(previousZ.current!==null&&previousZ.current<TUNNEL_PORTAL_Z&&z>=TUNNEL_PORTAL_Z&&tangent.z>0)smokeUntil.current=clock.elapsedTime+1.4;previousZ.current=z;if(headlight.current)headlight.current.intensity=z<TUNNEL_PORTAL_Z+2&&z>TUNNEL_PORTAL_Z-18?5:0;}}if(smoke.current&&smokeMaterial.current){const remaining=Math.max(0,smokeUntil.current-clock.elapsedTime);smoke.current.visible=remaining>0;smoke.current.position.y=1.1+(1.4-remaining)*.3;smoke.current.scale.setScalar(.15+(1.4-remaining)*.18);smokeMaterial.current.opacity=remaining*.22;}});
  return <group>
    <group position={[-1.5,.015,SOUTH_RAIL_Z]}><Box position={[0,.035,0]} scale={[2.8,.07,1.2]} color="#8d8271"/></group>
    {Array.from({length:240},(_,i)=>{const p=trainPath.getPointAt(i/240),next=trainPath.getPointAt((i+1)/240),t=trainPath.getTangentAt(i/240);const angle=-Math.atan2(t.z,t.x),length=p.distanceTo(next)+.04;if(p.z < -50 && next.z < -50)return null;return <group key={i} position={[(p.x+next.x)/2,.08,(p.z+next.z)/2]} rotation={[0,angle,0]}>{[-.28,.28].map(offset=><mesh key={offset} position={[0,0,offset]}><boxGeometry args={[length,.09,.09]}/><meshStandardMaterial color="#687778" metalness={.55} roughness={.55}/></mesh>)}{i%2===0&&<mesh position={[0,-.04,0]}><boxGeometry args={[.14,.08,p.z < -27 ? .86 : 1]}/><meshStandardMaterial color="#655b48"/></mesh>}</group>})}
    <group ref={engine}><group rotation={[0,Math.PI/2,0]}><SafeModel url="/models/valley-train-engine.glb" width={2.8} height={1.1} fallback={null}/></group><mesh position={[.8,.5,0]}><sphereGeometry args={[.06,10,8]}/><meshStandardMaterial color="#fff2cb" emissive="#ffd27b" emissiveIntensity={1.5}/></mesh><primitive object={lightTarget}/><spotLight ref={headlight} position={[.8,.5,0]} target={lightTarget} color="#ffdfaa" distance={9} angle={.4} penumbra={.7} intensity={0}/><mesh ref={smoke} visible={false} position={[.5,1.1,0]}><sphereGeometry args={[1,8,6]}/><meshBasicMaterial ref={smokeMaterial} color="#f1f2ed" transparent depthWrite={false}/></mesh></group>
    <group ref={carriage}><SafeModel url="/models/valley-passenger-carriage.glb" width={2.3} height={1.4} fallback={null}/></group>
    <group ref={carriage2}><SafeModel url="/models/valley-passenger-carriage.glb" width={2.3} height={1.4} fallback={null}/></group>
    <RailCreekBridge/>
  </group>;
}
function RailCreekBridge() {
  const crossing=useMemo(()=>{let best=southCreekPath.getPointAt(0),distance=Infinity;for(let i=0;i<=1000;i++){const p=southCreekPath.getPointAt(i/1000),d=Math.abs(p.x-TRAIN_PORTAL_X);if(d<distance){best=p;distance=d;}}return best;},[]);
  // The model's deck is close to its top; sink the supports below the rails.
  return <group position={[TRAIN_PORTAL_X,-1.34,crossing.z]} rotation={[0,Math.PI/2,0]}><SafeModel url="/models/rail-creek-bridge.glb" width={3.8} height={1.8} fallback={null}/></group>;
}
const RIDGE_COTTAGES = [
  {kind:'log_cabin',x:-29,z:-37,rotation:.35,width:3.4,height:2.9},
  {kind:'alpine_chalet',x:-12,z:-35,rotation:-.25,width:3.1,height:2.6},
  {kind:'prairie_shed',x:11,z:-35,rotation:.2,width:2.8,height:2.5},
  {kind:'alpine_church',x:28,z:-37,rotation:-.35,width:3.4,height:4},
  {kind:'windmill_tower',x:-26,z:-42,rotation:.2,width:3,height:4},
  {kind:'windmill_mill',x:13,z:-42,rotation:-.2,width:3.1,height:3.8},
] as const satisfies readonly {kind:ModelKind;x:number;z:number;rotation:number;width:number;height:number}[];
const NORTH_PASTURE = [
  {url:'/models/animal-sheep-a.glb',x:-22,z:-24,width:.7,height:.7},
  {url:'/models/animal-sheep-b.glb',x:-20,z:-26,width:.7,height:.7},
  {url:'/models/cow.glb',x:-16,z:-24,width:1.05,height:.95},
  {url:'/models/cow-variant.glb',x:-13,z:-26,width:1.05,height:.95},
  {url:'/models/animal-goat.glb',x:-10,z:-23,width:.8,height:.75},
  {url:'/models/animal-stag.glb',x:-7,z:-26,width:1,height:1.15},
  {url:'/models/chicken.glb',x:-19,z:-22,width:.42,height:.42},
  {url:'/models/chicken.glb',x:-18,z:-22.5,width:.42,height:.42},
  {url:'/models/farmer.glb',x:-14,z:-22,width:.65,height:1},
  {url:'/models/animal-sheep-a.glb',x:7,z:-25,width:.7,height:.7},
  {url:'/models/animal-goat.glb',x:10,z:-23,width:.8,height:.75},
  {url:'/models/cow.glb',x:13,z:-26,width:1.05,height:.95},
  {url:'/models/animal-stag.glb',x:17,z:-25,width:1,height:1.15},
  {url:'/models/chicken.glb',x:20,z:-23,width:.42,height:.42},
  {url:'/models/farmer.glb',x:22,z:-25,width:.65,height:1},
] as const;
function GrazingAnimal({item,index,dims}:{item:typeof NORTH_PASTURE[number];index:number;dims:ValleyDimensions}) {
  const ref=useRef<THREE.Group>(null);
  useFrame(({clock})=>{if(!ref.current)return;const t=clock.elapsedTime*.28+index*1.7,x=item.x+Math.sin(t)*.25,z=item.z+Math.cos(t*.8)*.2;ref.current.position.set(x,sampleValleyHeight(x,z,dims),z);ref.current.rotation.y=Math.sin(t*.4)*.3+index*.65;});
  return <group ref={ref} position={[item.x,sampleValleyHeight(item.x,item.z,dims),item.z]}><SafeModel url={item.url} width={item.width} height={item.height} animate fallback={null}/></group>;
}
function NorthPasture({dims,preset}:{dims:ValleyDimensions;preset:GraphicsPreset}) {
  return <>{NORTH_PASTURE.map((item,index)=>preset==='performance'&&![0,2,4,5,6,8,9,11,13,14].includes(index)?null:<GrazingAnimal key={index} item={item} index={index} dims={dims}/>)}</>;
}
function RidgeCottages({dims}:{dims:ValleyDimensions}) {
  return <group>{RIDGE_COTTAGES.map(item=><group key={item.kind} position={[item.x,sampleValleyHeight(item.x,item.z,dims)-.18,item.z]} rotation={[0,item.rotation,0]}>
    <SafeModel url={`/models/${MODEL_CATALOG[item.kind].file}`} width={item.width} height={item.height} fallback={null}/>
  </group>)}</group>;
}
function AlpineRidge({dims,preset}:{dims:ValleyDimensions;preset:GraphicsPreset}) {
  return <group>
    <AlpineBackdrop/>
    <ModelErrorBoundary fallback={null}><Suspense fallback={null}><ValleyTerrain dims={dims}/></Suspense></ModelErrorBoundary>
    <StaubbachFall dims={dims}/>
    <StaubbachFall dims={dims} side={-1} z={-13} width={2.2}/>
    <StaubbachFall dims={dims} side={-1} z={10} width={1.1}/>
    <MountainRail dims={dims}/>
    <AlpineScenery dims={dims} preset={preset}/>
    <ScenicLandmarks dims={dims}/>
    <NorthPasture dims={dims} preset={preset}/>
    <RidgeCottages dims={dims}/>
  </group>;
}
function FenceConnections({corners}:{corners:ReturnType<typeof getFenceCorners>}) {
  return <>{corners.map(c=><group key={c.id} userData={{farmTarget:{kind:'decoration',id:c.owner}}}>
    {c.horizontal&&<group position={[c.horizontal.x,0,c.horizontal.y]} scale={[c.horizontal.length/.98,2.2,1]}><SafeModel url={MODEL.fence} width={.98} height={.25} fallback={<Box position={[0,.16,0]} scale={[.98,.32,.12]} color="#a97542"/>}/></group>}
    {c.vertical&&<group position={[c.vertical.x,0,c.vertical.y]} rotation={[0,Math.PI/2,0]}><group scale={[c.vertical.length/.98,2.2,1]}><SafeModel url={MODEL.fence} width={.98} height={.25} fallback={<Box position={[0,.16,0]} scale={[.98,.32,.12]} color="#a97542"/>}/></group></group>}
    <Box position={[c.x,.21,c.y]} scale={[.06,.42,.06]} color="#805238"/>
  </group>)}</>;
}
function Chalet({x,z}:{x:number;z:number}) {return <group position={[x,0,z]}><SafeModel url={MODEL.house} width={1.5} height={1.8} fallback={<Box position={[0,.55,0]} scale={[1.2,1.1,1]} color="#e8dfca"/>}/></group>}
function ProductMarker({kind,height=1.85}:{kind:'bakery'|'dairy'|'restaurant';height?:number}) {
  const ref=useRef<THREE.Group>(null);
  useFrame(({clock})=>{if(ref.current)ref.current.position.y=height+Math.sin(clock.elapsedTime*1.8)*.06;});
  return <group ref={ref} position={[0,height,0]}><SafeModel url={kind==='bakery'?MODEL.bakeryProduct:kind==='dairy'?MODEL.milkCarton:MODEL.restaurantFood} width={.5} height={.48} fallback={<Box position={[0,.2,0]} scale={[.35,.4,.3]} color={kind==='bakery'?'#d79b58':'#f8f4e5'}/>}/></group>;
}
function PlacedStreetLight({modern}:{modern:boolean}) {
  const {scene}=useThree();
  const light=useRef<THREE.PointLight>(null);
  useFrame(()=>{const mood=scene.userData.farmAtmosphere as {isNight?:boolean;nightLevel?:number}|undefined;if(light.current)light.current.intensity=THREE.MathUtils.clamp(mood?.nightLevel??(mood?.isNight?1:0),0,1)*1.2;});
  return <pointLight ref={light} position={[0,1.5,0]} color={modern?'#fff1d1':'#ffc777'} intensity={0} distance={3.5} decay={2}/>;
}
function CatalogModel({item,bridge}:{item:ModelDecoration;bridge:SceneBridge}) {
  const pop=useRef<THREE.Group>(null),dust=useRef<THREE.Group>(null);
  useFrame(()=>{const t=townBuildProgress(item.id,performance.now());if(pop.current){const u=t===null?1:t-1;const scale=t===null?1:1+2.7*u*u*u+1.7*u*u;pop.current.scale.setScalar(Math.max(.001,scale));}if(dust.current){dust.current.visible=t!==null&&t>0&&t<.85;if(t!==null)dust.current.position.y=.15+t*.7;}});
  const info:ModelCatalogItem=MODEL_CATALOG[item.kind];
  const scale=item.visualScale===1.5?1.5:1, footprint=modelFootprint(item.kind,item.visualScale);
  const preview=bridge.selection?.kind==='modelDecoration'&&bridge.selection.id===item.id?bridge.preview:null;
  const shiftX=footprint.w%2===0?.5:0,shiftY=footprint.h%2===0?.5:0;
  return <group ref={pop} userData={{farmTarget:{kind:'modelDecoration',id:item.id}}} rotation={[0,item.rotation*Math.PI/2,0]} position={[(preview?.x??item.x)+shiftX,preview?.y===undefined?0:.2,(preview?.y??item.y)+shiftY]}>
    <group scale={[1,info.scaleY??1,1]}>{info.utility&&!info.file.startsWith('windmill-')?<UtilityModel kind={info.utility}/>:info.procedural?<NatureDecoration kind={info.procedural}/>:<SafeModel url={`/models/${info.file}`} width={(info.footprint.w>1?info.footprint.w*.9:info.width)*scale} height={(info.footprint.w>1?info.targetHeight:info.height)*scale} animate={info.animate} fallback={<Box position={[0,.3,0]} scale={[.5,.6,.5]} color="#c48a65"/>}/>}</group>
    {(item.kind==='classic_lantern'||item.kind==='modern_street_light')&&<PlacedStreetLight modern={item.kind==='modern_street_light'}/>}
    {info.group==='buildings'&&!info.procedural&&<ModelErrorBoundary fallback={null}><Suspense fallback={null}><WindowGlow url={`/models/${info.file}`} width={(info.footprint.w>1?info.footprint.w*.9:info.width)*scale} height={(info.footprint.w>1?info.targetHeight:info.height)*scale}/></Suspense></ModelErrorBoundary>}
    {(info.group==='buildings'||info.group==='vehicles')&&<ObjectLabel name={info.name} height={(info.footprint.w>1?info.targetHeight:info.height)*scale+.35}/>}
    {(item.kind==='factory'||item.kind==='forge'||item.kind==='restaurant'||item.kind==='fast_food')&&<ProductionStatus state={bridge.state} workshopKey={`m:${item.id}`} height={info.targetHeight*scale} smoke={item.kind==='factory'||item.kind==='forge'}/>}
    {item.kind==='market'&&<RetailCustomer state={bridge.state}/>}
    {item.id.startsWith('town:')&&<group ref={dust} visible={false}>{[-1,0,1].map(i=><mesh key={i} position={[i*.32,Math.abs(i)*.12,(i%2)*.2]} raycast={()=>null}><sphereGeometry args={[.12,6,5]}/><meshBasicMaterial color="#d9cfaa" transparent opacity={.35} depthWrite={false}/></mesh>)}</group>}
  </group>;
}
function isTownInstanced(item:ModelDecoration,bridge:SceneBridge){
  return item.id.startsWith('town:')&&(TOWN_INSTANCE_KINDS as readonly string[]).includes(item.kind)&&!(bridge.selection?.kind==='modelDecoration'&&bridge.selection.id===item.id);
}
function TownDecorations({bridge}:{bridge:SceneBridge}){
  return <>{TOWN_INSTANCE_KINDS.map(kind=>{const items=bridge.state.modelDecorations.filter(item=>item.kind===kind&&isTownInstanced(item,bridge));return items.length?<ModelErrorBoundary key={kind} fallback={null}><Suspense fallback={null}><TownInstances kind={kind} items={items}/></Suspense></ModelErrorBoundary>:null;})}</>;
}
function HouseModel({house,bridge}:{house:House;bridge:SceneBridge}) {
  const urls:Record<House['kind'],string>={large:MODEL.houseLarge,small:MODEL.houseSmall,wooden:MODEL.houseWooden};
  const kind=HOUSE_MODEL_KINDS[house.kind],info=MODEL_CATALOG[kind],scale=house.visualScale===1.5?1.5:1,shift=modelFootprint(kind,house.visualScale).w%2===0?.5:0;
  const preview=bridge.selection?.kind==='house'&&bridge.selection.id===house.id?bridge.preview:null;
  return <group userData={{farmTarget:{kind:'house',id:house.id}}} rotation={[0,house.rotation*Math.PI/2,0]} position={[(preview?.x??house.x)+shift,preview?.y===undefined?0:.2,(preview?.y??house.y)+shift]}>
    <SafeModel url={urls[house.kind]} width={info.footprint.w*.9*scale} height={info.targetHeight*scale} fallback={<Box position={[0,.55,0]} scale={[1.1,1.1,1]} color="#c48a65"/>}/>
    <ModelErrorBoundary fallback={null}><Suspense fallback={null}><WindowGlow url={urls[house.kind]} width={info.footprint.w*.9*scale} height={info.targetHeight*scale}/></Suspense></ModelErrorBoundary>
    <ObjectLabel name={HOUSE_TYPES[house.kind].name} height={info.targetHeight*scale+.35}/>
  </group>;
}
function Building({building,bridge}:{building:Structure;bridge:SceneBridge}) {
  const preview=bridge.selection?.kind==='structure' && bridge.selection.id===building.id ? bridge.preview : null;
  const pen=['coop','barn','sheep'].includes(building.id);
  const kind=STRUCTURE_MODEL_KINDS[building.id],info=MODEL_CATALOG[kind],scale=building.visualScale===1.5?1.5:1,shift=modelFootprint(kind,building.visualScale).w%2===0?.5:0;
  const urls: Record<Structure['id'],string>={coop:MODEL.barn,barn:MODEL.openBarn,sheep:MODEL.stable,bakery:MODEL.factory,dairy:MODEL.factory,stand:MODEL.market,hostel:MODEL.hotel,restaurant:MODEL.restaurant,fast_food:MODEL.fastFood};
  const fallback=<Box position={[0,.55,0]} scale={[1.15,1.1,1]} color="#c48a65"/>;
  return <group userData={{farmTarget:{kind:'structure',id:building.id}}} rotation={[0,(building.rotation||0)*Math.PI/2,0]} position={[(preview?.x ?? building.x)+shift,preview?.y===undefined?0:.2,(preview?.y ?? building.y)+shift]}>
    <SafeModel url={urls[building.id]} width={info.footprint.w*.9*scale} height={info.targetHeight*scale} fallback={fallback}/>
    <ModelErrorBoundary fallback={null}><Suspense fallback={null}><WindowGlow url={urls[building.id]} width={info.footprint.w*.9*scale} height={info.targetHeight*scale}/></Suspense></ModelErrorBoundary>
    {building.id==='barn'&&<><group position={[-.33,0,.45]}><SafeModel url={MODEL.cow} width={.38} height={.45} animate fallback={<Box position={[0,.15,0]} scale={[.25,.3,.3]} color="#f9f5e6"/>}/></group><group position={[.35,0,.45]}><SafeModel url={MODEL.cowVariant} width={.38} height={.45} animate fallback={<Box position={[0,.15,0]} scale={[.25,.3,.3]} color="#f9f5e6"/>}/></group></>}
    {building.id==='sheep'&&<><group position={[-.3,0,.45]}><SafeModel url={MODEL.sheep} width={.34} height={.4} animate fallback={<Box position={[0,.15,0]} scale={[.28,.3,.3]} color="#efede3"/>}/></group><group position={[.3,0,.45]}><SafeModel url={MODEL.sheep} width={.34} height={.4} animate fallback={<Box position={[0,.15,0]} scale={[.28,.3,.3]} color="#efede3"/>}/></group></>}
    {building.id==='coop'&&<group position={[0,0,.5]}>{[-.25,.25].map((x,i)=><group key={i} position={[x,0,0]}><SafeModel url={MODEL.chicken} width={.3} height={.35} animate fallback={<mesh position={[0,.16,0]} castShadow><sphereGeometry args={[.15,10,8]}/><meshStandardMaterial color="#faf3d5"/></mesh>}/></group>)}</group>}
    {(building.id==='bakery'||building.id==='dairy'||building.id==='restaurant'||building.id==='fast_food')&&<ProductionStatus state={bridge.state} workshopKey={`s:${building.id}`} height={info.targetHeight*scale} smoke={building.id==='bakery'||building.id==='dairy'}/>}
    {building.id==='stand'&&<RetailCustomer state={bridge.state}/>}
    <ObjectLabel name={STRUCTURES[building.id].name} height={info.targetHeight*scale+.5} detail={`Lv. ${building.level || 1}`}/>
  </group>;
}
function Crops({state,bridge}:{state:GameState;bridge:SceneBridge}) {return <>{state.plots.map(p=>{const preview=bridge.selection?.kind==='plot' && bridge.selection.id===p.id ? bridge.preview : null; return <group key={p.id} userData={{farmTarget:{kind:'plot',id:p.id}}} position={[preview?.x ?? p.x,preview ? .2 : 0,preview?.y ?? p.y]}><Box position={[0,.08,0]} scale={[.96,.16,.96]} color={p.unlocked?(p.watered?'#785137':'#aa794d'):'#a1ba77'}/>{p.crop&&<Crop plot={p}/>}</group>})}</>}
const CROP_MODELS:Record<CropId,string>={carrot:MODEL.cropCarrot,corn:MODEL.cropCorn,sunflower:MODEL.cropSunflower,strawberry:MODEL.cropStrawberry,watermelon:MODEL.cropWatermelon};
function Crop({plot}:{plot:GameState['plots'][number]}) {
  const ref=useRef<THREE.Group>(null),fruit=useRef<THREE.Group>(null);
  useFrame(({clock})=>{if(!plot.crop)return;const now=Date.now();const elapsed=Math.max(0,(now-(plot.plantedAt||now))/1000);const t=Math.min(1,elapsed/(CROPS[plot.crop].grow/(plot.watered?2:1)));if(ref.current){ref.current.scale.setScalar(.3+.7*t);ref.current.rotation.z=cropSway(clock.elapsedTime,plot.id);}if(fruit.current)fruit.current.visible=statusOf(plot,now)==='ready';});
  if(!plot.crop)return null;
  const crop=plot.crop,fruitModel=crop==='strawberry'?MODEL.fruitStrawberry:crop==='watermelon'?MODEL.fruitWatermelon:null;
  return <group ref={ref} position={[0,.18,0]}>
    <SafeModel url={CROP_MODELS[crop]} width={.9} height={1.0625} fallback={<mesh position={[0,.27,0]} castShadow><sphereGeometry args={[.22,10,8]}/><meshStandardMaterial color={CROPS[crop].color}/></mesh>}/>
    {fruitModel&&<group ref={fruit} visible={false} position={[0,.58,0]}><SafeModel url={fruitModel} width={crop==='watermelon'?.43:.34} height={.38} fallback={null}/></group>}
    <CropSparkles plot={plot}/>
  </group>;
}
function FarmerFallback(){return <><Box position={[0,.38,0]} scale={[.35,.5,.25]} color="#5680a1"/><mesh position={[0,.78,0]}><sphereGeometry args={[.2,12,10]}/><meshStandardMaterial color="#f1bc83"/></mesh></>}
function Farmer({bridge}:{bridge:SceneBridge}) {
  const ref=useRef<THREE.Group>(null),moving=useRef(false);
  useFrame((_,dt)=>{const p=bridge.player;let tx=p.tx,ty=p.ty;if((p.x < -2 && p.tx >= 0)||(p.x >= 0 && p.tx < -2)){const row=crossingRow(bridge.state,p.y,p.ty);if(row===null){tx=p.x;ty=p.y;}else if(Math.abs(p.y-row)>.2){tx=p.x;ty=row;}else {tx=p.tx< -2?-3:.5;ty=row;}}const dx=tx-p.x,dy=ty-p.y;moving.current=Math.hypot(dx,dy)>.05;p.x+=dx*Math.min(1,dt*3*bridge.state.speedLevel);p.y+=dy*Math.min(1,dt*3*bridge.state.speedLevel);if(ref.current){ref.current.position.set(p.x,southRoadBridgeHeight(p.x,p.y),p.y);if(moving.current)ref.current.rotation.y=Math.atan2(dx,dy);}});
  return <group ref={ref}><SafeModel url={MODEL.farmer} width={.55} height={1.05} animate motion={moving} fallback={<FarmerFallback/>}/></group>;
}
function HiredWorker({bridge,role}:{bridge:SceneBridge;role:'farm'|'livestock'}) {
  const ref=useRef<THREE.Group>(null),moving=useRef(false),position=useRef(new THREE.Vector3(role==='farm'?2:5,0,role==='farm'?3:5));
  useFrame(({clock},dt)=>{const state=bridge.state;const candidates=role==='farm'?state.plots:state.structures;let count=0;for(const item of candidates)if(item.unlocked&&(role==='farm'||item.id==='coop'||item.id==='barn'||item.id==='sheep'))count++;let index=count?Math.floor(clock.elapsedTime/8)%count:-1,tx=(role==='farm'?2:5)+.7,tz=(role==='farm'?3:5)+.7;for(const item of candidates){if(item.unlocked&&(role==='farm'||item.id==='coop'||item.id==='barn'||item.id==='sheep')&&index--===0){tx=item.x+.7;tz=item.y+.7;break;}}if((position.current.x < -2 && tx >= 0)||(position.current.x >= 0 && tx < -2)){const row=crossingRow(state,position.current.z,tz);if(row===null){tx=position.current.x;tz=position.current.z;}else if(Math.abs(position.current.z-row)>.2){tx=position.current.x;tz=row;}else{tx=tx < -2?-3:.5;tz=row;}}const dx=tx-position.current.x,dy=tz-position.current.z;moving.current=Math.hypot(dx,dy)>.12;const step=Math.min(1,dt*1.4*state.speedLevel);position.current.x+=dx*step;position.current.z+=dy*step;if(ref.current){ref.current.position.copy(position.current);ref.current.position.y=southRoadBridgeHeight(position.current.x,position.current.z);if(moving.current)ref.current.rotation.y=Math.atan2(dx,dy);}});
  return <group ref={ref}><SafeModel url={MODEL.farmer} width={.55} height={1.05} animate motion={moving} fallback={<FarmerFallback/>}/></group>;
}
function SmartHelper({bridge}:{bridge:SceneBridge}) {
  const group=useRef<THREE.Group>(null),effect=useRef<THREE.Mesh>(null),moving=useRef(false);
  const position=useRef({x:2,y:3}),lastEffect=useRef(-10),nextAction=useRef(0);
  useFrame(({clock},dt)=>{
    const now=Date.now(),state=bridge.state;if(!group.current)return;
    group.current.visible=helperActive(state,now);if(!group.current.visible||!bridge.helperEnabled){moving.current=false;return;}
    const target=selectHelperTarget(state,position.current,now);
    if(!target){moving.current=false;}else{
      let tx=target.plot.x,ty=target.plot.y;
      if((position.current.x < -2&&tx>=0)||(position.current.x>=0&&tx < -2)){
        const row=crossingRow(state,position.current.y,ty);
        if(row===null){moving.current=false;return;}
        if(Math.abs(position.current.y-row)>.15){tx=position.current.x;ty=row;}else{tx=tx < -2?-3:.5;ty=row;}
      }
      const dx=tx-position.current.x,dy=ty-position.current.y,distance=Math.hypot(dx,dy);
      moving.current=distance>.12;
      if(moving.current){const step=Math.min(distance,Math.min(dt,.1)*2);position.current.x+=dx/distance*step;position.current.y+=dy/distance*step;group.current.rotation.y=Math.atan2(dx,dy);}
      else if(Math.hypot(target.plot.x-position.current.x,target.plot.y-position.current.y)<.18&&clock.elapsedTime>=nextAction.current){
        nextAction.current=clock.elapsedTime+.35;
        if(performHelperWork(state,target,now)){lastEffect.current=clock.elapsedTime;bridge.helperChanged();}
      }
    }
    group.current.position.set(position.current.x,southRoadBridgeHeight(position.current.x,position.current.y),position.current.y);
    if(effect.current){const age=clock.elapsedTime-lastEffect.current;effect.current.visible=age>=0&&age<.6;effect.current.scale.setScalar(.3+Math.max(0,age));}
  });
  return <group ref={group}><SafeModel url={MODEL.farmer} width={.55} height={1.05} animate motion={moving} fallback={<FarmerFallback/>}/><mesh ref={effect} visible={false} rotation={[-Math.PI/2,0,0]} position={[0,.05,0]} raycast={()=>null} userData={{noShadow:true}}><ringGeometry args={[.35,.48,16]}/><meshBasicMaterial color="#ffe888" transparent opacity={.75} depthWrite={false}/></mesh></group>;
}
function SprinklerSpray({x,y,active}:{x:number;y:number;active:boolean}){
  const spray=useRef<THREE.Group>(null);
  useFrame(({clock})=>{if(spray.current&&active)spray.current.rotation.y=clock.elapsedTime*1.8;});
  return <group position={[x,0,y]}><ObjectLabel name="Vòi phun nước" height={1.1}/><mesh position={[0,.3,0]}><cylinderGeometry args={[.08,.12,.6,8]}/><meshStandardMaterial color="#909fa3"/></mesh>{active&&<group ref={spray}>{[0,1,2,3].map(i=><mesh key={i} rotation={[0,i*Math.PI/2,Math.PI/3]} position={[Math.cos(i*Math.PI/2)*.3,.65,Math.sin(i*Math.PI/2)*.3]}><cylinderGeometry args={[.022,.04,.68,5]}/><meshBasicMaterial color="#9ae4f8" transparent opacity={.68} depthWrite={false}/></mesh>)}</group>}</group>;
}
function CameraBridge({bridge}:{bridge:SceneBridge}) {
  const {camera,scene}=useThree();bridge.camera3d=camera;bridge.scene3d=scene;
  const controller=useMemo(()=>new CinematicCameraController(camera as THREE.PerspectiveCamera),[camera]);
  useFrame((_,dt)=>{scene.userData.cameraMode=bridge.cameraMode;scene.userData.cameraFocusDistance=controller.update(dt,bridge.camera,bridge.cameraMode,bridge.player);});
  return null;
}
function World({bridge,dims,preset}:{bridge:SceneBridge;dims:ValleyDimensions;preset:GraphicsPreset}){const {state}=bridge;const config=GRAPHICS_PRESETS[preset];const corners=getFenceCorners(state),fenceTrims=getFenceTrims(state,corners);const weather=Math.floor(Date.now()/180000)%3;return <><color attach="background" args={['#c6e5ec']}/><AtmosphereScene preset={preset}/><River dims={dims} segments={config.waterSegments} bridgeRow={state.unlockedZones.includes('west_bank')?4:state.bridges[0]?.y}/><SouthCreek/><CreekBanks/><SouthernRoads/><BoundaryFences state={state}/><StreetLights/>{(state.unlockedZones.includes('west_bank')||state.bridges.length>0)&&<StoneRoad row={state.unlockedZones.includes('west_bank')?4:state.bridges[0].y}/>} <><SouthernRoadBridge/><StoneRoad row={SOUTH_ROAD_BRIDGE_Z}/></>{bridge.arranging && <PlacementGrid bridge={bridge}/ >}{bridge.arranging&&bridge.batchCells?.map((cell,i)=><mesh key={i} position={[cell.x,.3,cell.y]} rotation={[-Math.PI/2,0,0]} renderOrder={5}><planeGeometry args={[.96,.96]}/><meshBasicMaterial color={cell.selected?'#ffdc40':cell.valid?'#38e477':'#f04444'} transparent opacity={.6} depthWrite={false}/></mesh>)}{bridge.arranging && bridge.preview && <FootprintPreview bridge={bridge}/>}{bridge.arranging && bridge.previewModel && <ModelPlacementPreview bridge={bridge}/>}{(Object.entries(ZONES) as [keyof typeof ZONES, typeof ZONES[keyof typeof ZONES]][]).filter(([id])=>id!=='center').map(([id,z])=><group key={id}>{!state.unlockedZones.includes(id)&&<><mesh position={[id==='south_meadow'||id==='north_highlands'?-.5:z.x,.04,z.y]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={id==='west_meadow'||id==='west_bank'||id==='east_hills'?[8,27]:id==='south_meadow'||id==='north_highlands'?[36,5]:[10,9]}/><meshStandardMaterial color="#cbd3b5" transparent opacity={.65}/></mesh><group position={[z.x,0,z.y]} userData={{farmTarget:{kind:'zone',id}}}><Box position={[0,.9,0]} scale={[.15,1.8,.15]} color="#80532f"/><Box position={[0,1.7,0]} scale={[2.8,1,.2]} color="#a96f3e"/><ZoneSignText name={z.name} level={z.level} cost={z.cost}/></group></>}</group>)}{state.unlockedZones.includes('west_bank')&&<BridgeModel y={4} kind="wood"/>}{state.bridges.map(item=><BridgeModel key={item.id} y={item.y} kind={item.kind}/>)}{state.unlockedZones.includes('south_dock')&&<group position={[-.4,0,14]}><SafeModel url={MODEL.docks} width={2.5} height={1.2} fallback={<Box position={[0,.12,0]} scale={[2,.24,2]} color="#ae7949"/>}/><ObjectLabel name="Bến thuyền" height={1.5}/></group>}{state.obstacles.map(o=><group key={o.id} position={[o.x,0,o.y]} userData={{farmTarget:{kind:'obstacle',id:o.id}}}>{o.kind==='tree_wild'?<Tree x={0} z={0}/>:o.kind==='rock'?<SafeModel url="/models/rock-medium.glb" width={.85} height={.65} fallback={<Box position={[0,.25,0]} scale={[.7,.5,.7]} color="#8e9693"/>}/>:<GrassCluster/>}</group>)}{state.decorations.map(d=>{const preview=bridge.selection?.kind==='decoration'&&bridge.selection.id===d.id?bridge.preview:null;const trim=preview?undefined:fenceTrims.get(d.id);return <group key={d.id} userData={{farmTarget:{kind:'decoration',id:d.id}}} position={[preview?.x??d.x,preview?.y===undefined?0:.2,preview?.y??d.y]} rotation={[0,d.rotation*Math.PI/2,0]}>{d.kind==='path'?<SafeModel url={MODEL.straightPath} width={.98} height={.2} fallback={<Box position={[0,.05,0]} scale={[.9,.1,.9]} color="#c3ae8a"/>}/>:<group position={[trim?.offset??0,0,0]} scale={[trim?.scale??1,2.2,1]}><SafeModel url={MODEL.fence} width={.98} height={.25} fallback={<Box position={[0,.16,0]} scale={[.9,.32,.12]} color="#a97542"/>}/></group>}</group>})}<FenceConnections corners={corners}/>{state.sprinklers.map(v=><SprinklerSpray key={v.id} x={v.x} y={v.y} active={state.weather.effects}/>)}{state.boatOrder&&<VipBoat/>}{state.weather.effects&&weather===1&&<group>{Array.from({length:Math.round(120*config.particleDensity)},(_,i)=><mesh key={i} position={[(i*37%24)-10,1+(i*17%40)/10,(i*29%24)-8]} rotation={[0,0,.2]}><boxGeometry args={[.025,.35,.025]}/><meshBasicMaterial color="#b5ddf4" transparent opacity={.5}/></mesh>)}</group>}<Crops state={state} bridge={bridge}/>{state.modelDecorations.filter(item=>!isTownInstanced(item,bridge)).map(item=><CatalogModel key={item.id} item={item} bridge={bridge}/>)}<TownDecorations bridge={bridge}/>{state.houses.map(h=><HouseModel key={h.id} house={h} bridge={bridge}/>)}{state.structures.filter(s=>s.unlocked).map(s=><Building key={s.id} building={s} bridge={bridge}/>)}<group position={[.2,0,4.6]} userData={{farmTarget:{kind:'well',id:'well'}}}><ObjectLabel name="Giếng nước" height={1.6} detail={`Lv. ${state.buildingLevels.well}`}/><WaterFacilityModel kind="well"/></group>{state.waterFacilities.map(item=>{const preview=bridge.selection?.kind==='waterFacility'&&bridge.selection.id===item.id?bridge.preview:null;return <group key={item.id} position={[(preview?.x??item.x)+.5,preview?.y===undefined?0:.2,(preview?.y??item.y)+.5]} userData={{farmTarget:{kind:'waterFacility',id:item.id}}}><ObjectLabel name={item.kind==='well'?'Giếng nước nhỏ':'Bồn chứa nước lớn'} height={MODEL_CATALOG[WATER_MODEL_KINDS[item.kind]].targetHeight+.35}/><WaterFacilityModel kind={item.kind}/></group>})}<Farmer bridge={bridge}/>{state.helper&&<SmartHelper bridge={bridge}/ >}{state.level>=5 && state.workers.includes('farm')&&<HiredWorker bridge={bridge} role="farm"/>}{state.level>=5 && state.workers.includes('livestock')&&<HiredWorker bridge={bridge} role="livestock"/>}<AlpineRidge dims={dims} preset={preset}/><TownSigns bridge={bridge}/><MountainTrain state={state}/><TrafficScene state={state} preset={preset}/><TouristsScene key={preset} state={state} preset={preset}/><LivingActors key={preset} preset={preset}/><CameraBridge bridge={bridge}/></>}
export function FarmScene({bridge}:{bridge:SceneBridge}) {const preset=useGraphicsPreset();const dims=useMemo(()=>({...BASE_VALLEY_DIMS,segments:GRAPHICS_PRESETS[preset].terrainSegments}),[preset]);return <Canvas shadows dpr={[1, 2]} gl={{antialias:true}} camera={{position:[0,60,75],fov:36,near:.1,far:2500}} onCreated={({camera,gl})=>{camera.lookAt(3,0,3);gl.localClippingEnabled=true;gl.shadowMap.type=THREE.PCFSoftShadowMap;gl.outputColorSpace=THREE.SRGBColorSpace;gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.08}}><World bridge={bridge} dims={dims} preset={preset}/><CinematicScene preset={preset}/></Canvas>}
export { statusOf };

