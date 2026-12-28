import assert from 'node:assert/strict';
import { createServer } from 'vite';
const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
try{
  const {newGame,normalizeGame}=await vite.ssrLoadModule('/src/state.ts');
  const {UTILITY_KINDS,utilitySummary,settleUtilities,checkpointUtilities,drawUtilityWater,utilityLayoutChanged}=await vite.ssrLoadModule('/src/systems/utilities.ts');
  const {MODEL_CATALOG}=await vite.ssrLoadModule('/src/modelCatalog.ts');
  const {villageAppeal}=await vite.ssrLoadModule('/src/village.ts');
  const {cellStatus}=await vite.ssrLoadModule('/src/placement.ts');
  const {constructionSnapshot,applyConstructionChange}=await vite.ssrLoadModule('/src/constructionHistory.ts');
  const state=newGame(),legacy=JSON.parse(JSON.stringify(state)),start=100_000;
  assert.equal(settleUtilities(state,start),false);assert.equal(state.utility,undefined);
  const add=(kind,id=kind)=>state.modelDecorations.push({id,kind,x:4,y:4,rotation:0});
  const baselineAppeal=villageAppeal(state);add('wind_generator');add('water_pump');
  assert.equal(villageAppeal(state),baselineAppeal);assert.equal(settleUtilities(state,start),true);
  assert.equal(settleUtilities(state,start+60_000),true);assert.equal(state.utility.energy,2);assert.equal(state.utility.water,2);
  state.water=0;assert.equal(drawUtilityWater(state),2);assert.equal(state.water,2);assert.equal(drawUtilityWater(state),0);
  const oldLayout={modelDecorations:structuredClone(state.modelDecorations)};checkpointUtilities(state,start+90_000);add('solar_array');checkpointUtilities(state,start+90_000);
  assert.ok(utilityLayoutChanged(oldLayout,state));assert.equal(settleUtilities(state,start+120_000),false);
  assert.equal(settleUtilities(state,start+150_000),true);assert.equal(state.utility.energy,6);
  const withoutPower=newGame();withoutPower.modelDecorations.push({id:'p',kind:'water_pump',x:0,y:0,rotation:0});settleUtilities(withoutPower,start);settleUtilities(withoutPower,start+10*60_000);assert.equal(withoutPower.utility.water,0);
  const offline=newGame();offline.modelDecorations.push({id:'w',kind:'wind_generator',x:0,y:0,rotation:0});for(let i=0;i<10;i++)offline.modelDecorations.push({id:`s${i}`,kind:'energy_storage',x:i,y:0,rotation:0});
  settleUtilities(offline,start);settleUtilities(offline,start+1000*60_000);assert.equal(offline.utility.energy,720);assert.equal(settleUtilities(offline,start+1000*60_000),false);
  offline.utility.energy=400;offline.utility.water=35;offline.modelDecorations=[];settleUtilities(offline,start+1001*60_000);assert.equal(offline.utility.energy,400);assert.equal(offline.utility.water,35);
  assert.equal(utilitySummary(offline).energyCapacity,20);
  for(const kind of UTILITY_KINDS){assert.equal(MODEL_CATALOG[kind].utility,kind);assert.ok(MODEL_CATALOG[kind].cost>0);}
  const loaded=normalizeGame(legacy);assert.equal(loaded.utility,undefined);for(const key of ['money','xp','level','plots','structures','productionQueues','workers'])assert.deepEqual(loaded[key],legacy[key]);
  const roundtrip=normalizeGame(JSON.parse(JSON.stringify(offline)));assert.deepEqual(roundtrip.utility,offline.utility);
  const history=newGame();history.money=2000;const footprint=MODEL_CATALOG.wind_generator.footprint,places=[];
  for(let x=0;x<10;x++)for(let y=0;y<9;y++)if(cellStatus(history,x,y,null,footprint)==='free')places.push({x,y});assert.ok(places.length);
  const before=constructionSnapshot(history);history.money-=MODEL_CATALOG.wind_generator.cost;history.modelDecorations.push({id:'undo-wind',kind:'wind_generator',...places[0],rotation:0});checkpointUtilities(history,start);
  const purchase={before,after:constructionSnapshot(history)};settleUtilities(history,start+5*60_000);assert.equal(history.utility.energy,15);
  checkpointUtilities(history,start+5*60_000);assert.ok(applyConstructionChange(history,purchase,'undo'));checkpointUtilities(history,start+5*60_000);assert.equal(history.utility.energy,15);
  checkpointUtilities(history,start+25*60_000);assert.ok(applyConstructionChange(history,purchase,'redo'));checkpointUtilities(history,start+25*60_000);assert.equal(history.utility.energy,15);
  console.log('11A utility production, pump, storage, offline cap, layout checkpoints and save checks passed.');
}finally{await vite.close();}
