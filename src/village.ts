import type { GameState } from './state';
import { MODEL_CATALOG } from './modelCatalog';

export const TRAIN_CYCLE_MS=180000;
export const TRAIN_STOP_START=60000;
export const TRAIN_STOP_END=100000;
export function trainVisit(now:number){const cycle=Math.floor(now/TRAIN_CYCLE_MS),phase=now%TRAIN_CYCLE_MS;return {cycle,atStation:phase>=TRAIN_STOP_START&&phase<TRAIN_STOP_END};}
export function trainProgress(now:number){const phase=now%TRAIN_CYCLE_MS;if(phase<TRAIN_STOP_START)return .25*phase/TRAIN_STOP_START;if(phase<TRAIN_STOP_END)return .25;return .25+.75*(phase-TRAIN_STOP_END)/(TRAIN_CYCLE_MS-TRAIN_STOP_END);}
export function villageAppeal(state:GameState){return state.houses.length*2+state.modelDecorations.filter(item=>!MODEL_CATALOG[item.kind]?.procedural&&!MODEL_CATALOG[item.kind]?.utility).length+state.structures.filter(s=>s.unlocked&&['hostel','restaurant','bakery','stand','fast_food'].includes(s.id)).length*5;}
export const ARTISAN_RECIPES={
  swiss_cheese:{name:'Phô mai Thụy Sĩ',building:'dairy',needs:{milk:2},seconds:45},
  butter:{name:'Bơ tươi',building:'dairy',needs:{milk:2},seconds:35},
  strawberry_jam:{name:'Mứt dâu',building:'bakery',needs:{strawberry:3},seconds:40},
  strawberry_tart:{name:'Bánh tart dâu',building:'bakery',needs:{strawberry:2,corn:2},seconds:60},
  hot_bread:{name:'Bánh mì nóng',building:'bakery',needs:{egg:1,milk:1,corn:2},seconds:60}
} as const;
export type ArtisanRecipe=keyof typeof ARTISAN_RECIPES;
export function villageState(state:GameState){
  const today=new Date().toISOString().slice(0,10);
  if(!state.village||!Array.isArray(state.village.artisan)||!Array.isArray(state.village.questsClaimed))state.village={trainClaimedCycle:-1,artisan:[],questDay:today,questsClaimed:[]};
  if(state.village.questDay!==today){state.village.questDay=today;state.village.questsClaimed=[];}
  return state.village;
}
