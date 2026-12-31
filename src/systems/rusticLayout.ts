import type { GameState, ModelDecoration } from '../state';
import { cellStatus } from '../placement';
import { modelFootprint, type ModelKind } from '../modelCatalog';

// One-off layout for the farm shown in the reference image. Work on a copy so
// that a missing object or a blocked destination never leaves a partial move.
const MOVE_MODELS = [
  'town:industry_1:0', 'town:industry_2:0',
  'town:chalet_2:0', 'town:chalet_3:0', 'town:south_chalet_2:0',
  'town:resort_2:0', 'town:south_resort_2:0',
  'town:farm_1:0', 'town:farm_2:0',
];
const MOVE_STRUCTURES = ['bakery', 'dairy'] as const;
const MOVE_WATER = ['town:farm_2:1', '7ebc1298-d007-413b-8ded-8a33bcf48761'];
const ADD: ModelKind[] = ['log_cabin', 'country_cabin', 'prairie_shed', 'pixel_cottage', 'fantasy_inn', 'windmill_tower', 'windmill_mill', 'windmill_country', 'stable', 'open_barn'];

export function prepareRusticLayout(state:GameState):GameState|null {
  const draft=structuredClone(state);
  const models=MOVE_MODELS.map(id=>draft.modelDecorations.find(item=>item.id===id));
  const structures=MOVE_STRUCTURES.map(id=>draft.structures.find(item=>item.id===id&&item.unlocked));
  const water=MOVE_WATER.map(id=>draft.waterFacilities.find(item=>item.id===id));
  if(models.some(v=>!v)||structures.some(v=>!v)||water.some(v=>!v))return null;
  // Remove moving objects from collision checks, then add each back after it
  // has found a free destination. All coordinates stay in unlocked zones.
  draft.modelDecorations=draft.modelDecorations.filter(v=>!MOVE_MODELS.includes(v.id));
  draft.structures=draft.structures.filter(v=>!MOVE_STRUCTURES.includes(v.id as typeof MOVE_STRUCTURES[number]));
  draft.waterFacilities=draft.waterFacilities.filter(v=>!MOVE_WATER.includes(v.id));
  const find=(selection:Parameters<typeof cellStatus>[3], x0:number,y0:number, xMin:number,xMax:number,yMin:number,yMax:number)=>{
    const cells:{x:number;y:number}[]=[];
    for(let y=yMin;y<=yMax;y++)for(let x=xMin;x<=xMax;x++)cells.push({x,y});
    cells.sort((a,b)=>Math.hypot(a.x-x0,a.y-y0)-Math.hypot(b.x-x0,b.y-y0));
    return cells.find(p=>cellStatus(draft,p.x,p.y,selection)==='free');
  };
  for(const [i,item] of models.entries()){
    if(!item)return null;
    draft.modelDecorations.push(item);
    const p=find({kind:'modelDecoration',id:item.id},9+(i%3)*5,17+Math.floor(i/3)*6,1,22,9,37);
    if(!p)return null;Object.assign(item,p);
  }
  for(const [i,item] of structures.entries()){
    if(!item)return null;draft.structures.push(item);
    const p=find({kind:'structure',id:item.id},10+i*6,31,1,22,9,37);
    if(!p)return null;Object.assign(item,p);
  }
  for(const item of water){
    if(!item)return null;draft.waterFacilities.push(item);
    const p=find({kind:'waterFacility',id:item.id},20,29,1,22,9,37);
    if(!p)return null;Object.assign(item,p);
  }
  for(const [i,kind] of ADD.entries()){
    const item:ModelDecoration={id:`rustic-layout:${i}`,kind,x:0,y:0,rotation:0,visualScale:1};
    if(draft.modelDecorations.some(v=>v.id===item.id))return null;
    // Validate the complete footprint against the current draft.
    const cells:{x:number;y:number}[]=[];
    const x0=-20+(i%3)*6,y0=-12+Math.floor(i/3)*9;
    for(let y=-18;y<=35;y++)for(let x=-23;x<=-4;x++)cells.push({x,y});
    cells.sort((a,b)=>Math.hypot(a.x-x0,a.y-y0)-Math.hypot(b.x-x0,b.y-y0));
    const p=cells.find(p=>cellStatus(draft,p.x,p.y,null,modelFootprint(kind,1),0)==='free');
    if(!p)return null;Object.assign(item,p);draft.modelDecorations.push(item);
  }
  return draft;
}
