import assert from 'node:assert/strict';
import { createServer } from 'vite';
const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
try {
  const {setVisualActorPose,withinVisualDistance}=await vite.ssrLoadModule('/src/systems/visualMotion.ts');
  const {LIVING_LIMITS}=await vite.ssrLoadModule('/src/scene/LivingActors.tsx');
  const {setTouristPose,TOURIST_LIMITS}=await vite.ssrLoadModule('/src/systems/tourists.ts');
  const {newGame}=await vite.ssrLoadModule('/src/state.ts');
  const {trainVisit}=await vite.ssrLoadModule('/src/village.ts');
  const pose={x:0,y:0,z:0,heading:0,activity:'idle'}, activities=new Set();
  for(const kind of ['resident','carrier','cyclist','animal','bird'])for(let t=0;t<120;t++){
    setVisualActorPose(pose,kind,0,t);activities.add(pose.activity);
    assert.ok([pose.x,pose.y,pose.z,pose.heading].every(Number.isFinite));
    if(kind==='bird')assert.ok(pose.y>=8);
    else if(kind==='animal')assert.ok(Math.abs(pose.x)>=29);
    else assert.ok(pose.z>=30&&pose.z<=45);
  }
  for(const action of ['idle','walking','working','resting','traveling'])assert.ok(activities.has(action),action);
  assert.ok(withinVisualDistance(3,4,0,0,5));assert.ok(!withinVisualDistance(3,4,0,0,4));
  const names=['performance','medium','high','ultra','cinematic'];let previous=0;
  for(const name of names){const c=LIVING_LIMITS[name],count=c.residents+c.carriers+c.cyclists+c.animals+c.birds;assert.ok(count>=previous);assert.ok(c.distance>0&&TOURIST_LIMITS[name]>0);previous=count;}
  const state=newGame(),before=JSON.stringify(state),tourist={x:0,z:0,heading:0,walking:false,photo:false};
  for(let i=0;i<100;i++){setTouristPose(tourist,i,100_000+i*1000,undefined);setVisualActorPose(pose,'resident',i,i);}
  assert.equal(JSON.stringify(state),before);assert.equal(trainVisit(60_000).atStation,true);assert.equal(trainVisit(110_000).atStation,false);
  console.log('08A activity states, waypoint bounds, distance checks, preset limits and train schedule passed.');
} finally {await vite.close();}
