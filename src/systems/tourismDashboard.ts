import type { GameState } from '../state';
import { MODEL_CATALOG } from '../modelCatalog';
import { touristCount } from './tourists';
import { villageAppeal } from '../village';

export interface TourismDashboard {
  score:number;
  legacyScore:number;
  breakdown:{nature:number;decorations:number;food:number;lodging:number;transport:number;development:number};
  hotelCount:number;
  restaurantCount:number;
  simulatedTourists:number;
  recordedVisits:number;
  recordedVisitRevenue:number;
}
/** Bounded reference score, deliberately separate from the legacy payout formula. */
export function boundedAppeal(raw:number,cap:number):number {
  if(!Number.isFinite(raw)||raw<=0||!Number.isFinite(cap)||cap<=0)return 0;
  return cap*(1-Math.exp(-raw/cap));
}
export function tourismDashboard(state:GameState):TourismDashboard {
  let nature=0,decorations=0;
  for(const item of state.modelDecorations){
    const info=MODEL_CATALOG[item.kind];if(!info||info.utility)continue;
    if(info.group==='plants')nature+=2;
    else if(info.group==='landscape')decorations+=2;
    else decorations+=1;
  }
  decorations+=state.decorations.length*.5+state.houses.length;
  const hotelCount=state.structures.filter(item=>item.unlocked&&item.id==='hostel').length;
  const restaurantCount=state.structures.filter(item=>item.unlocked&&(item.id==='restaurant'||item.id==='fast_food')).length;
  const breakdown={
    nature:boundedAppeal(nature,25),decorations:boundedAppeal(decorations,15),
    food:boundedAppeal(restaurantCount*8,15),lodging:boundedAppeal(hotelCount*8,15),
    transport:boundedAppeal(2+state.bridges.length*3,10),
    development:boundedAppeal(state.unlockedDistrictLots.length*2+Math.max(0,state.level-1)*.4,20),
  };
  return {score:Math.round(Object.values(breakdown).reduce((sum,value)=>sum+value,0)),legacyScore:villageAppeal(state),breakdown,hotelCount,restaurantCount,
    simulatedTourists:touristCount(state,'high'),recordedVisits:state.tourism?.visits??0,recordedVisitRevenue:state.tourism?.revenue??0};
}
