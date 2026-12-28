import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RECIPES } from '../systems/production';
import type { GameState } from '../state';

export function ProductionStatus({state,workshopKey,height,smoke=false}:{state:GameState;workshopKey:string;height:number;smoke?:boolean}) {
  const root=useRef<THREE.Group>(null),ring=useRef<THREE.Mesh>(null),bubble=useRef<THREE.Sprite>(null),mist=useRef<THREE.Group>(null);
  const last=useRef('');
  const {canvas,texture}=useMemo(()=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return {canvas,texture};},[]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  useFrame(({clock})=>{
    const job=state.workshops?.[workshopKey]?.jobs?.[0],now=Date.now();if(!root.current)return;
    root.current.visible=!!job;if(!job)return;
    const ready=job.readyAt<=now,active=job.startsAt<=now&&!ready;
    if(ring.current){ring.current.visible=!ready;const progress=Math.max(0,Math.min(1,(now-job.startsAt)/Math.max(1,job.readyAt-job.startsAt)));ring.current.geometry.setDrawRange(0,Math.floor(progress*48)*6);}
    if(bubble.current){bubble.current.visible=ready;bubble.current.position.y=height+.4+Math.sin(clock.elapsedTime*2)*.08;}
    if(mist.current){mist.current.visible=active&&smoke;mist.current.children.forEach((p,i)=>{p.position.y=height+.2+((clock.elapsedTime*.35+i*.35)%1);p.position.x=.2+Math.sin(clock.elapsedTime+i)*.08;});}
    if(last.current!==job.recipe){last.current=job.recipe;const context=canvas.getContext('2d')!;context.clearRect(0,0,128,128);context.fillStyle='#fff9e8';context.beginPath();context.arc(64,64,58,0,Math.PI*2);context.fill();context.textAlign='center';context.textBaseline='middle';context.font='68px sans-serif';context.fillText(RECIPES[job.recipe]?.icon||'📦',64,70);texture.needsUpdate=true;}
  });
  return <group ref={root} visible={false}>
    <mesh ref={ring} position={[0,height+.3,0]} rotation={[-Math.PI/2,0,0]} raycast={()=>null} userData={{noShadow:true}}><ringGeometry args={[.24,.32,48]}/><meshBasicMaterial color="#ffe38a" side={THREE.DoubleSide}/></mesh>
    <sprite ref={bubble} visible={false} position={[0,height+.4,0]} scale={[.9,.9,1]} raycast={(raycaster,intersections)=>{if(root.current?.visible&&bubble.current?.visible)THREE.Sprite.prototype.raycast.call(bubble.current,raycaster,intersections);}}><spriteMaterial map={texture} transparent depthWrite={false}/></sprite>
    <group ref={mist}>{[0,1,2].map(i=><mesh key={i} raycast={()=>null} userData={{noShadow:true}}><sphereGeometry args={[.12+i*.025,7,5]}/><meshBasicMaterial color="#e6eee9" transparent opacity={.3} depthWrite={false}/></mesh>)}</group>
  </group>;
}
