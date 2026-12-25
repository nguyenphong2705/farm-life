import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { tr } from '../i18n';
import type { CameraState } from '../camera';
import type { BridgeKind, CropId, GameState, House, ModelDecoration, Structure } from '../state';
import { CROPS, STRUCTURES, ZONES, HOUSE_TYPES, statusOf } from '../state';
import { bridgeStatus, cellStatus, crossingRow, getFenceCorners, getFenceTrims, zoneAt, type Selection } from '../placement';
import { MODEL_CATALOG, type ModelCatalogItem } from '../modelCatalog';
import { trainProgress } from '../village';

export interface SceneBridge { state: GameState; player: {x:number;y:number;tx:number;ty:number}; camera: CameraState; arranging:boolean; bridgeMode:BridgeKind|null; selection:Selection|null; preview:{x:number;y:number}|null; batchCells?:{x:number;y:number;valid:boolean;selected?:boolean}[]; camera3d?:THREE.Camera; scene3d?:THREE.Scene; }
function PlacementGrid({bridge}:{bridge:SceneBridge}) { return <group>{bridge.bridgeMode ? Array.from({length:49},(_,i)=>{const y=i-20,status=bridgeStatus(bridge.state,-1,y,bridge.bridgeMode!);return <mesh key={y} position={[-1.5,.24,y]} rotation={[-Math.PI/2,0,0]} renderOrder={2}><planeGeometry args={[1.8,.88]}/><meshBasicMaterial color={status==='free'?'#50e385':status==='locked'?'#f6c34f':'#ed655c'} transparent opacity={.55} depthWrite={false}/></mesh>}) : Array.from({length:48*49},(_,i)=>{const x=i%48-24,y=Math.floor(i/48)-20,zone=zoneAt(x,y);if(!zone||!bridge.state.unlockedZones.includes(zone))return null;const status=cellStatus(bridge.state,x,y,bridge.selection),hover=bridge.preview?.x===x&&bridge.preview.y===y;return <mesh key={i} position={[x,.2,y]} rotation={[-Math.PI/2,0,0]} renderOrder={2}><planeGeometry args={[hover?.99:.88,hover?.99:.88]}/><meshBasicMaterial color={status==='free'?'#50e385':'#ed655c'} transparent opacity={hover?.85:.25} depthWrite={false}/></mesh>})}</group> }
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
  const [show,setShow]=useState(()=>document.body.dataset.showNames==='true');
  useEffect(()=>{const update=()=>setShow(document.body.dataset.showNames==='true');window.addEventListener('farm-labels',update);return()=>window.removeEventListener('farm-labels',update);},[]);
  return show?<sprite position={[0,height,0]} scale={[2.25,.56,1]} raycast={()=>null} renderOrder={3}><spriteMaterial map={texture} transparent depthWrite={false} depthTest={false}/></sprite>:null;
}
function ZoneSignText({name,level,cost}:{name:string;level:number;cost:number}) {
  const texture=useLabelTexture(name,`LV. ${level} · $${cost}`,true);
  return <mesh position={[0,1.7,.106]}><planeGeometry args={[2.6,.88]}/><meshBasicMaterial map={texture} transparent toneMapped={false}/></mesh>;
}
function Tree({x,z}:{x:number;z:number}) {return <group position={[x,0,z]}><SafeModel url={MODEL.pine} width={1.25} height={2} fallback={<mesh position={[0,1,0]} castShadow><coneGeometry args={[.6,2,7]}/><meshStandardMaterial color="#426b47"/></mesh>}/></group>}
const MODEL = {
  house:'/models/town-house.glb', stable:'/models/fantasy-stable.glb', sheep:'/models/sheep.glb',
  farm:'/models/farm.glb', cow:'/models/cow.glb', openBarn:'/models/open-barn.glb',
  barn:'/models/barn.glb', cowVariant:'/models/cow-variant.glb', mountains:'/models/mountains.glb', valley:'/models/valley-terrain.glb', waterfall:'/models/waterfall.glb', hotel:'/models/hotel.glb', farmer:'/models/farmer.glb', pine:'/models/pine.glb', market:'/models/market.glb', woodBridge:'/models/wood-bridge.glb', wideDock:'/models/wide-dock.glb', well:'/models/well.glb', waterTank:'/models/water-tank.glb', factory:'/models/processing-factory.glb', milkCarton:'/models/milk-carton.glb', bakeryProduct:'/models/bakery-product.glb', sailShip:'/models/sail-ship.glb', docks:'/models/docks.glb', chicken:'/models/chicken.glb', cropCarrot:'/models/crop-carrot.glb', cropCorn:'/models/crop-corn.glb', cropSunflower:'/models/crop-sunflower.glb', cropStrawberry:'/models/crop-strawberry.glb', cropWatermelon:'/models/crop-watermelon.glb', fruitStrawberry:'/models/fruit-strawberry.glb', fruitWatermelon:'/models/fruit-watermelon.glb', houseLarge:'/models/house-large.glb', houseSmall:'/models/house-small.glb', houseWooden:'/models/house-wooden.glb', restaurant:'/models/restaurant.glb', restaurantFood:'/models/restaurant-food.glb', straightPath:'/models/path-straight.glb', fence:'/models/fence.glb', fastFood:'/models/fast-food-stall.glb'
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
    object.traverse(child=>{if((child as THREE.Mesh).isMesh){child.castShadow=true;child.receiveShadow=true;
      if((child as THREE.InstancedMesh).isInstancedMesh){const mesh=child as THREE.InstancedMesh;mesh.frustumCulled=false;mesh.instanceMatrix.needsUpdate=true;}
      if(url===MODEL.waterfall){const mesh=child as THREE.Mesh;const recolor=(source:THREE.Material)=>{const material=source.clone();material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        if (diffuseColor.r > diffuseColor.g * 1.12 && diffuseColor.g > diffuseColor.b * 1.05 && diffuseColor.r > diffuseColor.b * 1.3) {
          float shade = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          diffuseColor.rgb = shade * vec3(0.48, 0.88, 0.32);
        }`);};material.customProgramCacheKey=()=> 'waterfall-green-rocks-v1';return material;};mesh.material=Array.isArray(mesh.material)?mesh.material.map(recolor):recolor(mesh.material);}
    }});
    object.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(object), size=bounds.getSize(new THREE.Vector3()), center=bounds.getCenter(new THREE.Vector3());
    const factor=Math.min(width/Math.max(size.x,size.z,0.001),height/Math.max(size.y,0.001));
    return {object,factor,offset:new THREE.Vector3(-center.x*factor,-bounds.min.y*factor,-center.z*factor)};
  },[gltf.scene,width,height,url]);
  useEffect(()=>()=>{if(url===MODEL.waterfall)model.object.traverse(child=>{const mesh=child as THREE.Mesh;if(mesh.isMesh)(Array.isArray(mesh.material)?mesh.material:[mesh.material]).forEach(material=>material.dispose());});},[model.object,url]);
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
// Render one valley around the farm, clipping the center so saved fields and
// structures stay unobstructed. The source GLB is never modified.
function ValleyTerrain() {
  const gltf=useGLTF(MODEL.valley);
  const terrain=useMemo(()=>{
    const object=cloneSkeleton(gltf.scene);object.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(object),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
    const factor=100/Math.max(size.x,size.z,.001),vertical=factor*.5;
    object.scale.set(factor,vertical,factor);
    object.position.set(-center.x*factor,-bounds.min.y*vertical-.5,4-center.z*factor);
    const planes=[new THREE.Plane(new THREE.Vector3(-1,0,0),-28.5),new THREE.Plane(new THREE.Vector3(1,0,0),-28.5),new THREE.Plane(new THREE.Vector3(0,0,-1),-24.5),new THREE.Plane(new THREE.Vector3(0,0,1),-32.5)];
    const materials:THREE.Material[]=[];
    object.traverse(child=>{const mesh=child as THREE.Mesh;if(!mesh.isMesh)return;mesh.castShadow=false;mesh.receiveShadow=true;const apply=(source:THREE.Material)=>{const material=source.clone();if(material instanceof THREE.MeshStandardMaterial){if(material.name==='Ground')material.color.set('#697771');if(material.name==='Snow')material.color.set('#f1f3ee');}material.clippingPlanes=planes;material.clipIntersection=true;
      // Keep the complete valley visible while making the foreground cliffs translucent.
      material.transparent=true;material.depthWrite=false;
      material.onBeforeCompile=shader=>{
        shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vTerrainWorld;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvTerrainWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vTerrainWorld;').replace('#include <color_fragment>','#include <color_fragment>\nif (dot(vTerrainWorld.xz - vec2(0.0, 4.0), cameraPosition.xz - vec2(0.0, 4.0)) > 0.0) diffuseColor.a *= 0.3;');
      };
      material.customProgramCacheKey=()=> 'terrain-camera-translucent-v1';
      materials.push(material);return material;};mesh.material=Array.isArray(mesh.material)?mesh.material.map(apply):apply(mesh.material);});
    return {object,materials};
  },[gltf.scene]);
  useEffect(()=>()=>terrain.materials.forEach(material=>material.dispose()),[terrain]);
  return <primitive object={terrain.object}/>;
}
function GrassCluster() {
  return <>{[[-.22,-.18],[.2,-.12],[0,.2],[-.2,.18],[.22,.2]].map(([x,z],i)=><group key={i} position={[x,0,z]} rotation={[0,i*1.3,0]}><SafeModel url="/models/tall-grass.glb" width={.42} height={.5} fallback={<mesh position={[0,.2,0]}><coneGeometry args={[.14,.4,5]}/><meshStandardMaterial color="#4e8b40"/></mesh>}/></group>)}</>;
}
// The playable valley floor is level; keeping this in one place makes offsets explicit.
function getTerrainHeight(_x:number,_z:number){return 0;}
function AlpineScenery() {
  const forest=useRef<THREE.InstancedMesh>(null),mist=useRef<THREE.Points>(null);
  useEffect(()=>{const mesh=forest.current;if(!mesh)return;const dummy=new THREE.Object3D();for(let i=0;i<100;i++){const side=i%2===0?-1:1,z=-21+(i*17%49),x=side*(30+(i%3)*.7);dummy.position.set(x,getTerrainHeight(x,z)+.9,z);dummy.scale.setScalar(.7+(i%5)*.12);dummy.rotation.y=i;dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);}mesh.frustumCulled=false;mesh.instanceMatrix.needsUpdate=true;},[]);
  const particles=useMemo(()=>{const values=new Float32Array(90);for(let i=0;i<30;i++){values[i*3]=(i%5-2)*.3;values[i*3+1]=(i%10)*.18;values[i*3+2]=((i*7)%9-4)*.15;}return values;},[]);
  useFrame(({clock})=>{if(mist.current)mist.current.position.y=.4+Math.sin(clock.elapsedTime)*.12;});
  return <group>
    <instancedMesh ref={forest} args={[undefined,undefined,100]} castShadow><coneGeometry args={[.65,1.8,7]}/><meshStandardMaterial color="#315b40" flatShading/></instancedMesh>
    {[-10.56,10.56].map(x=><mesh key={x} position={[x,2,-26.4]}><dodecahedronGeometry args={[3.2,0]}/><meshStandardMaterial color="#75827c" flatShading/></mesh>)}
    {Array.from({length:48},(_,i)=>{const x=(i%2?1:-1)*(25+(i%4)*.45),z=-20+(i*13%48);return <mesh key={i} position={[x,.05,z]} rotation={[-Math.PI/2,0,0]}><circleGeometry args={[.12,5]}/><meshBasicMaterial color={i%2?'#fff8d7':'#f5dc70'}/></mesh>})}
    <group position={[-1.5,0,-29]}><mesh position={[0,6,0]}><planeGeometry args={[.5,12]}/><meshBasicMaterial color="#d8f7fa" transparent opacity={.85} side={THREE.DoubleSide}/></mesh><points ref={mist}><bufferGeometry><bufferAttribute attach="attributes-position" args={[particles,3]}/></bufferGeometry><pointsMaterial color="#f4ffff" size={.14} transparent opacity={.5} depthWrite={false}/></points></group>
    {[-2.45,-.55].map(x=><mesh key={x} position={[x,.01,4]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[.4,66]}/><meshStandardMaterial color="#9b9b88"/></mesh>)}
  </group>;
}
const trainPath=new THREE.CatmullRomCurve3([
  new THREE.Vector3(-17,0,-17.5),new THREE.Vector3(-8,0,-17.5),new THREE.Vector3(8,0,-17.5),new THREE.Vector3(17,0,-17.5),
  new THREE.Vector3(21,0,-14),new THREE.Vector3(21,0,-5),new THREE.Vector3(21,0,13),new THREE.Vector3(21,0,22),
  new THREE.Vector3(17,0,25),new THREE.Vector3(8,0,25),new THREE.Vector3(-8,0,25),new THREE.Vector3(-17,0,25),
  new THREE.Vector3(-21,0,22),new THREE.Vector3(-21,0,13),new THREE.Vector3(-21,0,-5),new THREE.Vector3(-21,0,-14)
].map(p=>new THREE.Vector3(p.x*1.32,p.y,4+(p.z-4)*1.32)),true,'centripetal');
const inTunnel=(p:THREE.Vector3)=>p.z < -23 && p.x > -10.56 && p.x < 10.56;
function MountainTrain() {
  const engine=useRef<THREE.Group>(null),carriage=useRef<THREE.Group>(null),carriage2=useRef<THREE.Group>(null);
  useFrame(()=>{const t=trainProgress(Date.now());[engine.current,carriage.current,carriage2.current].forEach((group,i)=>{if(!group)return;const u=(t-i*.015+1)%1,p=trainPath.getPointAt(u),tangent=trainPath.getTangentAt(u);group.position.set(p.x,.15,p.z);group.rotation.y=-Math.atan2(tangent.z,tangent.x);group.visible=!inTunnel(p);});});
  return <group>
    {Array.from({length:240},(_,i)=>{const p=trainPath.getPointAt(i/240),next=trainPath.getPointAt((i+1)/240),t=trainPath.getTangentAt(i/240);if(inTunnel(p)||inTunnel(next))return null;const angle=-Math.atan2(t.z,t.x),length=p.distanceTo(next)+.04;return <group key={i} position={[(p.x+next.x)/2,.08,(p.z+next.z)/2]} rotation={[0,angle,0]}>{[-.28,.28].map(offset=><mesh key={offset} position={[0,0,offset]}><boxGeometry args={[length,.09,.09]}/><meshStandardMaterial color="#687778" metalness={.55} roughness={.55}/></mesh>)}{i%2===0&&<mesh position={[0,-.04,0]}><boxGeometry args={[.14,.08,1]}/><meshStandardMaterial color="#655b48"/></mesh>}</group>})}
    {[-10.56,10.56].map((x,i)=><group key={x} position={[x,0,-24.38]} rotation={[0,i===0?Math.PI/2:-Math.PI/2,0]}><mesh position={[0,1,.02]}><planeGeometry args={[2.2,2]}/><meshBasicMaterial color="#172c1b" side={THREE.DoubleSide}/></mesh><Box position={[-1.18,1,0]} scale={[.3,2,.45]} color="#64745a"/><Box position={[1.18,1,0]} scale={[.3,2,.45]} color="#64745a"/><Box position={[0,2.12,0]} scale={[2.65,.3,.45]} color="#64745a"/></group>)}
    <group ref={engine}><SafeModel url="/models/train-engine.glb" width={2.8} height={1.4} fallback={null}/></group>
    <group ref={carriage}><SafeModel url="/models/train-carriage.glb" width={2.3} height={1.4} fallback={null}/></group>
    <group ref={carriage2}><SafeModel url="/models/train-carriage.glb" width={2.3} height={1.4} fallback={null}/></group>
    <group position={[trainPath.getPointAt(.25).x,0,trainPath.getPointAt(.25).z-2]}><Box position={[0,.15,0]} scale={[5,.3,1.5]} color="#b8b0a0"/><Box position={[0,.9,-.4]} scale={[3,1.5,.2]} color="#8c6548"/><ObjectLabel name="Nhà ga Thung lũng" height={2}/></group>
  </group>;
}
function AlpineRidge() {
  return <group>
    <ModelErrorBoundary fallback={null}><Suspense fallback={null}><ValleyTerrain/></Suspense></ModelErrorBoundary>
    <AlpineScenery/>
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
    {(info.group==='buildings'||info.group==='vehicles')&&<ObjectLabel name={info.name} height={info.height+.35}/>}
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
function CameraBridge({bridge}:{bridge:SceneBridge}) {
  const {camera,scene}=useThree();bridge.camera3d=camera;bridge.scene3d=scene;
  useFrame(()=>{const view=bridge.camera,radius=16,horizontal=radius*Math.cos(Math.max(.7,view.pitch));view.x=THREE.MathUtils.clamp(view.x,-8,8);view.y=THREE.MathUtils.clamp(view.y,-4,12);camera.position.set(view.x+horizontal*Math.sin(view.yaw),radius*Math.sin(Math.max(.7,view.pitch)),view.y+horizontal*Math.cos(view.yaw));camera.lookAt(view.x,0,view.y);camera.updateMatrixWorld();const zoom=view.zoom*42;if(camera.zoom!==zoom){camera.zoom=zoom;camera.updateProjectionMatrix();}});
  return null;
}
function World({bridge}:{bridge:SceneBridge}){const {state}=bridge;const corners=getFenceCorners(state),fenceTrims=getFenceTrims(state,corners);const weather=Math.floor(Date.now()/180000)%3;const night=Math.floor(Date.now()/300000)%2===1;return <><color attach="background" args={['#c6e5ec']}/><fogExp2 attach="fog" args={['#c7dee0',.006]}/><hemisphereLight args={['#d9f4ff','#b9b66d',night&&state.weather.effects?.9:2]}/><directionalLight position={[-8,14,6]} intensity={night&&state.weather.effects?1:2.6} color={state.weather.effects&&weather===2?'#ffaf72':'#ffe0a1'} castShadow shadow-mapSize={[2048,2048]} shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={16} shadow-camera-bottom={-16}/><mesh rotation={[-Math.PI/2,0,0]} position={[0,-.08,4]} receiveShadow><planeGeometry args={[66,66]}/><meshStandardMaterial color="#8ac76b"/></mesh><mesh rotation={[-Math.PI/2,0,0]} position={[-1.5,.02,4]} receiveShadow><planeGeometry args={[1.4,66]}/><meshStandardMaterial color="#80d4ce"/></mesh>{bridge.arranging && <PlacementGrid bridge={bridge}/ >}{bridge.arranging&&bridge.batchCells?.map((cell,i)=><mesh key={i} position={[cell.x,.3,cell.y]} rotation={[-Math.PI/2,0,0]} renderOrder={5}><planeGeometry args={[.96,.96]}/><meshBasicMaterial color={cell.selected?'#ffdc40':cell.valid?'#38e477':'#f04444'} transparent opacity={.6} depthWrite={false}/></mesh>)}{bridge.arranging && bridge.preview && <mesh position={[bridge.bridgeMode?-1.5:bridge.preview.x,.55,bridge.preview.y]}><boxGeometry args={bridge.bridgeMode?[3,1,bridge.bridgeMode==='wide'?2.8:.9]:[.85,1,.85]}/><meshBasicMaterial color={(bridge.bridgeMode?bridgeStatus(state,bridge.preview.x,bridge.preview.y,bridge.bridgeMode):cellStatus(state,bridge.preview.x,bridge.preview.y,bridge.selection))==='free'?'#50e385':'#ed655c'} transparent opacity={.45} depthWrite={false}/></mesh>}{(Object.entries(ZONES) as [keyof typeof ZONES, typeof ZONES[keyof typeof ZONES]][]).filter(([id])=>id!=='center').map(([id,z])=><group key={id}>{!state.unlockedZones.includes(id)&&<><mesh position={[id==='south_meadow'||id==='north_highlands'?-.5:z.x,.04,z.y]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={id==='west_meadow'||id==='west_bank'||id==='east_hills'?[8,27]:id==='south_meadow'||id==='north_highlands'?[36,5]:[10,9]}/><meshStandardMaterial color="#cbd3b5" transparent opacity={.65}/></mesh><group position={[z.x,0,z.y]} userData={{farmTarget:{kind:'zone',id}}}><Box position={[0,.9,0]} scale={[.15,1.8,.15]} color="#80532f"/><Box position={[0,1.7,0]} scale={[2.8,1,.2]} color="#a96f3e"/><ZoneSignText name={z.name} level={z.level} cost={z.cost}/></group></>}</group>)}{state.unlockedZones.includes('west_bank')&&<BridgeModel y={4} kind="wood"/>}{state.bridges.map(item=><BridgeModel key={item.id} y={item.y} kind={item.kind}/>)}{state.unlockedZones.includes('south_dock')&&<group position={[-.4,0,14]}><SafeModel url={MODEL.docks} width={2.5} height={1.2} fallback={<Box position={[0,.12,0]} scale={[2,.24,2]} color="#ae7949"/>}/><ObjectLabel name="Bến thuyền" height={1.5}/></group>}{state.obstacles.map(o=><group key={o.id} position={[o.x,0,o.y]} userData={{farmTarget:{kind:'obstacle',id:o.id}}}>{o.kind==='tree_wild'?<Tree x={0} z={0}/>:o.kind==='rock'?<SafeModel url="/models/rock-medium.glb" width={.85} height={.65} fallback={<Box position={[0,.25,0]} scale={[.7,.5,.7]} color="#8e9693"/>}/>:<GrassCluster/>}</group>)}{state.decorations.map(d=>{const preview=bridge.selection?.kind==='decoration'&&bridge.selection.id===d.id?bridge.preview:null;const trim=preview?undefined:fenceTrims.get(d.id);return <group key={d.id} userData={{farmTarget:{kind:'decoration',id:d.id}}} position={[preview?.x??d.x,preview?.y===undefined?0:.2,preview?.y??d.y]} rotation={[0,d.rotation*Math.PI/2,0]}>{d.kind==='path'?<SafeModel url={MODEL.straightPath} width={.98} height={.2} fallback={<Box position={[0,.05,0]} scale={[.9,.1,.9]} color="#c3ae8a"/>}/>:<group position={[trim?.offset??0,0,0]} scale={[trim?.scale??1,2.2,1]}><SafeModel url={MODEL.fence} width={.98} height={.25} fallback={<Box position={[0,.16,0]} scale={[.9,.32,.12]} color="#a97542"/>}/></group>}</group>})}<FenceConnections corners={corners}/>{state.sprinklers.map(v=><group key={v.id} position={[v.x,0,v.y]}><ObjectLabel name="Vòi phun nước" height={1.1}/><mesh position={[0,.3,0]}><cylinderGeometry args={[.08,.12,.6,8]}/><meshStandardMaterial color="#909fa3"/></mesh>{state.weather.effects&&[0,1,2,3].map(i=><mesh key={i} rotation={[0,i*Math.PI/2,Math.PI/3]} position={[Math.cos(i*Math.PI/2)*.3,.65,Math.sin(i*Math.PI/2)*.3]}><cylinderGeometry args={[.025,.025,.6,5]}/><meshBasicMaterial color="#8ad7f0" transparent opacity={.65}/></mesh>)}</group>)}{state.boatOrder&&<VipBoat/>}{state.weather.effects&&weather===1&&<group>{Array.from({length:120},(_,i)=><mesh key={i} position={[(i*37%24)-10,1+(i*17%40)/10,(i*29%24)-8]} rotation={[0,0,.2]}><boxGeometry args={[.025,.35,.025]}/><meshBasicMaterial color="#b5ddf4" transparent opacity={.5}/></mesh>)}</group>}<Crops state={state} bridge={bridge}/>{state.modelDecorations.map(item=><CatalogModel key={item.id} item={item} bridge={bridge}/>)}{state.houses.map(h=><HouseModel key={h.id} house={h} bridge={bridge}/>)}{state.structures.filter(s=>s.unlocked).map(s=><Building key={s.id} building={s} bridge={bridge}/>)}<group position={[.2,0,4.6]} userData={{farmTarget:{kind:'well',id:'well'}}}><ObjectLabel name="Giếng nước" height={1.6} detail={`Lv. ${state.buildingLevels.well}`}/><WaterFacilityModel kind="well"/></group>{state.waterFacilities.map(item=>{const preview=bridge.selection?.kind==='waterFacility'&&bridge.selection.id===item.id?bridge.preview:null;return <group key={item.id} position={[preview?.x??item.x,preview?.y===undefined?0:.2,preview?.y??item.y]} userData={{farmTarget:{kind:'waterFacility',id:item.id}}}><ObjectLabel name={item.kind==='well'?'Giếng nước nhỏ':'Bồn chứa nước lớn'} height={item.kind==='well'?1.6:2}/><WaterFacilityModel kind={item.kind}/></group>})}<Farmer bridge={bridge}/>{state.level>=5 && state.workers.includes('farm')&&<HiredWorker bridge={bridge} role="farm"/>}{state.level>=5 && state.workers.includes('livestock')&&<HiredWorker bridge={bridge} role="livestock"/>}<AlpineRidge/><MountainTrain/><CameraBridge bridge={bridge}/></>}
export function FarmScene({bridge}:{bridge:SceneBridge}) {return <Canvas shadows dpr={[1, 1.5]} orthographic camera={{position:[14,18,18],zoom:42,near:.5,far:1200}} onCreated={({camera,gl})=>{camera.lookAt(3,0,3);gl.localClippingEnabled=true;gl.shadowMap.type=THREE.PCFSoftShadowMap;gl.toneMapping=THREE.ACESFilmicToneMapping}}><World bridge={bridge}/></Canvas>}
export { statusOf };

