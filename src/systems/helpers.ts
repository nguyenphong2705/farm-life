import { CROPS, statusOf, totalInventory, type GameState, type Plot } from '../state';
import { crossingRow } from '../placement';
import { applySwipeAction, type SwipeAction, type SwipeResult } from './swipeFarming';

export interface HelperContract { until:number; water:boolean; harvest:boolean; plant:boolean }
export function helperActive(state:GameState,now=Date.now()):boolean{return !!state.helper&&state.helper.until>now;}
export function helperIsFull(state:GameState,now=Date.now()):boolean {
  return !!state.helper?.harvest&&helperActive(state,now)&&totalInventory(state)>=state.maxStorage&&state.plots.some(p=>p.unlocked&&p.crop&&statusOf(p,now)==='ready');
}
export function selectHelperTarget(state:GameState,position:{x:number;y:number},now:number):{plot:Plot;action:SwipeAction}|null {
  const helper=state.helper;if(!helper||helper.until<=now)return null;
  const candidates:{plot:Plot;action:SwipeAction;distance:number}[]=[];
  for(const plot of state.plots){
    if(!plot.unlocked)continue;
    const opposite=(position.x < -2 && plot.x >= 0)||(position.x >= 0 && plot.x < -2);
    if(opposite&&crossingRow(state,position.y,plot.y)===null)continue;
    const ready=plot.crop&&statusOf(plot,now)==='ready';
    const action:SwipeAction|null=ready&&helper.harvest&&totalInventory(state)<state.maxStorage?'harvest':plot.crop&&!ready&&!plot.watered&&helper.water&&state.water>0?'water':!plot.crop&&helper.plant&&state.money>=CROPS[state.workerCrop].seed?'plant':null;
    if(action)candidates.push({plot,action,distance:Math.hypot(position.x-plot.x,position.y-plot.y)});
  }
  candidates.sort((a,b)=>a.distance-b.distance);return candidates[0]||null;
}
export function performHelperWork(state:GameState,target:{plot:Plot;action:SwipeAction},now:number):SwipeResult|null {
  if(!helperActive(state,now))return null;
  return applySwipeAction(state,target.plot,target.action,state.workerCrop,now);
}
