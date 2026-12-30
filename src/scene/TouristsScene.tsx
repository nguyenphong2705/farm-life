import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { GameState } from '../state';
import type { GraphicsPreset } from '../graphics/CinematicPostFX';
import { setTouristPose, touristCount, touristDestinations, TOURIST_LIMITS, type TouristPose } from '../systems/tourists';
import { withinVisualDistance } from '../systems/visualMotion';
import { LIVING_LIMITS } from './LivingActors';
import { southRoadBridgeHeight } from './southRoadBridgeHeight';

const colors=[0x4e6f82,0x9a604b,0x5a795b,0xb69352,0x76627d,0x64848d];
export function TouristsScene({state,preset}:{state:GameState;preset:GraphicsPreset}){
  const body=useRef<THREE.InstancedMesh>(null),head=useRef<THREE.InstancedMesh>(null),hat=useRef<THREE.InstancedMesh>(null),pack=useRef<THREE.InstancedMesh>(null),left=useRef<THREE.InstancedMesh>(null),right=useRef<THREE.InstancedMesh>(null),armLeft=useRef<THREE.InstancedMesh>(null),armRight=useRef<THREE.InstancedMesh>(null),flash=useRef<THREE.InstancedMesh>(null);
  const max=TOURIST_LIMITS[preset];
  const data=useMemo(()=>({dummy:new THREE.Object3D(),pose:{x:0,z:0,heading:0,walking:false,photo:false} as TouristPose,box:new THREE.BoxGeometry(1,1,1),sphere:new THREE.SphereGeometry(1,8,6),cap:new THREE.CylinderGeometry(1,1,1,8),coat:new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9}),skin:new THREE.MeshStandardMaterial({color:0xd9b398,roughness:.9}),dark:new THREE.MeshStandardMaterial({color:0x3a4543,roughness:.95}),bag:new THREE.MeshStandardMaterial({color:0x745b47,roughness:.95}),spark:new THREE.MeshBasicMaterial({color:0xffe7a0,transparent:true,opacity:.7,depthWrite:false})}),[]);
  const targets=useRef<ReturnType<typeof touristDestinations>>([]),nextScan=useRef(0),count=useRef(0);
  useEffect(()=>{const c=new THREE.Color(),meshes=[body.current,head.current,hat.current,pack.current,left.current,right.current,armLeft.current,armRight.current,flash.current];for(let i=0;i<max;i++){c.setHex(colors[i%colors.length]);body.current?.setColorAt(i,c);hat.current?.setColorAt(i,c);armLeft.current?.setColorAt(i,c);armRight.current?.setColorAt(i,c);}for(const mesh of meshes)if(mesh?.instanceColor)mesh.instanceColor.needsUpdate=true;return()=>{for(const mesh of meshes)mesh?.dispose();data.box.dispose();data.sphere.dispose();data.cap.dispose();data.coat.dispose();data.skin.dispose();data.dark.dispose();data.bag.dispose();data.spark.dispose();};},[data,max]);
  useFrame(({clock,camera})=>{
    const now=Date.now();if(clock.elapsedTime>=nextScan.current){targets.current=touristDestinations(state);count.current=touristCount(state,preset);nextScan.current=clock.elapsedTime+2;}
    const b=body.current,h=head.current,cap=hat.current,bag=pack.current,l=left.current,r=right.current,al=armLeft.current,ar=armRight.current,f=flash.current;
    if(!b||!h||!cap||!bag||!l||!r||!al||!ar||!f)return;
    let visible=0;
    const dummy=data.dummy,pose=data.pose;
    for(let i=0;i<count.current;i++){
      const target=targets.current.length&&i%4!==0?targets.current[i%targets.current.length]:undefined;setTouristPose(pose,i,now,target);
      if(!withinVisualDistance(pose.x,pose.z,camera.position.x,camera.position.z,LIVING_LIMITS[preset].distance))continue;
      const bridgeY=southRoadBridgeHeight(pose.x,pose.z);
      const gait=pose.walking?Math.sin(clock.elapsedTime*7+i*1.7):0,bob=pose.walking?Math.abs(gait)*.018:0;
      dummy.rotation.set(0,pose.heading,0);dummy.position.set(pose.x,.34+bob+bridgeY,pose.z);dummy.scale.set(.27,.32,.17);dummy.updateMatrix();b.setMatrixAt(visible,dummy.matrix);
      dummy.position.y=.62+bob+bridgeY;dummy.scale.set(.12,.12,.12);dummy.updateMatrix();h.setMatrixAt(visible,dummy.matrix);
      dummy.position.y=.75+bob+bridgeY;dummy.scale.set(.135,.07,.135);dummy.updateMatrix();cap.setMatrixAt(visible,dummy.matrix);
      dummy.position.set(pose.x-Math.sin(pose.heading)*.12,.38+bob+bridgeY,pose.z-Math.cos(pose.heading)*.12);dummy.scale.set(.19,.23,.09);dummy.updateMatrix();bag.setMatrixAt(visible,dummy.matrix);
      const sideX=Math.cos(pose.heading)*.07,sideZ=-Math.sin(pose.heading)*.07;
      dummy.position.set(pose.x-sideX,.12+bob+bridgeY,pose.z-sideZ);dummy.rotation.set(gait*.42,pose.heading,0);dummy.scale.set(.085,.22,.09);dummy.updateMatrix();l.setMatrixAt(visible,dummy.matrix);
      dummy.position.set(pose.x+sideX,.12+bob+bridgeY,pose.z+sideZ);dummy.rotation.set(-gait*.42,pose.heading,0);dummy.updateMatrix();r.setMatrixAt(visible,dummy.matrix);
      const armX=Math.cos(pose.heading)*.18,armZ=-Math.sin(pose.heading)*.18;
      dummy.position.set(pose.x-armX,.36+bob+bridgeY,pose.z-armZ);dummy.rotation.set(-gait*.45,pose.heading,0);dummy.scale.set(.07,.27,.075);dummy.updateMatrix();al.setMatrixAt(visible,dummy.matrix);
      dummy.position.set(pose.x+armX,.36+bob+bridgeY,pose.z+armZ);dummy.rotation.set(gait*.45,pose.heading,0);dummy.updateMatrix();ar.setMatrixAt(visible,dummy.matrix);
      dummy.rotation.set(0,0,0);dummy.position.set(pose.x,.63+bridgeY,pose.z);const sparkle=pose.photo&&Math.sin(clock.elapsedTime*5+i*3)>.96?.11:0;dummy.scale.setScalar(sparkle);dummy.updateMatrix();f.setMatrixAt(visible,dummy.matrix);visible++;
    }
    b.count=h.count=cap.count=bag.count=l.count=r.count=al.count=ar.count=f.count=visible;
    b.instanceMatrix.needsUpdate=h.instanceMatrix.needsUpdate=cap.instanceMatrix.needsUpdate=bag.instanceMatrix.needsUpdate=l.instanceMatrix.needsUpdate=r.instanceMatrix.needsUpdate=al.instanceMatrix.needsUpdate=ar.instanceMatrix.needsUpdate=f.instanceMatrix.needsUpdate=true;
  });
  return <group dispose={null}>
    <instancedMesh ref={body} args={[data.box,data.coat,max]} castShadow receiveShadow frustumCulled={false}/>
    <instancedMesh ref={head} args={[data.sphere,data.skin,max]} castShadow receiveShadow frustumCulled={false}/>
    <instancedMesh ref={hat} args={[data.cap,data.coat,max]} castShadow receiveShadow frustumCulled={false}/>
    <instancedMesh ref={pack} args={[data.box,data.bag,max]} castShadow receiveShadow frustumCulled={false}/>
    <instancedMesh ref={left} args={[data.box,data.dark,max]} castShadow receiveShadow frustumCulled={false}/>
    <instancedMesh ref={right} args={[data.box,data.dark,max]} castShadow receiveShadow frustumCulled={false}/>
    <instancedMesh ref={armLeft} args={[data.box,data.coat,max]} castShadow receiveShadow frustumCulled={false}/>
    <instancedMesh ref={armRight} args={[data.box,data.coat,max]} castShadow receiveShadow frustumCulled={false}/>
    <instancedMesh ref={flash} args={[data.sphere,data.spark,max]} frustumCulled={false}/>
  </group>;
}
