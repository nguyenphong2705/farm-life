import type { GameState } from '../state';
import type { GraphicsPreset } from '../graphics/CinematicPostFX';
import { villageAppeal } from '../village';
import { recordQuest } from './quests';

export const TOURIST_LIMITS:Record<GraphicsPreset,number>={cinematic:55,ultra:55,high:35,medium:25,performance:18};
export const TOURIST_CYCLE_MS=90000;
const OFFSET_MS=2300;
const VISIT_PHASE=.4;
export type TouristDestination={id:string;x:number;z:number;reward:number};
export interface TouristPose {x:number;z:number;heading:number;walking:boolean;photo:boolean}
export interface TourismSession {lastAt:number;signature:string}

export function touristCount(state:GameState,preset:GraphicsPreset):number {
  const appeal=villageAppeal(state)+state.unlockedDistrictLots.length*3;
  return Math.min(TOURIST_LIMITS[preset],2+Math.floor(Math.sqrt(Math.max(0,appeal))*2));
}
const rewards:Record<string,number>={market:12,stand:12,fast_food:18,restaurant:28,hotel:40,hostel:40};
// Only venues near the southern pedestrian roads are reachable by this graph.
export function touristDestinations(state:GameState):TouristDestination[]{
  const result:TouristDestination[]=[];
  for(const model of state.modelDecorations){const reward=rewards[model.kind];if(reward&&model.y>=27&&model.y<=48&&Math.min(Math.abs(model.x+6.5),Math.abs(model.x-4.5))<=10)result.push({id:`m:${model.id}`,x:model.x,z:model.y,reward});}
  for(const structure of state.structures){const reward=rewards[structure.id];if(reward&&structure.unlocked&&structure.y>=27&&structure.y<=48&&Math.min(Math.abs(structure.x+6.5),Math.abs(structure.x-4.5))<=10)result.push({id:`s:${structure.id}`,x:structure.x,z:structure.y,reward});}
  return result.sort((a,b)=>a.id.localeCompare(b.id));
}
export function setTouristPose(out:TouristPose,index:number,now:number,destination:TouristDestination|undefined):void {
  const phase=((now+index*OFFSET_MS)%TOURIST_CYCLE_MS)/TOURIST_CYCLE_MS;
  if(!destination){
    out.photo=false;out.walking=true;
    if(phase<.22){out.x=5.23;out.z=46-(46-39.45)*phase/.22;out.heading=Math.PI;}
    else if(phase<.4){out.x=5.23-(5.23+7.23)*(phase-.22)/.18;out.z=39.45;out.heading=-Math.PI/2;}
    else if(phase<.55){out.x=-7.23;out.z=39.45;out.heading=Math.PI/2;out.walking=false;out.photo=true;}
    else if(phase<.73){out.x=-7.23+(5.23+7.23)*(phase-.55)/.18;out.z=39.45;out.heading=Math.PI/2;}
    else{out.x=5.23;out.z=39.45+(46-39.45)*(phase-.73)/.27;out.heading=0;}
    return;
  }
  const x=destination?(destination.x<0?-7.23:5.23):(index%2?-7.23:5.23);
  const end=destination?Math.max(30,Math.min(45,destination.z)):39;
  let ratio:number;
  if(phase<VISIT_PHASE){ratio=phase/VISIT_PHASE;out.walking=true;out.heading=Math.PI;}
  else if(phase<.58){ratio=1;out.walking=false;out.heading=destination?(destination.x<x?-Math.PI/2:Math.PI/2):0;}
  else{ratio=1-(phase-.58)/.42;out.walking=true;out.heading=0;}
  out.x=x;out.z=46+(end-46)*ratio;out.photo=!out.walking&&(!destination||index%4===0);
}

export function createTourismSession(now:number):TourismSession{return {lastAt:now,signature:''};}
// A session starts at the current time: no replay or offline rewards, and the
// transaction cursor advances before money is credited to avoid double payout.
export function settleTourism(state:GameState,session:TourismSession,now:number,preset:GraphicsPreset):number{
  const destinations=touristDestinations(state),signature=destinations.map(d=>d.id).join('|');
  if(!Number.isFinite(now)||now<session.lastAt||signature!==session.signature){session.lastAt=now;session.signature=signature;return 0;}
  const previous=Math.max(session.lastAt,now-15000);session.lastAt=now;
  if(!destinations.length)return 0;
  let revenue=0,visits=0;const count=touristCount(state,preset);
  for(let i=0;i<count;i++){
    if(i%4===0)continue; // Sightseers visit the bridge rather than a business.
    const offset=i*OFFSET_MS-TOURIST_CYCLE_MS*VISIT_PHASE;
    const events=Math.max(0,Math.floor((now+offset)/TOURIST_CYCLE_MS)-Math.floor((previous+offset)/TOURIST_CYCLE_MS));
    if(events){revenue+=destinations[i%destinations.length].reward*events;visits+=events;}
  }
  if(revenue){state.tourism??={visits:0,revenue:0};state.tourism.visits+=visits;state.tourism.revenue+=revenue;state.money+=revenue;recordQuest(state,'revenue',revenue,now);}
  return revenue;
}
