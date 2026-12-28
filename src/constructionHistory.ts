import type { GameState } from './state';
import { editableItems, groupPositions, selectionKey, validateGroup } from './batchEdit';

const keys = ['plots','decorations','structures','houses','modelDecorations','waterFacilities'] as const;
type CollectionKey = typeof keys[number];
export type ConstructionSnapshot = Pick<GameState, CollectionKey|'money'|'maxWater'>;
export interface ConstructionChange { before:ConstructionSnapshot; after:ConstructionSnapshot }
export function constructionSnapshot(state:GameState):ConstructionSnapshot {
  return structuredClone({plots:state.plots,decorations:state.decorations,structures:state.structures,houses:state.houses,modelDecorations:state.modelDecorations,waterFacilities:state.waterFacilities,money:state.money,maxWater:state.maxWater});
}

/** Apply only changed objects and deltas, after validating the entire destination. */
export function applyConstructionChange(state:GameState, entry:ConstructionChange, direction:'undo'|'redo'):boolean {
  const source=direction==='undo'?entry.after:entry.before, target=direction==='undo'?entry.before:entry.after;
  const changes:{key:CollectionKey;id:string|number;source:unknown;target:unknown}[]=[];
  for(const key of keys){
    const old=new Map((source[key] as {id:string|number}[]).map(v=>[v.id,v]));
    const next=new Map((target[key] as {id:string|number}[]).map(v=>[v.id,v]));
    for(const id of new Set([...old.keys(),...next.keys()])){
      const a=old.get(id),b=next.get(id);if(JSON.stringify(a)!==JSON.stringify(b))changes.push({key,id,source:a,target:b});
    }
  }
  const money=state.money+target.money-source.money, maxWater=state.maxWater+target.maxWater-source.maxWater;
  if(!Number.isFinite(money)||money<0||maxWater<0||state.water>maxWater)return false;
  for(const change of changes){const item=(state[change.key] as {id:string|number}[]).find(v=>v.id===change.id);if(JSON.stringify(item)!==JSON.stringify(change.source))return false;}
  const candidate={...state} as GameState;
  for(const key of keys) (candidate[key] as {id:string|number}[])=[...(state[key] as {id:string|number}[])];
  for(const change of changes){const list=candidate[change.key] as {id:string|number}[],index=list.findIndex(v=>v.id===change.id);if(index>=0)list.splice(index,1);if(change.target)list.push(structuredClone(change.target) as {id:string|number});}
  const changedIds=new Set(changes.map(change=>`${({plots:'plot',decorations:'decoration',structures:'structure',houses:'house',modelDecorations:'modelDecoration',waterFacilities:'waterFacility'} as const)[change.key]}:${change.id}`));
  const restored=editableItems(candidate).filter(item=>changedIds.has(selectionKey(item.selection)));
  if(restored.length){const positions=groupPositions(restored,restored[0],restored[0],0);if(!validateGroup(candidate,restored,positions).every(Boolean))return false;}
  for(const key of keys) (state[key] as {id:string|number}[])=candidate[key] as {id:string|number}[];
  state.money=money;state.maxWater=maxWater;return true;
}
