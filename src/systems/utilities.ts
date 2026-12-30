import { MODEL_CATALOG, type UtilityKind } from '../modelCatalog';
import type { GameState } from '../state';

export const UTILITY_KINDS:readonly UtilityKind[]=['wind_generator','solar_array','hydro_plant','energy_storage','water_pump','water_reservoir'];
const MINUTE=60_000, MAX_OFFLINE_MINUTES=240;
export function isUtilityKind(kind:string):kind is UtilityKind{return (UTILITY_KINDS as readonly string[]).includes(kind);}
export function isUtilityModel(kind:string):boolean{return !!MODEL_CATALOG[kind as keyof typeof MODEL_CATALOG]?.utility;}
export function utilitySummary(state:GameState){
  const counts:Record<UtilityKind,number>={wind_generator:0,solar_array:0,hydro_plant:0,energy_storage:0,water_pump:0,water_reservoir:0};
  for(const item of state.modelDecorations){const kind=MODEL_CATALOG[item.kind]?.utility;if(kind)counts[kind]++;}
  return {counts,generation:counts.wind_generator*3+counts.solar_array*2+counts.hydro_plant*5,energyCapacity:20+counts.energy_storage*80,waterCapacity:20+counts.water_reservoir*40,pumps:counts.water_pump};
}
/** Aggregate whole-minute production; old buildings never consume this energy. */
export function settleUtilities(state:GameState,now:number):boolean {
  if(!Number.isFinite(now)||now<0)return false;
  const summary=utilitySummary(state),hasAssets=UTILITY_KINDS.some(kind=>summary.counts[kind]>0);
  if(!state.utility){if(!hasAssets)return false;state.utility={energy:0,water:0,lastAt:now};return true;}
  const store=state.utility;let changed=false;
  // Selling storage never deletes accumulated resources; an overfull store
  // simply stops accepting new production until it falls below capacity.
  const energy=Math.max(0,Math.floor(store.energy)),water=Math.max(0,Math.floor(store.water));
  if(store.energy!==energy||store.water!==water){store.energy=energy;store.water=water;changed=true;}
  if(now<store.lastAt){store.lastAt=now;return true;}
  if(!hasAssets)return changed;
  const elapsed=Math.floor((now-store.lastAt)/MINUTE);if(elapsed<1)return changed;
  const minutes=Math.min(elapsed,MAX_OFFLINE_MINUTES),available=store.energy+summary.generation*minutes;
  const pumpUnits=Math.min(summary.pumps*minutes,available,Math.max(0,Math.floor((summary.waterCapacity-store.water)/2)));
  store.energy=Math.min(Math.max(summary.energyCapacity,store.energy),available-pumpUnits);store.water+=pumpUnits*2;
  store.lastAt=elapsed>MAX_OFFLINE_MINUTES?now:store.lastAt+minutes*MINUTE;
  return true;
}
/** Close the previous production interval before changing the utility layout. */
export function checkpointUtilities(state:GameState,now:number):boolean {const changed=settleUtilities(state,now);if(state.utility&&state.utility.lastAt!==now){state.utility.lastAt=now;return true;}return changed;}
export function utilityLayoutChanged(a:Pick<GameState,'modelDecorations'>,b:Pick<GameState,'modelDecorations'>):boolean {
  const signature=(s:Pick<GameState,'modelDecorations'>)=>s.modelDecorations.filter(item=>isUtilityModel(item.kind)).map(item=>`${item.id}:${item.kind}`).sort().join('|');
  return signature(a)!==signature(b);
}
export function drawUtilityWater(state:GameState):number {
  if(!state.utility)return 0;
  const amount=Math.max(0,Math.min(state.utility.water,Math.floor(state.maxWater-state.water)));
  if(amount>0){state.utility.water-=amount;state.water+=amount;}return amount;
}
