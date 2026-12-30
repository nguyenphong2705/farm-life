import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { GameState } from '../state';
import { footprintCells, selectionFootprint, type Selection } from '../placement';
import { SOUTH_ROAD_BRIDGE_Z } from '../mapBounds';
import { southCreekPath } from './southCreekPath';

type Section={x:number;z:number;along:'x'|'z'};

/** Scenic fences use instancing and stay outside the playable rail corridor. */
export function BoundaryFences({state}:{state:GameState}) {
  // State is mutated in place, so rebuild only when objects or their footprints move.
  const key=JSON.stringify([state.houses,state.structures.map(s=>[s.id,s.x,s.y,s.rotation,s.unlocked,s.visualScale]),state.modelDecorations,state.waterFacilities,state.decorations,state.plots,state.obstacles,state.sprinklers]);
  const data=useMemo(()=>{
    const occupied=new Set<string>();
    const mark=(x:number,z:number)=>occupied.add(`${Math.round(x)},${Math.round(z)}`);
    const markObject=(item:{x:number;y:number;rotation?:number},selection:Selection)=>{for(const cell of footprintCells(item.x,item.y,selectionFootprint(state,selection),item.rotation||0))mark(cell.x,cell.y);};
    state.houses.forEach(item=>markObject(item,{kind:'house',id:item.id}));
    state.modelDecorations.forEach(item=>markObject(item,{kind:'modelDecoration',id:item.id}));
    state.structures.filter(item=>item.unlocked).forEach(item=>markObject(item,{kind:'structure',id:item.id}));
    state.waterFacilities.forEach(item=>markObject(item,{kind:'waterFacility',id:item.id}));
    [...state.plots,...state.obstacles,...state.sprinklers,...state.decorations].forEach(item=>mark(item.x,item.y));
    const creek=southCreekPath.getPoints(160);
    const sections:Section[]=[];
    const add=(x:number,z:number,along:'x'|'z')=>{
      if(occupied.has(`${Math.round(x)},${Math.round(z)}`))return;
      if(creek.some(p=>Math.hypot(p.x-x,p.z-z)<1.25))return;
      sections.push({x,z,along});
    };
    // Setback from rails, with gaps at the farm road and the south crossing.
    for(const x of [-25.4,25.4])for(let z=-26;z<=49;z++){
      if(Math.abs(z-4)<2||Math.abs(z-SOUTH_ROAD_BRIDGE_Z)<2.5)continue;
      add(x,z,'z');
    }
    // Lower edge of the eastern neighborhood, before the railway bends.
    for(let x=3;x<=24;x++)add(x,51.2,'x');
    // Fence both verges of the east-west road; leave driveways and bridge open.
    for(const z of [SOUTH_ROAD_BRIDGE_Z-1.35,SOUTH_ROAD_BRIDGE_Z+1.35])for(let x=-24;x<=23;x++){
      if([-6.5,-1.5,4.5].some(c=>Math.abs(x-c)<2.1)||x%9===0)continue;
      add(x,z,'x');
    }
    const geometry=new THREE.BoxGeometry(1,1,1),material=new THREE.MeshStandardMaterial({color:'#987047',roughness:.95});
    const posts=new THREE.InstancedMesh(geometry,material,sections.length),rails=new THREE.InstancedMesh(geometry,material,sections.length*2),dummy=new THREE.Object3D();
    sections.forEach((s,i)=>{
      dummy.rotation.set(0,0,0);dummy.position.set(s.x,.27,s.z);dummy.scale.set(.1,.54,.1);dummy.updateMatrix();posts.setMatrixAt(i,dummy.matrix);
      for(let j=0;j<2;j++){dummy.position.set(s.x,j?.36:.18,s.z);dummy.scale.set(s.along==='x'?1.02:.07,.065,s.along==='z'?1.02:.07);dummy.updateMatrix();rails.setMatrixAt(i*2+j,dummy.matrix);}
    });
    posts.instanceMatrix.needsUpdate=true;rails.instanceMatrix.needsUpdate=true;posts.computeBoundingSphere();rails.computeBoundingSphere();posts.receiveShadow=rails.receiveShadow=true;posts.raycast=rails.raycast=()=>null;
    return {posts,rails,geometry,material};
  },[key]);
  useEffect(()=>()=>{data.posts.dispose();data.rails.dispose();data.geometry.dispose();data.material.dispose();},[data]);
  return <group dispose={null}><primitive object={data.posts}/><primitive object={data.rails}/></group>;
}
