import { createRoot, type Root } from 'react-dom/client';
import { createElement } from 'react';
import * as THREE from 'three';
import { FarmScene, type SceneBridge } from './scene/FarmScene';
import type { GameState } from './state';
import type { Selection } from './placement';
export interface Camera {x:number;y:number;zoom:number}
export class Renderer {
  player={x:2.1,y:2.7,tx:2.1,ty:2.7}; tile=72; origin={x:450,y:118}; root:Root; bridge:SceneBridge|null=null; lastRender=0; visualKey=''; canvas:HTMLCanvasElement;
  arranging = false; selection: Selection | null = null; preview: {x:number;y:number}|null=null;
  constructor(canvas:HTMLCanvasElement){this.canvas=canvas;const mount=document.createElement('div');mount.className='scene3d';canvas.parentElement!.insertBefore(mount,canvas);this.root=createRoot(mount);}
  moveTo(x:number,y:number){this.player.tx=x;this.player.ty=y;}
  draw(state:GameState,cam:Camera,now:number){if(!this.bridge){this.bridge={state,player:this.player,camera:cam,arranging:false,selection:null,preview:null};this.root.render(createElement(FarmScene,{bridge:this.bridge}));}this.bridge.state=state;this.bridge.camera=cam;this.bridge.arranging=this.arranging;this.bridge.selection=this.selection;this.bridge.preview=this.preview;if(now-this.lastRender>100){this.lastRender=now;const key=JSON.stringify([this.arranging,this.selection,this.preview,Math.floor(now/30000),state.weather,state.sprinklers,state.boatOrder,state.unlockedPads,state.unlockedZones,state.obstacles,state.decorations,state.plots.map(p=>[p.id,p.x,p.y,p.unlocked,p.crop,p.watered,p.plantedAt]),state.structures.map(s=>[s.id,s.unlocked,s.x,s.y,s.rotation,s.level])]);if(key!==this.visualKey){this.visualKey=key;this.root.render(createElement(FarmScene,{bridge:this.bridge}));}}}
  ray(mx:number,my:number){const camera=this.bridge?.camera3d;if(!camera)return null;const rect=this.canvas.getBoundingClientRect();camera.updateMatrixWorld();const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(mx/rect.width*2-1,1-my/rect.height*2),camera);return ray;}
  ground(mx:number,my:number,_cam:Camera){const ray=this.ray(mx,my);if(!ray)return null;const point=new THREE.Vector3();return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),point)?{x:point.x,y:point.z}:null;}
  hit(mx:number,my:number,cam:Camera,state:GameState){const ray=this.ray(mx,my),scene=this.bridge?.scene3d;if(ray&&scene){scene.updateMatrixWorld(true);for(const hit of ray.intersectObjects(scene.children,true)){let node:THREE.Object3D|null=hit.object;while(node){const item=node.userData.farmTarget as {kind:'plot'|'structure'|'zone'|'obstacle';id:string|number}|undefined;if(item)return {...item,d:0};node=node.parent;}}}const p=this.ground(mx,my,cam);if(!p)return;let best:{kind:'plot'|'structure'|'pad'|'well';id:string|number;d:number}|undefined;const check=(x:number,y:number,kind:'plot'|'structure'|'pad'|'well',id:string|number,radius:number)=>{const d=Math.hypot(p.x-x,p.y-y);if(d<radius&&(!best||d<best.d))best={kind,id,d};};state.plots.forEach(v=>check(v.x,v.y,'plot',v.id,.6));state.structures.filter(v=>v.unlocked).forEach(v=>check(v.x,v.y,'structure',v.id,.85));check(.2,4.6,'well','well',.65);([['east',3.7,3.7],['north',5.7,.2],['barnyard',7.8,2.5]] as [string,number,number][]).forEach(([id,x,y])=>{if(!state.unlockedPads.includes(id))check(x,y,'pad',id,.7)});return best;}
}
