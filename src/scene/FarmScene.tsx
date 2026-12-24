import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { MapControls, useGLTF } from '@react-three/drei';
import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { tr } from '../i18n';
import type { BridgeKind, CropId, GameState, House, ModelDecoration, Structure } from '../state';
import { CROPS, STRUCTURES, ZONES, HOUSE_TYPES, statusOf } from '../state';
import { bridgeStatus, cellStatus, crossingRow, zoneAt, type Selection } from '../placement';
import { MODEL_CATALOG, type ModelCatalogItem } from '../modelCatalog';

export interface SceneBridge { state: GameState; player: {x:number;y:number;tx:number;ty:number}; camera: {x:number;y:number;zoom:number}; arranging:boolean; bridgeMode:BridgeKind|null; selection:Selection|null; preview:{x:number;y:number}|null; camera3d?:THREE.Camera; scene3d?:THREE.Scene; }
function PlacementGrid({bridge}:{bridge:SceneBridge}) { return <group>{bridge.bridgeMode ? Array.from({length:37},(_,i)=>{const y=i-14,status=bridgeStatus(bridge.state,-1,y,bridge.bridgeMode!);return <mesh key={y} position={[-1.5,.24,y]} rotation={[-Math.PI/2,0,0]} renderOrder={2}><planeGeometry args={[1.8,.88]}/><meshBasicMaterial color={status==='free'?'#50e385':status==='locked'?'#f6c34f':'#ed655c'} transparent opacity={.55} depthWrite={false}/></mesh>}) : Array.from({length:36*37},(_,i)=>{const x=i%36-18,y=Math.floor(i/36)-14,zone=zoneAt(x,y);if(!zone||!bridge.state.unlockedZones.includes(zone))return null;const status=cellStatus(bridge.state,x,y,bridge.selection),hover=bridge.preview?.x===x&&bridge.preview.y===y;return <mesh key={i} position={[x,.2,y]} rotation={[-Math.PI/2,0,0]} renderOrder={2}><planeGeometry args={[hover?.99:.88,hover?.99:.88]}/><meshBasicMaterial color={status==='free'?'#50e385':'#ed655c'} transparent opacity={hover?.85:.25} depthWrite={false}/></mesh>})}</group> }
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
function ObjectLabel({name,height=1.5,detail}:{name:string;height?:number;detail?:string}) {
  const texture=useLabelTexture(name,detail);
  return <sprite position={[0,height,0]} scale={[2.25,.56,1]} raycast={()=>null} renderOrder={3}><spriteMaterial map={texture} transparent depthWrite={false} depthTest={false}/></sprite>;
}
function ZoneSignText({name,level,cost}:{name:string;level:number;cost:number}) {
  const texture=useLabelTexture(name,`LV. ${level} · $${cost}`,true);
  return <mesh position={[0,1.7,.106]}><planeGeometry args={[2.6,.88]}/><meshBasicMaterial map={texture} transparent toneMapped={false}/></mesh>;
}
function Tree({x,z}:{x:number;z:number}) {return <group position={[x,0,z]}><SafeModel url={MODEL.pine} width={1.25} height={2} fallback={<mesh position={[0,1,0]} castShadow><coneGeometry args={[.6,2,7]}/><meshStandardMaterial color="#426b47"/></mesh>}/></group>}
const MODEL = {
  house:'/models/town-house.glb', stable:'/models/fantasy-stable.glb', sheep:'/models/sheep.glb',
  farm:'/models/farm.glb', cow:'/models/cow.glb', openBarn:'/models/open-barn.glb',
  barn:'/models/barn.glb', cowVariant:'/models/cow-variant.glb', mountains:'/models/mountains.glb', hotel:'/models/hotel.glb', farmer:'/models/farmer.glb', pine:'/models/pine.glb', market:'/models/market.glb', woodBridge:'/models/wood-bridge.glb', wideDock:'/models/wide-dock.glb', well:'/models/well.glb', waterTank:'/models/water-tank.glb', factory:'/models/processing-factory.glb', milkCarton:'/models/milk-carton.glb', bakeryProduct:'/models/bakery-product.glb', sailShip:'/models/sail-ship.glb', docks:'/models/docks.glb', chicken:'/models/chicken.glb', cropCarrot:'/models/crop-carrot.glb', cropCorn:'/models/crop-corn.glb', cropSunflower:'/models/crop-sunflower.glb', cropStrawberry:'/models/crop-strawberry.glb', cropWatermelon:'/models/crop-watermelon.glb', fruitStrawberry:'/models/fruit-strawberry.glb', fruitWatermelon:'/models/fruit-watermelon.glb', houseLarge:'/models/house-large.glb', houseSmall:'/models/house-small.glb', houseWooden:'/models/house-wooden.glb', restaurant:'/models/restaurant.glb', restaurantFood:'/models/restaurant-food.glb', straightPath:'/models/path-straight.glb', fence:'/models/fence.glb', fastFood:'/models/fast-food-stall.glb'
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
    object.traverse(child=>{if((child as THREE.Mesh).isMesh){child.castShadow=true;child.receiveShadow=true;}});
    object.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(object), size=bounds.getSize(new THREE.Vector3()), center=bounds.getCenter(new THREE.Vector3());
    const factor=Math.min(width/Math.max(size.x,size.z,0.001),height/Math.max(size.y,0.001));
    return {object,factor,offset:new THREE.Vector3(-center.x*factor,-bounds.min.y*factor,-center.z*factor)};
  },[gltf.scene,width,height]);
  const mixer=useMemo(()=>animate && gltf.animations.length ? new THREE.AnimationMixer(model.object) : null,[animate,gltf.animations,model.object]);
  const currentAction=useRef<THREE.AnimationAction|null>(null);
  useEffect(()=>{if(!mixer)return;const clip=gltf.animations.find(item=>/\|idle$/i.test(item.name))||gltf.animations.find(item=>/idle/i.test(item.name))||gltf.animations[0];currentAction.current=mixer.clipAction(clip);currentAction.current.play();return ()=>{mixer.stopAllAction();mixer.uncacheRoot(model.object);currentAction.current=null;};},[mixer,gltf.animations,model.object]);
  useFrame((_,dt)=>{if(!mixer)return;if(motion){const clip=motion.current?gltf.animations.find(item=>/\|walk$/i.test(item.name)):gltf.animations.find(item=>/\|idle$/i.test(item.name));if(clip){const action=mixer.clipAction(clip);if(action!==currentAction.current){currentAction.current?.fadeOut(.2);action.reset().fadeIn(.2).play();currentAction.current=action;}}}mixer.update(dt);});
  return <group position={model.offset} scale={model.factor}><primitive object={model.object}/></group>;
}
function SafeModel({url,width,height,animate=false,motion,fallback}:{url:string;width:number;height:number;animate?:boolean;motion?:{current:boolean};fallback:ReactNode}) {
  return <ModelErrorBoundary key={url} fallback={fallback}><Suspense fallback={fallback}><GLBModel url={url} width={width} height={height} animate={animate} motion={motion}/></Suspense></ModelErrorBoundary>;
}
function VipBoat() {
  const ref=useRef<THREE.Group>(null);
  useFrame(({clock})=>{if(ref.current)ref.current.position.y=-.02+Math.sin(clock.elapsedTime*1.2)*.025;});
  return <group ref={ref} position={[-1.85,-.02,14]}><ObjectLabel name="Thuyền VIP" height={2}/><SafeModel url={MODEL.sailShip} width={2.5} height={1.8} fallback={<><Box position={[0,.15,0]} scale={[.65,.3,2.1]} color="#96613b"/><Box position={[0,.8,0]} scale={[.08,1.4,.08]} color="#74482f"/></>}/></group>;
}
function WaterFacilityModel({kind}:{kind:'well'|'water_tank'}) {
 return <SafeModel url={kind==='well'?MODEL.well:MODEL.waterTank} width={kind==='well'?1:1.2} height={kind==='well'?1.35:1.8} fallback={<mesh position={[0,.35,0]}><cylinderGeometry args={[.35,.4,.7,12]}/><meshStandardMaterial color={kind==='well'?'#af9a79':'#9a7652'}/></mesh>}/>;
}
function BridgeModel({y,kind,label=true}:{y:number;kind:BridgeKind;label?:boolean}) {
  return <group position={[-1.5,0,y]}><group scale={[1,1,kind==='wide'?1.8:.6]}><group rotation={[0,kind==='wood'?Math.PI/2:0,0]}><SafeModel url={kind==='wide'?MODEL.woodBridge:MODEL.wideDock} width={3.2} height={1.4} fallback={<Box position={[0,.12,0]} scale={[3,.24,kind==='wide'?1.2:2]} color="#ae7949"/>}/></group></group>{label&&<ObjectLabel name={kind==='wide'?'Cầu đường lớn':'Cầu gỗ'} height={1.5}/>}</group>;
}
// Mountains and chalets are scenery and stay outside the playable cells.
function AlpineRidge() {
  const cliffs: [number, number, number, number][] = [[-19,-20,9,7],[-12,-21,10,7],[-4,-21,12,7],[5,-21,10,7],[14,-20,10,7],[-24,-5,10,7],[24,-3,10,7]];
  return <group>
    {cliffs.map(([x,z,height,radius],i)=><group key={i} position={[x,0,z]}><SafeModel url={MODEL.mountains} width={radius*2} height={height} fallback={<mesh position={[0,height/2,0]}><coneGeometry args={[radius,height,5]}/><meshStandardMaterial color="#9ba8a0"/></mesh>}/></group>)}
    <Waterfall x={-19} z={-17} height={7}/><Waterfall x={14} z={-17} height={6}/>
    {[[-21,-10],[-21,-5],[-21,2],[-21,9],[-21,18],[21,-10],[21,-4],[21,4],[21,10],[21,18]].map(([x,z],i)=><AlpinePine key={i} x={x} z={z} size={i%3===0?1.3:1}/>)}
    <Chalet x={21} z={-14}/><Chalet x={-21} z={-14}/>
  </group>;
}
function AlpinePine({x,z,size}:{x:number;z:number;size:number}) {return <group position={[x,0,z]} scale={size}><SafeModel url={MODEL.pine} width={1.4} height={2.5} fallback={<mesh position={[0,1,0]}><coneGeometry args={[.6,2,7]}/><meshStandardMaterial color="#355d46"/></mesh>}/></group>}
function Waterfall({x,z,height}:{x:number;z:number;height:number}) {const flow=useRef<THREE.Mesh>(null);useFrame(({clock})=>{if(flow.current){const material=flow.current.material as THREE.MeshStandardMaterial;material.opacity=.68+Math.sin(clock.elapsedTime*2)*.08;}});return <group position={[x,0,z]}><mesh ref={flow} position={[0,height/2,.7]}><boxGeometry args={[.42,height,.08]}/><meshStandardMaterial color="#e4f9ff" transparent opacity={.7} emissive="#80bad0" emissiveIntensity={.22}/></mesh><mesh position={[0,.15,.9]}><sphereGeometry args={[.75,12,8]}/><meshStandardMaterial color="#d9f7f6" transparent opacity={.35} depthWrite={false}/></mesh></group>}
function Chalet({x,z}:{x:number;z:number}) {return <group position={[x,0,z]}><SafeModel url={MODEL.house} width={1.5} height={1.8} fallback={<Box position={[0,.55,0]} scale={[1.2,1.1,1]} color="#e8dfca"/>}/></group>}
function ProductMarker({kind}:{kind:'bakery'|'dairy'|'restaurant'}) {
  const ref=useRef<THREE.Group>(null);
  useFrame(({clock})=>{if(ref.current)ref.current.position.y=1.85+Math.sin(clock.elapsedTime*1.8)*.06;});
  return <group ref={ref} position={[0,1.85,0]}><SafeModel url={kind==='bakery'?MODEL.bakeryProduct:kind==='dairy'?MODEL.milkCarton:MODEL.restaurantFood} width={.5} height={.48} fallback={<Box position={[0,.2,0]} scale={[.35,.4,.3]} color={kind==='bakery'?'#d79b58':'#f8f4e5'}/>}/></group>;
}
function CatalogModel({item,bridge}:{item:ModelDecoration;bridge:SceneBridge}) {
  const info:ModelCatalogItem=MODEL_CATALOG[item.kind];
  const preview=bridge.selection?.kind==='modelDecoration'&&bridge.selection.id===item.id?bridge.preview:null;
  return <group userData={{farmTarget:{kind:'modelDecoration',id:item.id}}} rotation={[0,item.rotation*Math.PI/2,0]} position={[preview?.x??item.x,preview?.y===undefined?0:.2,preview?.y??item.y]}>
    <group scale={[1,info.scaleY??1,1]}><SafeModel url={`/models/${info.file}`} width={info.width} height={info.height} animate={info.animate} fallback={<Box position={[0,.3,0]} scale={[.5,.6,.5]} color="#c48a65"/>}/></group>
    {info.group==='buildings'&&<ObjectLabel name={info.name} height={info.height+.35}/>}
  </group>;
}
function HouseModel({house,bridge}:{house:House;bridge:SceneBridge}) {
  const urls:Record<House['kind'],string>={large:MODEL.houseLarge,small:MODEL.houseSmall,wooden:MODEL.houseWooden};
  const preview=bridge.selection?.kind==='house'&&bridge.selection.id===house.id?bridge.preview:null;
  return <group userData={{farmTarget:{kind:'house',id:house.id}}} rotation={[0,house.rotation*Math.PI/2,0]} position={[preview?.x??house.x,preview?.y===undefined?0:.2,preview?.y??house.y]}>
    <SafeModel url={urls[house.kind]} width={house.kind==='large'?1.45:1.2} height={house.kind==='large'?1.8:1.35} fallback={<Box position={[0,.55,0]} scale={[1.1,1.1,1]} color="#c48a65"/>}/>
    <ObjectLabel name={HOUSE_TYPES[house.kind].name} height={house.kind==='large'?2.1:1.7}/>
  </group>;
}
function Building({building,bridge}:{building:Structure;bridge:SceneBridge}) {
  const preview=bridge.selection?.kind==='structure' && bridge.selection.id===building.id ? bridge.preview : null;
  const pen=['coop','barn','sheep'].includes(building.id);
  const urls: Record<Structure['id'],string>={coop:MODEL.barn,barn:MODEL.openBarn,sheep:MODEL.stable,bakery:MODEL.factory,dairy:MODEL.factory,stand:MODEL.market,hostel:MODEL.hotel,restaurant:MODEL.restaurant,fast_food:MODEL.fastFood};
  const fallback=<Box position={[0,.55,0]} scale={[1.15,1.1,1]} color="#c48a65"/>;
  return <group userData={{farmTarget:{kind:'structure',id:building.id}}} rotation={[0,(building.rotation||0)*Math.PI/2,0]} position={[preview?.x ?? building.x,preview?.y===undefined?0:.2,preview?.y ?? building.y]}>
    <SafeModel url={urls[building.id]} width={building.id==='hostel'?3.25:pen?1.45:1.25} height={building.id==='hostel'?1.15:pen?1.25:1.7} fallback={fallback}/>
    {building.id==='barn'&&<><group position={[-.33,0,.45]}><SafeModel url={MODEL.cow} width={.38} height={.45} animate fallback={<Box position={[0,.15,0]} scale={[.25,.3,.3]} color="#f9f5e6"/>}/></group><group position={[.35,0,.45]}><SafeModel url={MODEL.cowVariant} width={.38} height={.45} animate fallback={<Box position={[0,.15,0]} scale={[.25,.3,.3]} color="#f9f5e6"/>}/></group></>}
    {building.id==='sheep'&&<><group position={[-.3,0,.45]}><SafeModel url={MODEL.sheep} width={.34} height={.4} animate fallback={<Box position={[0,.15,0]} scale={[.28,.3,.3]} color="#efede3"/>}/></group><group position={[.3,0,.45]}><SafeModel url={MODEL.sheep} width={.34} height={.4} animate fallback={<Box position={[0,.15,0]} scale={[.28,.3,.3]} color="#efede3"/>}/></group></>}
    {building.id==='coop'&&<group position={[0,0,.5]}>{[-.25,.25].map((x,i)=><group key={i} position={[x,0,0]}><SafeModel url={MODEL.chicken} width={.3} height={.35} animate fallback={<mesh position={[0,.16,0]} castShadow><sphereGeometry args={[.15,10,8]}/><meshStandardMaterial color="#faf3d5"/></mesh>}/></group>)}</group>}
    {(building.id==='bakery'||building.id==='dairy'||building.id==='restaurant')&&<ProductMarker kind={building.id}/>}
    <ObjectLabel name={STRUCTURES[building.id].name} height={building.id==='bakery'||building.id==='dairy'||building.id==='restaurant'?2.7:pen?1.6:2} detail={`Lv. ${building.level || 1}`}/>
  </group>;
}
function Crops({state,bridge}:{state:GameState;bridge:SceneBridge}) {return <>{state.plots.map(p=>{const preview=bridge.selection?.kind==='plot' && bridge.selection.id===p.id ? bridge.preview : null; return <group key={p.id} userData={{farmTarget:{kind:'plot',id:p.id}}} position={[preview?.x ?? p.x,preview ? .2 : 0,preview?.y ?? p.y]}><Box position={[0,.08,0]} scale={[.86,.16,.86]} color={p.unlocked?(p.watered?'#785137':'#aa794d'):'#a1ba77'}/>{p.crop&&<Crop plot={p}/>}</group>})}</>}
const CROP_MODELS:Record<CropId,string>={carrot:MODEL.cropCarrot,corn:MODEL.cropCorn,sunflower:MODEL.cropSunflower,strawberry:MODEL.cropStrawberry,watermelon:MODEL.cropWatermelon};
function Crop({plot}:{plot:GameState['plots'][number]}) {
  const ref=useRef<THREE.Group>(null),fruit=useRef<THREE.Group>(null);
  useFrame(()=>{if(!plot.crop)return;const now=Date.now();const elapsed=Math.max(0,(now-(plot.plantedAt||now))/1000);const t=Math.min(1,elapsed/(CROPS[plot.crop].grow/(plot.watered?2:1)));ref.current?.scale.setScalar(.3+.7*t);if(fruit.current)fruit.current.visible=statusOf(plot,now)==='ready';});
  if(!plot.crop)return null;
  const crop=plot.crop,fruitModel=crop==='strawberry'?MODEL.fruitStrawberry:crop==='watermelon'?MODEL.fruitWatermelon:null;
  return <group ref={ref} position={[0,.18,0]}>
    <SafeModel url={CROP_MODELS[crop]} width={.72} height={.85} fallback={<mesh position={[0,.27,0]} castShadow><sphereGeometry args={[.22,10,8]}/><meshStandardMaterial color={CROPS[crop].color}/></mesh>}/>
    {fruitModel&&<group ref={fruit} visible={false} position={[0,.58,0]}><SafeModel url={fruitModel} width={crop==='watermelon'?.43:.34} height={.38} fallback={null}/></group>}
  </group>;
}
function FarmerFallback(){return <><Box position={[0,.38,0]} scale={[.35,.5,.25]} color="#5680a1"/><mesh position={[0,.78,0]}><sphereGeometry args={[.2,12,10]}/><meshStandardMaterial color="#f1bc83"/></mesh></>}
function Farmer({bridge}:{bridge:SceneBridge}) {
  const ref=useRef<THREE.Group>(null),moving=useRef(false);
  useFrame((_,dt)=>{const p=bridge.player;let tx=p.tx,ty=p.ty;if((p.x < -2 && p.tx >= 0)||(p.x >= 0 && p.tx < -2)){const row=crossingRow(bridge.state,p.y,p.ty);if(row===null){tx=p.x;ty=p.y;}else if(Math.abs(p.y-row)>.2){tx=p.x;ty=row;}else {tx=p.tx< -2?-3:.5;ty=row;}}const dx=tx-p.x,dy=ty-p.y;moving.current=Math.hypot(dx,dy)>.05;p.x+=dx*Math.min(1,dt*3*bridge.state.speedLevel);p.y+=dy*Math.min(1,dt*3*bridge.state.speedLevel);if(ref.current){ref.current.position.set(p.x,0,p.y);if(moving.current)ref.current.rotation.y=Math.atan2(dx,dy);}});
  return <group ref={ref}><SafeModel url={MODEL.farmer} width={.55} height={1.05} animate motion={moving} fallback={<FarmerFallback/>}/></group>;
}
function HiredWorker({bridge,role}:{bridge:SceneBridge;role:'farm'|'livestock'}) {
  const ref=useRef<THREE.Group>(null),moving=useRef(false),position=useRef(new THREE.Vector3(role==='farm'?2:5,0,role==='farm'?3:5));
  useFrame(({clock},dt)=>{const state=bridge.state;const targets=role==='farm'?state.plots.filter(p=>p.unlocked).map(p=>({x:p.x,y:p.y})):state.structures.filter(s=>s.unlocked&&['coop','barn','sheep'].includes(s.id)).map(s=>({x:s.x,y:s.y}));const target=targets.length?targets[Math.floor(clock.elapsedTime/8)%targets.length]:{x:role==='farm'?2:5,y:role==='farm'?3:5};let tx=target.x+.7,tz=target.y+.7;if((position.current.x < -2 && tx >= 0)||(position.current.x >= 0 && tx < -2)){const row=crossingRow(state,position.current.z,tz);if(row===null){tx=position.current.x;tz=position.current.z;}else if(Math.abs(position.current.z-row)>.2){tx=position.current.x;tz=row;}else{tx=tx < -2?-3:.5;tz=row;}}const dx=tx-position.current.x,dy=tz-position.current.z;moving.current=Math.hypot(dx,dy)>.12;const step=Math.min(1,dt*1.4*state.speedLevel);position.current.x+=dx*step;position.current.z+=dy*step;if(ref.current){ref.current.position.copy(position.current);if(moving.current)ref.current.rotation.y=Math.atan2(dx,dy);}});
  return <group ref={ref}><SafeModel url={MODEL.farmer} width={.55} height={1.05} animate motion={moving} fallback={<FarmerFallback/>}/></group>;
}
function CameraBridge({bridge}:{bridge:SceneBridge}){const {camera,scene}=useThree();const initial=useRef(camera.position.clone());bridge.camera3d=camera;bridge.scene3d=scene;useFrame(()=>{camera.position.copy(initial.current).add(new THREE.Vector3(-bridge.camera.x/42,0,-bridge.camera.y/42)); camera.updateMatrixWorld(); const zoom=bridge.camera.zoom*42;if(camera.zoom!==zoom){camera.zoom=zoom;camera.updateProjectionMatrix()}});return null}
function World({bridge}:{bridge:SceneBridge}){const {state}=bridge;const weather=Math.floor(Date.now()/180000)%3;const night=Math.floor(Date.now()/300000)%2===1;return <><color attach="background" args={['#c6e5ec']}/><fog attach="fog" args={['#d2e6df',28,65]}/><hemisphereLight args={['#d9f4ff','#b9b66d',night&&state.weather.effects?.9:2]}/><directionalLight position={[-8,14,6]} intensity={night&&state.weather.effects?1:2.6} color={state.weather.effects&&weather===2?'#ffaf72':'#ffe0a1'} castShadow shadow-mapSize={[1024,1024]} shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={16} shadow-camera-bottom={-16}/><mesh rotation={[-Math.PI/2,0,0]} position={[0,-.08,4]} receiveShadow><planeGeometry args={[46,45]}/><meshStandardMaterial color="#8ac76b"/></mesh><mesh rotation={[-Math.PI/2,0,0]} position={[-1.5,-.04,4]} receiveShadow><planeGeometry args={[1.4,45]}/><meshStandardMaterial color="#72c2d0"/></mesh>{bridge.arranging && <PlacementGrid bridge={bridge}/ >}{bridge.arranging && bridge.preview && <mesh position={[bridge.bridgeMode?-1.5:bridge.preview.x,.55,bridge.preview.y]}><boxGeometry args={bridge.bridgeMode?[3,1,bridge.bridgeMode==='wide'?2.8:.9]:[.85,1,.85]}/><meshBasicMaterial color={(bridge.bridgeMode?bridgeStatus(state,bridge.preview.x,bridge.preview.y,bridge.bridgeMode):cellStatus(state,bridge.preview.x,bridge.preview.y,bridge.selection))==='free'?'#50e385':'#ed655c'} transparent opacity={.45} depthWrite={false}/></mesh>}{(Object.entries(ZONES) as [keyof typeof ZONES, typeof ZONES[keyof typeof ZONES]][]).filter(([id])=>id!=='center').map(([id,z])=><group key={id}>{!state.unlockedZones.includes(id)&&<><mesh position={[id==='south_meadow'||id==='north_highlands'?-.5:z.x,.04,z.y]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={id==='west_meadow'||id==='west_bank'||id==='east_hills'?[8,27]:id==='south_meadow'||id==='north_highlands'?[36,5]:[10,9]}/><meshStandardMaterial color="#cbd3b5" transparent opacity={.65}/></mesh><group position={[z.x,0,z.y]} userData={{farmTarget:{kind:'zone',id}}}><Box position={[0,.9,0]} scale={[.15,1.8,.15]} color="#80532f"/><Box position={[0,1.7,0]} scale={[2.8,1,.2]} color="#a96f3e"/><ZoneSignText name={z.name} level={z.level} cost={z.cost}/></group></>}</group>)}{state.unlockedZones.includes('west_bank')&&<BridgeModel y={4} kind="wood"/>}{state.bridges.map(item=><BridgeModel key={item.id} y={item.y} kind={item.kind}/>)}{state.unlockedZones.includes('south_dock')&&<group position={[-.4,0,14]}><SafeModel url={MODEL.docks} width={2.5} height={1.2} fallback={<Box position={[0,.12,0]} scale={[2,.24,2]} color="#ae7949"/>}/><ObjectLabel name="Bến thuyền" height={1.5}/></group>}{state.obstacles.map(o=><group key={o.id} position={[o.x,0,o.y]} userData={{farmTarget:{kind:'obstacle',id:o.id}}}>{o.kind==='tree_wild'?<Tree x={0} z={0}/>:<mesh position={[0,.3,0]} castShadow><sphereGeometry args={[o.kind==='rock'?.45:.5,10,8]}/><meshStandardMaterial color={o.kind==='rock'?'#8e9693':'#5c984e'}/></mesh>}</group>)}{state.decorations.map(d=>{const preview=bridge.selection?.kind==='decoration'&&bridge.selection.id===d.id?bridge.preview:null;return <group key={d.id} userData={{farmTarget:{kind:'decoration',id:d.id}}} position={[preview?.x??d.x,preview?.y===undefined?0:.2,preview?.y??d.y]} rotation={[0,d.rotation*Math.PI/2,0]}>{d.kind==='path'?<SafeModel url={MODEL.straightPath} width={.98} height={.2} fallback={<Box position={[0,.05,0]} scale={[.9,.1,.9]} color="#c3ae8a"/>}/>:<group scale={[1,2.2,1]}><SafeModel url={MODEL.fence} width={.98} height={.25} fallback={<Box position={[0,.16,0]} scale={[.9,.32,.12]} color="#a97542"/>}/></group>}</group>})}{state.sprinklers.map(v=><group key={v.id} position={[v.x,0,v.y]}><ObjectLabel name="Vòi phun nước" height={1.1}/><mesh position={[0,.3,0]}><cylinderGeometry args={[.08,.12,.6,8]}/><meshStandardMaterial color="#909fa3"/></mesh>{state.weather.effects&&[0,1,2,3].map(i=><mesh key={i} rotation={[0,i*Math.PI/2,Math.PI/3]} position={[Math.cos(i*Math.PI/2)*.3,.65,Math.sin(i*Math.PI/2)*.3]}><cylinderGeometry args={[.025,.025,.6,5]}/><meshBasicMaterial color="#8ad7f0" transparent opacity={.65}/></mesh>)}</group>)}{state.boatOrder&&<VipBoat/>}{state.weather.effects&&weather===1&&<group>{Array.from({length:120},(_,i)=><mesh key={i} position={[(i*37%24)-10,1+(i*17%40)/10,(i*29%24)-8]} rotation={[0,0,.2]}><boxGeometry args={[.025,.35,.025]}/><meshBasicMaterial color="#b5ddf4" transparent opacity={.5}/></mesh>)}</group>}<Crops state={state} bridge={bridge}/>{state.modelDecorations.map(item=><CatalogModel key={item.id} item={item} bridge={bridge}/>)}{state.houses.map(h=><HouseModel key={h.id} house={h} bridge={bridge}/>)}{state.structures.filter(s=>s.unlocked).map(s=><Building key={s.id} building={s} bridge={bridge}/>)}<group position={[.2,0,4.6]} userData={{farmTarget:{kind:'well',id:'well'}}}><ObjectLabel name="Giếng nước" height={1.6} detail={`Lv. ${state.buildingLevels.well}`}/><WaterFacilityModel kind="well"/></group>{state.waterFacilities.map(item=>{const preview=bridge.selection?.kind==='waterFacility'&&bridge.selection.id===item.id?bridge.preview:null;return <group key={item.id} position={[preview?.x??item.x,preview?.y===undefined?0:.2,preview?.y??item.y]} userData={{farmTarget:{kind:'waterFacility',id:item.id}}}><ObjectLabel name={item.kind==='well'?'Giếng nước nhỏ':'Bồn chứa nước lớn'} height={item.kind==='well'?1.6:2}/><WaterFacilityModel kind={item.kind}/></group>})}<Farmer bridge={bridge}/>{state.level>=5 && state.workers.includes('farm')&&<HiredWorker bridge={bridge} role="farm"/>}{state.level>=5 && state.workers.includes('livestock')&&<HiredWorker bridge={bridge} role="livestock"/>}<AlpineRidge/><CameraBridge bridge={bridge}/><MapControls enableRotate={false} enablePan={false} enableZoom={false}/></>}
export function FarmScene({bridge}:{bridge:SceneBridge}) {return <Canvas shadows dpr={[1, 1.5]} orthographic camera={{position:[14,18,18],zoom:42,near:.1,far:100}} onCreated={({camera,gl})=>{camera.lookAt(3,0,3);gl.shadowMap.type=THREE.PCFSoftShadowMap}}><World bridge={bridge}/></Canvas>}
export { statusOf };

