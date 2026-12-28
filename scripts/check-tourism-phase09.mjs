import assert from 'node:assert/strict';
import { createServer } from 'vite';
const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
try{
  const {newGame,normalizeGame}=await vite.ssrLoadModule('/src/state.ts');
  const {boundedAppeal,tourismDashboard}=await vite.ssrLoadModule('/src/systems/tourismDashboard.ts');
  const {villageAppeal}=await vite.ssrLoadModule('/src/village.ts');
  assert.ok(boundedAppeal(1000,25)<=25);
  assert.ok(boundedAppeal(2,25)-boundedAppeal(0,25)>boundedAppeal(102,25)-boundedAppeal(100,25));
  const state=newGame();state.money=1234;state.xp=50;const original=JSON.stringify(state);
  const first=tourismDashboard(state);assert.equal(JSON.stringify(state),original);assert.equal(first.legacyScore,villageAppeal(state));
  assert.equal(first.hotelCount,0);assert.equal(first.restaurantCount,0);assert.ok(first.score>=0&&first.score<=100);
  state.modelDecorations.push({id:'decor-hotel',kind:'hotel',x:4,y:5,rotation:0});
  assert.equal(tourismDashboard(state).hotelCount,0,'decorative hotel is not an operating hostel');
  const hostel=state.structures.find(item=>item.id==='hostel');hostel.unlocked=true;
  assert.equal(tourismDashboard(state).hotelCount,1);
  for(let i=0;i<1000;i++)state.modelDecorations.push({id:`tree-${i}`,kind:'cherry_tree',x:i,y:0,rotation:0});
  const before=JSON.stringify(state),result=tourismDashboard(state);
  assert.ok(result.breakdown.nature<=25);assert.ok(result.score<=100);
  assert.equal(JSON.stringify(state),before);assert.equal(state.money,1234);assert.equal(state.xp,50);
  const old=normalizeGame({money:321,xp:17,level:3});assert.equal(old.money,321);assert.equal(old.xp,17);assert.ok(Number.isFinite(tourismDashboard(old).score));
  console.log('Reference tourism score caps, diminishing returns, business separation and save preservation passed.');
}finally{await vite.close();}
