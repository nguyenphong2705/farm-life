import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
try {
  const valley = await vite.ssrLoadModule('/src/scene/CinematicValley.ts');
  const stateModule = await vite.ssrLoadModule('/src/state.ts');
  const placement = await vite.ssrLoadModule('/src/placement.ts');
  const cameraModule = await vite.ssrLoadModule('/src/camera.ts');
  const { CinematicCameraController } = await vite.ssrLoadModule('/src/graphics/CinematicCameraController.ts');
  const farming = await vite.ssrLoadModule('/src/systems/swipeFarming.ts');
  const dims={totalSize:150,flatHalfWidth:34,flatHalfDepth:45,centerZ:15,riverCenterX:-1.5,riverHalfWidth:.7,segments:128};
  for(let x=-24;x<=23;x++) for(let z=-20;z<=46;z++) assert.equal(valley.sampleValleyHeight(x,z,dims),0,`construction terrain ${x},${z}`);
  const geo=new THREE.BoxGeometry(1,1,1), material=new THREE.MeshBasicMaterial();
  const forest=valley.scatterAlpineInstances(new THREE.Mesh(geo,material),400,dims,{minScale:.5,maxScale:1.5,maxSlope:2,minHeight:.05,maxHeight:110,seed:123,clusteredForest:true});
  const matrix=new THREE.Matrix4(), point=new THREE.Vector3();
  assert.ok(forest.count>0);
  for(let i=0;i<forest.count;i++){forest.getMatrixAt(i,matrix);point.setFromMatrixPosition(matrix);assert.ok(point.x < -25 || point.x > 24 || point.z < -21 || point.z > 47,'scenery intersects grid');}
  forest.dispose();geo.dispose();material.dispose();
  const state=stateModule.newGame();state.unlockedZones.push('west_bank');
  assert.equal(placement.cellStatus(state,-1,2,null),'occupied');
  assert.equal(placement.crossingRow(state,4,4),4);
  const plot=state.plots[0];const now=1_000_000;
  const free=[];for(let x=0;x<=9;x++)for(let y=0;y<=8;y++)if(placement.cellStatus(state,x,y,{kind:'plot',id:plot.id})==='free')free.push({x,y});
  assert.ok(free.length>0,'an unlocked placement cell remains available');
  const original={x:plot.x,y:plot.y};Object.assign(plot,free[0]);
  assert.equal(placement.cellStatus(state,plot.x,plot.y,{kind:'plot',id:plot.id}),'free');
  Object.assign(plot,original);
  assert.equal(farming.applySwipeAction(state,plot,'plant','carrot',now)?.action,'plant');
  assert.equal(farming.applySwipeAction(state,plot,'harvest','carrot',now+20_000)?.action,'harvest');
  assert.equal(state.inventory.carrot,1);
  const view=cameraModule.createCamera();cameraModule.panCamera(view,10,10);cameraModule.zoomCamera(view,2);cameraModule.orbitCamera(view,.1,.1);
  const camera=new THREE.PerspectiveCamera(38,1,.1,2500);const controller=new CinematicCameraController(camera);
  for(const mode of ['cinematic','topDown','follow','photo']) assert.ok(Number.isFinite(controller.update(.016,view,mode,{x:2,y:3})));
  console.log('Terrain bounds, scatter, river crossing, harvesting and camera checks passed.');
} finally { await vite.close(); }
