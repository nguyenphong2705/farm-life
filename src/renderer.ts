import { createRoot, type Root } from 'react-dom/client';
import { createElement } from 'react';
import * as THREE from 'three';
import { FarmScene, type SceneBridge } from './scene/FarmScene';
import type { BridgeKind, GameState } from './state';
import type { Selection } from './placement';
import type { CameraState } from './camera';
import type { CameraMode } from './graphics/CinematicCameraController';
import type { Footprint } from './placement';
import type { ModelKind } from './modelCatalog';
export type Camera = CameraState;
export class Renderer {
  player={x:2.1,y:2.7,tx:2.1,ty:2.7}; tile=72; origin={x:450,y:118}; root:Root; bridge:SceneBridge|null=null; lastRender=0; visualKey=''; canvas:HTMLCanvasElement;
  arranging = false; bridgeMode: BridgeKind | null = null; selection: Selection | null = null; preview: {x:number;y:number}|null=null; batchCells:{x:number;y:number;valid:boolean;selected?:boolean}[]=[];
  cameraMode:CameraMode='cinematic';
  previewModel:ModelKind|null=null;
  placementFootprint:Footprint={w:1,h:1};
  helperEnabled=false;
  helperChanged:()=>void=()=>{};
  constructor(canvas:HTMLCanvasElement){this.canvas=canvas;const mount=document.createElement('div');mount.className='scene3d';canvas.parentElement!.insertBefore(mount,canvas);this.root=createRoot(mount);}
  moveTo(x:number,y:number){this.player.tx=x;this.player.ty=y;}
  draw(state:GameState,cam:Camera,now:number){if(!this.bridge){this.bridge={state,player:this.player,camera:cam,cameraMode:this.cameraMode,placementFootprint:this.placementFootprint,helperEnabled:this.helperEnabled,helperChanged:this.helperChanged,arranging:false,bridgeMode:null,selection:null,preview:null};this.root.render(createElement(FarmScene,{bridge:this.bridge}));}this.bridge.state=state;this.bridge.camera=cam;this.bridge.cameraMode=this.cameraMode;this.bridge.placementFootprint=this.placementFootprint;this.bridge.helperEnabled=this.helperEnabled;this.bridge.helperChanged=this.helperChanged;this.bridge.arranging=this.arranging;this.bridge.bridgeMode=this.bridgeMode;this.bridge.selection=this.selection;this.bridge.preview=this.preview;this.bridge.previewModel=this.previewModel;this.bridge.batchCells=this.batchCells;if(now-this.lastRender>100){this.lastRender=now;const key=JSON.stringify([this.cameraMode,this.arranging,this.placementFootprint,this.bridgeMode,this.selection,this.preview,this.previewModel,this.batchCells,Math.floor(now/30000),state.weather,state.unlockedDistrictLots,state.money,state.helper,state.level,state.workers,state.sprinklers,state.boatOrder,state.unlockedPads,state.unlockedZones,state.bridges,state.waterFacilities,state.houses,state.modelDecorations,state.obstacles,state.decorations,state.plots.map(p=>[p.id,p.x,p.y,p.unlocked,p.crop,p.watered,p.plantedAt]),state.structures.map(s=>[s.id,s.unlocked,s.x,s.y,s.rotation,s.level])]);if(key!==this.visualKey){this.visualKey=key;this.root.render(createElement(FarmScene,{bridge:this.bridge}));}}}
  ray(mx:number,my:number){const camera=this.bridge?.camera3d;if(!camera)return null;const rect=this.canvas.getBoundingClientRect();camera.updateMatrixWorld();const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(mx/rect.width*2-1,1-my/rect.height*2),camera);return ray;}
  ground(mx:number,my:number,_cam:Camera){const ray=this.ray(mx,my);if(!ray)return null;const point=new THREE.Vector3();return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),point)?{x:point.x,y:point.z}:null;}
  hit(mx:number,my:number,cam:Camera,state:GameState){const ray=this.ray(mx,my),scene=this.bridge?.scene3d;if(ray&&scene){scene.updateMatrixWorld(true);for(const hit of ray.intersectObjects(scene.children,true)){const ids=hit.object.userData.townInstanceIds as string[]|undefined;if(ids&&hit.instanceId!==undefined&&ids[hit.instanceId])return {kind:'modelDecoration' as const,id:ids[hit.instanceId],d:0};let node:THREE.Object3D|null=hit.object;while(node){const item=node.userData.farmTarget as {kind:'plot'|'structure'|'zone'|'obstacle'|'well'|'waterFacility'|'house'|'modelDecoration'|'decoration'|'townLot';id:string|number}|undefined;if(item)return {...item,d:0};node=node.parent;}}}const p=this.ground(mx,my,cam);if(!p)return;let best:{kind:'plot'|'structure'|'pad'|'well'|'decoration';id:string|number;d:number}|undefined;const check=(x:number,y:number,kind:'plot'|'structure'|'pad'|'well'|'decoration',id:string|number,radius:number)=>{const d=Math.hypot(p.x-x,p.y-y);if(d<radius&&(!best||d<best.d))best={kind,id,d};};state.plots.forEach(v=>check(v.x,v.y,'plot',v.id,.6));state.decorations.forEach(v=>check(v.x,v.y,'decoration',v.id,.48));state.structures.filter(v=>v.unlocked).forEach(v=>check(v.x,v.y,'structure',v.id,.85));check(.2,4.6,'well','well',.65);([['east',3.7,3.7],['north',5.7,.2],['barnyard',7.8,2.5]] as [string,number,number][]).forEach(([id,x,y])=>{if(!state.unlockedPads.includes(id))check(x,y,'pad',id,.7)});return best;}
}
