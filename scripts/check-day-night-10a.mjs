import assert from 'node:assert/strict';
import { createServer } from 'vite';

const storage=new Map();
globalThis.localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};
globalThis.window=new EventTarget();
if(!globalThis.CustomEvent)globalThis.CustomEvent=class extends Event{constructor(type,init){super(type);this.detail=init?.detail;}};
const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
try{
  const cycle=await vite.ssrLoadModule('/src/graphics/dayNightCycle.ts');
  const mood=await vite.ssrLoadModule('/src/graphics/moodSettings.ts');
  const {newGame,normalizeGame}=await vite.ssrLoadModule('/src/state.ts');
  const day=cycle.DAY_CYCLE_MS;
  assert.equal(cycle.isDayNightEnabled(),true);
  assert.equal(cycle.sampleDayNight(0).from,'moonlight');
  assert.equal(cycle.sampleDayNight(day*.28).from,'dawn');
  assert.equal(cycle.sampleDayNight(day*.45).from,'alpineDay');
  assert.equal(cycle.sampleDayNight(day*.79).from,'sunset');
  assert.deepEqual(cycle.sampleDayNight(1234),cycle.sampleDayNight(day+1234));
  for(let i=0;i<1000;i++){const sample=cycle.sampleDayNight(day*i/1000);assert.ok(sample.mix>=0&&sample.mix<=1);}
  let notifications=0;const stop=cycle.onDayNightChange(()=>notifications++);
  cycle.setDayNightEnabled(false);assert.equal(storage.get('farm-day-night-cycle'),'0');
  cycle.setDayNightEnabled(true);mood.setLightingMood('sunset');assert.equal(cycle.isDayNightEnabled(),false);assert.equal(mood.getLightingMood(),'sunset');assert.equal(storage.get('farm-lighting-mood'),'sunset');
  stop();assert.equal(notifications,3);
  const original=newGame(),before=JSON.stringify(original);for(let i=0;i<100;i++)cycle.sampleDayNight(i*1000);assert.equal(JSON.stringify(original),before);
  const loaded=normalizeGame(JSON.parse(before));for(const key of ['money','xp','level','plots','structures','weather'])assert.deepEqual(loaded[key],original[key]);
  console.log('Day/night cycle, manual override, preferences and legacy-save checks passed.');
}finally{await vite.close();}
