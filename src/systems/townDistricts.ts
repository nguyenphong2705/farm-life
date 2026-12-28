import { addXp, giveItem, totalInventory, WATER_FACILITIES, ZONES, type GameState, type ZoneId } from '../state';
import { modelFootprint, newModelScale, type ModelKind } from '../modelCatalog';
import { cellStatus } from '../placement';

export type DistrictId = 'chalet' | 'commerce' | 'farm' | 'industry' | 'resort';
export interface TownObject { kind: ModelKind; x: number; y: number; rotation: number }
export interface DistrictLot {
  id: string; districtId: DistrictId; nameKey: string; requiredLevel: number; cost: number;
  passiveIncomePerMin: number; xpReward: number; x: number; y: number;
  buildings: TownObject[]; decorations: TownObject[];
}
export const DISTRICTS: Record<DistrictId, string> = {
  chalet:'Làng Chalet Ven Sông', commerce:'Phố Thương Mại & Ẩm Thực', farm:'Khu Trang Trại & Chăn Nuôi',
  industry:'Khu Nhà Máy & Chế Biến', resort:'Khu Nghỉ Dưỡng Alps',
};

function lot(id:string, districtId:DistrictId, nameKey:string, requiredLevel:number, x:number, y:number, kinds:ModelKind[]):DistrictLot {
  return { id, districtId, nameKey, requiredLevel, x, y, cost:500+requiredLevel*90,
    passiveIncomePerMin:Math.round(requiredLevel*1.5), xpReward:requiredLevel*5,
    buildings:kinds.map((kind,i)=>({kind,x:x+i*5,y,rotation:x<0?0:2})),
    decorations:[
      {kind:'straight_path',x,y:y+3,rotation:0},{kind:'straight_path',x:x+1,y:y+3,rotation:0},
      {kind:districtId==='farm'?'fence':districtId==='resort'?'purple_flowers':districtId==='commerce'?'yellow_flowers':'pink_flowers',x:x+2,y:y+3,rotation:0},
      {kind:'pine',x:x-2,y:y+3,rotation:0},
    ]
  };
}
export const TOWN_LOTS: DistrictLot[] = [
  lot('chalet_1','chalet','Chalet ven sông I',5,-9,-7,['wooden_house','well']),
  lot('chalet_2','chalet','Chalet ven sông II',15,-17,-7,['small_house']),
  lot('chalet_3','chalet','Chalet ven sông III',30,-16,0,['large_house']),
  lot('commerce_1','commerce','Phố thương mại I',20,12,-7,['market']),
  lot('commerce_2','commerce','Phố thương mại II',35,18,-7,['fast_food']),
  lot('commerce_3','commerce','Phố thương mại III',55,13,1,['restaurant','town_house']),
  lot('farm_1','farm','Trang trại I',35,-16,8,['barn']),
  lot('farm_2','farm','Trang trại II',55,-9,9,['open_barn','tank']),
  lot('farm_3','farm','Trang trại III',80,-17,16,['stable']),
  lot('industry_1','industry','Chế biến I',50,-20,-16,['factory']),
  lot('industry_2','industry','Chế biến II',80,-12,-16,['forge']),
  lot('industry_3','industry','Chế biến III',110,12,-16,['factory']),
  lot('resort_1','resort','Nghỉ dưỡng I',80,13,10,['hotel']),
  lot('resort_2','resort','Nghỉ dưỡng II',120,19,16,['large_house']),
  lot('resort_3','resort','Nghỉ dưỡng III',160,8,23,['town_house']),
  lot('south_chalet_1','chalet','Phố cổ phía Nam I',40,-20,33,['wooden_house']),
  lot('south_chalet_2','chalet','Phố cổ phía Nam II',65,-12,33,['small_house']),
  lot('south_market_1','commerce','Chợ đêm phía Nam',75,12,32,['market']),
  lot('south_dining_1','commerce','Quảng trường ẩm thực',95,20,32,['restaurant']),
  lot('south_industry_1','industry','Công nghiệp phía Nam I',105,-20,44,['factory']),
  lot('south_industry_2','industry','Công nghiệp phía Nam II',125,-12,44,['forge']),
  lot('south_resort_1','resort','Resort bờ suối',140,12,44,['hotel']),
  lot('south_resort_2','resort','Biệt thự phía Nam',160,20,44,['large_house']),
];

// Search in expanding rings, validating the complete footprint against a
// temporary copy. Existing items and locked farm plots are never moved.
function locate(state:GameState, item:TownObject): {x:number;y:number}|null {
  const fp=modelFootprint(item.kind,newModelScale(item.kind));
  for(let radius=0;radius<=4;radius++) for(let dy=-radius;dy<=radius;dy++) for(let dx=-radius;dx<=radius;dx++){
    if(Math.abs(dx)+Math.abs(dy)!==radius)continue;
    const x=item.x+dx,y=item.y+dy;
    if(item.y>=29&&y<29)continue;
    if ((item.x<0 && x>=-2)||(item.x>=0 && x<0)) continue;
    if(x>=0&&x<=9&&y>=0&&y<=8)continue;
    if(cellStatus(state,x,y,null,fp,item.rotation)==='free')return {x,y};
  }
  return null;
}

export type UnlockResult = 'ok'|'level'|'money'|'opened'|'space';
export function unlockTownLot(state:GameState, lot:DistrictLot):UnlockResult {
  if(state.unlockedDistrictLots.includes(lot.id))return 'opened';
  if(state.level<lot.requiredLevel)return 'level';
  if(state.money<lot.cost)return 'money';
  const draft=structuredClone(state);
  // Planning does not grant free zone unlocks; this copy checks collisions in
  // all zones without changing the player's unlockedZones.
  draft.unlockedZones=Object.keys(ZONES) as ZoneId[];
  const pending:GameState['modelDecorations']=[];
  const pendingWater:GameState['waterFacilities']=[];
  for(const [index,item] of [...lot.buildings,...lot.decorations].entries()){
    const id=`town:${lot.id}:${index}`;
    if(draft.modelDecorations.some(model=>model.id===id)||draft.waterFacilities.some(facility=>facility.id===id))return 'space';
    const position=locate(draft,item);
    if(!position){if(index<lot.buildings.length)return 'space';continue;}
    if(item.kind==='well'||item.kind==='tank'){
      const facility={id,kind:item.kind==='well'?'well' as const:'water_tank' as const,...position};
      draft.waterFacilities.push(facility);pendingWater.push(facility);
    } else {
      const model={id,kind:item.kind,...position,rotation:item.rotation,visualScale:newModelScale(item.kind)};
      draft.modelDecorations.push(model);pending.push(model);
    }
  }
  if(!pending.length&&!pendingWater.length)return 'space';
  settleTownIncome(state,Date.now());
  state.money-=lot.cost; addXp(state,lot.xpReward);
  state.modelDecorations.push(...pending);state.waterFacilities.push(...pendingWater);
  for(const facility of pendingWater)state.maxWater+=WATER_FACILITIES[facility.kind].capacity;
  state.unlockedDistrictLots.push(lot.id);
  return 'ok';
}

export function settleTownIncome(state:GameState,now:number):boolean {
  if(!Number.isFinite(now)||!Number.isFinite(state.townIncomeAt)||now<state.townIncomeAt){state.townIncomeAt=now;return false;}
  const minutes=Math.min(1440,Math.floor((now-state.townIncomeAt)/60000));
  if(minutes<1)return false;
  const rate=TOWN_LOTS.reduce((sum,lot)=>sum+(state.unlockedDistrictLots.includes(lot.id)&&state.modelDecorations.some(model=>model.id.startsWith(`town:${lot.id}:`)&&Number(model.id.slice(model.id.lastIndexOf(':')+1))<lot.buildings.length)?lot.passiveIncomePerMin:0),0);
  state.townIncomeAt=now-(now-state.townIncomeAt)%60000;
  let produced=false;
  for(const lot of TOWN_LOTS){
    if(!state.unlockedDistrictLots.includes(lot.id))continue;
    for(const [index,spec] of lot.buildings.entries()){
      const item=spec.kind==='barn'?'milk':spec.kind==='open_barn'?'egg':spec.kind==='stable'?'wool':null;
      if(!item||!state.modelDecorations.some(model=>model.id===`town:${lot.id}:${index}`&&model.kind===spec.kind))continue;
      const amount=Math.max(0,Math.min(minutes,state.maxStorage-totalInventory(state)));
      if(amount){giveItem(state,item,amount);produced=true;}
    }
  }
  if(rate)state.money+=rate*minutes;
  return rate>0||produced;
}
