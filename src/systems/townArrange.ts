import type { GameState } from '../state';
import { cellStatus, selectionFootprint, type Selection } from '../placement';
import { TOWN_LOTS, type DistrictId } from './townDistricts';

type BuildingSelection = Extract<Selection, {kind:'house'|'modelDecoration'|'structure'}>;
type Position = {x:number;y:number;rotation:number};
export type TownMove = { selection:BuildingSelection; before:Position; after:Position };

function building(state:GameState, selected:BuildingSelection) {
  if(selected.kind==='house')return state.houses.find(item=>item.id===selected.id);
  if(selected.kind==='structure')return state.structures.find(item=>item.id===selected.id&&item.unlocked);
  return state.modelDecorations.find(item=>item.id===selected.id);
}
function position(item:{x:number;y:number;rotation?:number}):Position {return {x:item.x,y:item.y,rotation:item.rotation||0};}
function matches(a:Position,b:Position){return a.x===b.x&&a.y===b.y&&a.rotation===b.rotation;}
function district(kind:string):DistrictId|null {
  if(['large','small','wooden','large_house','small_house','wooden_house','prairie_shed','pixel_cottage','fantasy_inn','log_cabin','country_cabin','alpine_chalet','alpine_church'].includes(kind))return 'chalet';
  if(['market','stand','fast_food','restaurant','town_house'].includes(kind))return 'commerce';
  if(['barn','open_barn','stable','coop','sheep'].includes(kind))return 'farm';
  if(['factory','forge','bakery','dairy'].includes(kind))return 'industry';
  if(['hotel','hostel'].includes(kind))return 'resort';
  return null;
}

export function planTownArrangement(state:GameState):TownMove[] {
  const draft=structuredClone(state), moves:TownMove[]=[];
  const items: {selection:BuildingSelection;kind:string}[] = [
    ...draft.houses.map(item=>({selection:{kind:'house' as const,id:item.id},kind:item.kind})),
    ...draft.modelDecorations.map(item=>({selection:{kind:'modelDecoration' as const,id:item.id},kind:item.kind})),
    ...draft.structures.filter(item=>item.unlocked).map(item=>({selection:{kind:'structure' as const,id:item.id},kind:item.id})),
  ];
  for(const entry of items){
    const area=district(entry.kind), item=building(draft,entry.selection);if(!area||!item)continue;
    const before=position(item), fp=selectionFootprint(draft,entry.selection);
    // Some old saves contain pre-existing overlaps or locked pads. Leave such
    // items in place so an undo never has to recreate an invalid placement.
    if(cellStatus(draft,before.x,before.y,entry.selection,fp,before.rotation)!=='free')continue;
    let target:Position|undefined;
    const west=area==='chalet'||area==='farm';
    for(const lot of TOWN_LOTS.filter(candidate=>candidate.districtId===area&&(west?candidate.x<0:candidate.x>=0))){
      const rotation=lot.x<0?0:2;
      for(let radius=0;radius<=4&&!target;radius++)for(let dy=-radius;dy<=radius&&!target;dy++)for(let dx=-radius;dx<=radius;dx++){
        if(Math.abs(dx)+Math.abs(dy)!==radius)continue;
        const x=lot.x+dx,y=lot.y+dy;
        if((lot.x<0&&x>=-2)||(lot.x>=0&&x<0)||(x>=0&&x<=9&&y>=0&&y<=8))continue;
        if(cellStatus(draft,x,y,entry.selection,fp,rotation)==='free'){target={x,y,rotation};break;}
      }
      if(target)break;
    }
    if(target&&!matches(before,target)){Object.assign(item,target);moves.push({selection:entry.selection,before,after:target});}
  }
  return moves;
}

// Undo is accepted only if every moved building is unchanged and all original
// footprints are still clear. Other gameplay state, queues and money stay intact.
export function applyTownMoves(state:GameState,moves:TownMove[],undo=false):boolean {
  const draft=structuredClone(state);
  for(const move of moves){const item=building(draft,move.selection);if(!item||!matches(position(item),undo?move.after:move.before))return false;}
  for(const move of moves){const item=building(draft,move.selection)!;item.x=10000;item.y=10000;}
  for(const move of moves){const item=building(draft,move.selection)!, target=undo?move.before:move.after;
    const fp=selectionFootprint(draft,move.selection);
    if(cellStatus(draft,target.x,target.y,move.selection,fp,target.rotation)!=='free')return false;
    Object.assign(item,target);
  }
  for(const move of moves)Object.assign(building(state,move.selection)!,undo?move.before:move.after);
  return true;
}
