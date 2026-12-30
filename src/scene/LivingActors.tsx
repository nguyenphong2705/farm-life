import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { normalizeModelScale } from './normalizeModelScale';
import type { GraphicsPreset } from '../graphics/CinematicPostFX';
import { setVisualActorPose, withinVisualDistance, type VisualActorKind, type VisualActorPose } from '../systems/visualMotion';

export const LIVING_LIMITS:Record<GraphicsPreset,{residents:number;carriers:number;cyclists:number;animals:number;birds:number;distance:number}> = {
  performance:{residents:2,carriers:1,cyclists:1,animals:2,birds:2,distance:45},
  medium:{residents:4,carriers:2,cyclists:1,animals:3,birds:3,distance:60},
  high:{residents:6,carriers:3,cyclists:2,animals:4,birds:4,distance:80},
  ultra:{residents:8,carriers:4,cyclists:3,animals:5,birds:6,distance:100},
  cinematic:{residents:10,carriers:4,cyclists:3,animals:6,birds:8,distance:120},
};

function MeadowSheep({index,distance}:{index:number;distance:number}) {
  const gltf=useGLTF(index%2?'/models/animal-sheep-b.glb':'/models/animal-sheep-a.glb');
  const model=useMemo(()=>{const object=cloneSkeleton(gltf.scene);return {object,...normalizeModelScale(object,{w:.7,h:.7,targetHeight:.75},1)};},[gltf.scene]);
  const group=useRef<THREE.Group>(null);
  const pose=useMemo(()=>({x:0,y:0,z:0,heading:0,activity:'idle'} as VisualActorPose),[]);
  useFrame(({clock,camera})=>{setVisualActorPose(pose,'animal',index,clock.elapsedTime);if(group.current){group.current.visible=withinVisualDistance(pose.x,pose.z,camera.position.x,camera.position.z,distance);group.current.position.set(pose.x,0,pose.z);group.current.rotation.y=pose.heading;}});
  return <group ref={group} raycast={()=>null}><group position={model.offset} scale={model.scale}><primitive object={model.object} dispose={null}/></group></group>;
}

const RESIDENT_MODELS=['person-villager.glb','person-woman-a.glb','person-woman-b.glb','person-man.glb','person-business.glb','person-teacher.glb','person-adventurer.glb','person-swat.glb'] as const;
function ResidentModel({index,distance}:{index:number;distance:number}) {
  const gltf=useGLTF(`/models/${RESIDENT_MODELS[index%RESIDENT_MODELS.length]}`);
  const model=useMemo(()=>{const object=cloneSkeleton(gltf.scene);object.traverse(child=>{if((child as THREE.SkinnedMesh).isSkinnedMesh)child.frustumCulled=false;});return {object,...normalizeModelScale(object,{w:.65,h:.65,targetHeight:.9},1)};},[gltf.scene]);
  const mixer=useMemo(()=>new THREE.AnimationMixer(model.object),[model]);
  const clips=useMemo(()=>({walk:gltf.animations.find(clip=>/(?:^|[|_])walk$/i.test(clip.name)),idle:gltf.animations.find(clip=>/(?:^|[|_])idle$/i.test(clip.name))}),[gltf.animations]);
  const group=useRef<THREE.Group>(null),action=useRef<THREE.AnimationAction|null>(null);
  const pose=useMemo(()=>({x:0,y:0,z:0,heading:0,activity:'idle'} as VisualActorPose),[]);
  useEffect(()=>()=>{mixer.stopAllAction();mixer.uncacheRoot(model.object);action.current=null;},[mixer,model]);
  useFrame(({clock,camera},dt)=>{setVisualActorPose(pose,'resident',index,clock.elapsedTime);if(!group.current)return;const visible=withinVisualDistance(pose.x,pose.z,camera.position.x,camera.position.z,distance);group.current.visible=visible;if(!visible)return;group.current.position.set(pose.x,0,pose.z);group.current.rotation.y=pose.heading;const clip=pose.activity==='walking'?clips.walk??clips.idle:clips.idle??clips.walk;if(clip){const next=mixer.clipAction(clip);if(next!==action.current){action.current?.fadeOut(.15);next.reset().fadeIn(.15).play();action.current=next;}mixer.update(Math.min(dt,.1));}});
  return <group ref={group} raycast={()=>null}><group position={model.offset} scale={model.scale}><primitive object={model.object} dispose={null}/></group></group>;
}

/** Decorative fixed-size pools; no game state or network writes. */
export function LivingActors({preset}:{preset:GraphicsPreset}) {
  const cfg=LIVING_LIMITS[preset];
  const actors=useMemo(()=>{
    const list:{kind:VisualActorKind;index:number}[]=[];
    for(const [kind,count] of [['resident',cfg.residents],['carrier',cfg.carriers],['cyclist',cfg.cyclists],['animal',cfg.animals],['bird',cfg.birds]] as [VisualActorKind,number][])for(let i=0;i<count;i++)list.push({kind,index:i});
    return list;
  },[cfg]);
  const body=useRef<THREE.InstancedMesh>(null),head=useRef<THREE.InstancedMesh>(null),legs=useRef<THREE.InstancedMesh>(null),details=useRef<THREE.InstancedMesh>(null),cargo=useRef<THREE.InstancedMesh>(null),wings=useRef<THREE.InstancedMesh>(null);
  const resources=useMemo(()=>({box:new THREE.BoxGeometry(1,1,1),sphere:new THREE.SphereGeometry(1,7,5),wheel:new THREE.TorusGeometry(.13,.025,5,10),material:new THREE.MeshStandardMaterial({color:0xffffff,roughness:.85}),dark:new THREE.MeshStandardMaterial({color:'#3a4640',roughness:.9}),dummy:new THREE.Object3D(),color:new THREE.Color(),pose:{x:0,y:0,z:0,heading:0,activity:'idle'} as VisualActorPose}),[]);
  useEffect(()=>{const meshes=[body.current,head.current,legs.current,details.current,cargo.current,wings.current];return()=>{meshes.forEach(mesh=>mesh?.dispose());resources.box.dispose();resources.sphere.dispose();resources.wheel.dispose();resources.material.dispose();resources.dark.dispose();};},[resources]);
  useFrame(({clock,camera})=>{
    const b=body.current,h=head.current,l=legs.current,d=details.current,c=cargo.current,w=wings.current;if(!b||!h||!l||!d||!c||!w)return;
    let bodies=0,heads=0,limbs=0,detailCount=0,cargoCount=0,wingCount=0;
    const o=resources.dummy,p=resources.pose;
    const set=(mesh:THREE.InstancedMesh,slot:number,x:number,y:number,z:number,sx:number,sy:number,sz:number,heading:number,tilt=0)=>{o.position.set(x,y,z);o.rotation.set(tilt,heading,0);o.scale.set(sx,sy,sz);o.updateMatrix();mesh.setMatrixAt(slot,o.matrix);};
    for(const actor of actors){
      setVisualActorPose(p,actor.kind,actor.index,clock.elapsedTime);
      if(!withinVisualDistance(p.x,p.z,camera.position.x,camera.position.z,cfg.distance))continue;
      if(actor.kind==='bird'){
        const flap=Math.sin(clock.elapsedTime*6+actor.index)*.25;
        set(w,wingCount++,p.x-.12,p.y,p.z,.3,.035,.1,p.heading,flap);
        set(w,wingCount++,p.x+.12,p.y,p.z,.3,.035,.1,p.heading,-flap);continue;
      }
      if(actor.kind==='animal'||actor.kind==='resident')continue;
      const animal=false,cycling=actor.kind==='cyclist',moving=p.activity==='walking'||p.activity==='traveling';
      const bob=moving?Math.abs(Math.sin(clock.elapsedTime*6+actor.index))*.025:0;
      const work=p.activity==='working'?Math.sin(clock.elapsedTime*3)*.14:0;
      const rest=p.activity==='resting'?-.1:0;
      const bodyY=(animal?.35:cycling?.5:.38)+rest;
      set(b,bodies,p.x,bodyY+bob,p.z,animal?.52:.28,animal?.27:.34,animal?.3:.19,p.heading,work);
      resources.color.set(actor.kind==='carrier'?'#d1a35b':animal?'#f0dfc4':cycling?'#b65a50':'#679178');b.setColorAt(bodies++,resources.color);
      set(h,heads++,p.x,p.y+(animal?.52:cycling?.78:.68)+bob+rest,p.z,animal?.15:.12,animal?.14:.12,animal?.15:.12,p.heading);
      if(!cycling){const swing=moving?Math.sin(clock.elapsedTime*6+actor.index)*.4:0;for(const side of [-1,1])set(l,limbs++,p.x+side*.08,.12+bob,p.z,.08,.23,.09,p.heading,side*swing);}
      if(actor.kind==='carrier')set(c,cargoCount++,p.x,.38+bob,p.z+.16,.22,.22,.16,p.heading);
      if(cycling){for(const offset of [-.27,.27])set(d,detailCount++,p.x,.16,p.z+offset,.9,.9,.9,p.heading+Math.PI/2);set(c,cargoCount++,p.x,.27,p.z,.06,.06,.55,p.heading);}
    }
    b.count=bodies;h.count=heads;l.count=limbs;d.count=detailCount;c.count=cargoCount;w.count=wingCount;
    for(const mesh of [b,h,l,d,c,w])mesh.instanceMatrix.needsUpdate=true;if(b.instanceColor)b.instanceColor.needsUpdate=true;
  });
  const count=actors.length;
  return <group dispose={null}>
    <Suspense fallback={null}>{Array.from({length:cfg.animals},(_,index)=><MeadowSheep key={index} index={index} distance={cfg.distance}/>)}</Suspense>
    <Suspense fallback={null}>{Array.from({length:cfg.residents},(_,index)=><ResidentModel key={index} index={index} distance={cfg.distance}/>)}</Suspense>
    <instancedMesh ref={body} args={[resources.box,resources.material,count]} frustumCulled={false} raycast={()=>null}/>
    <instancedMesh ref={head} args={[resources.sphere,resources.material,count]} frustumCulled={false} raycast={()=>null}/>
    <instancedMesh ref={legs} args={[resources.box,resources.dark,count*2]} frustumCulled={false} raycast={()=>null}/>
    <instancedMesh ref={details} args={[resources.wheel,resources.dark,count*2]} frustumCulled={false} raycast={()=>null}/>
    <instancedMesh ref={cargo} args={[resources.box,resources.dark,count]} frustumCulled={false} raycast={()=>null}/>
    <instancedMesh ref={wings} args={[resources.box,resources.dark,count*2]} frustumCulled={false} raycast={()=>null}/>
  </group>;
}
