import type { BridgeKind, GameState, StructureId } from './state';

export type Selection = { kind: 'plot'; id: number } | { kind: 'structure'; id: StructureId } | { kind: 'waterFacility'; id: string } | { kind: 'house'; id: string } | { kind: 'modelDecoration'; id: string } | { kind: 'decoration'; id: number };
export function zoneAt(x:number,y:number) {
  if (x>=-18 && x<=-11 && y>=-9 && y<=17) return 'west_meadow';
  if (x>=-10 && x<=-3 && y>=-9 && y<=17) return 'west_bank';
  if (x>=10 && x<=17 && y>=-9 && y<=17) return 'east_hills';
  if (x>=-18 && x<=17 && y>=18 && y<=22) return 'south_meadow';
  if (x>=-18 && x<=17 && y>=-14 && y<=-10) return 'north_highlands';
  if (x>=0 && x<=9 && y>=0 && y<=8) return 'center';
  if (x>=0 && x<=9 && y>=-9 && y<=-1) return 'north_orchard';
  if (x>=0 && x<=9 && y>=9 && y<=17) return 'south_dock';
  return null;
}
export type CellStatus = 'free' | 'locked' | 'occupied';

function cellStatusSingle(state: GameState, x: number, y: number, selected: Selection | null): CellStatus {
  const zone = zoneAt(x,y); if (!zone) return 'occupied'; if (!state.unlockedZones.includes(zone)) return 'locked';
  if (state.modelDecorations.some(d=>!(selected?.kind==='modelDecoration'&&selected.id===d.id)&&Math.hypot(d.x-x,d.y-y)<1)) return 'occupied';
  if (state.houses.some(h=>!(selected?.kind==='house'&&selected.id===h.id)&&Math.hypot(h.x-x,h.y-y)<1.2)) return 'occupied';
  if (state.waterFacilities.some(f=>!(selected?.kind==='waterFacility'&&selected.id===f.id)&&Math.hypot(f.x-x,f.y-y)<1)) return 'occupied';
  if (state.sprinklers.some(o=>o.x===x && o.y===y)) return 'occupied';
  if (state.obstacles.some(o=>o.x===x && o.y===y) || state.decorations.some(o=>!(selected?.kind==='decoration'&&selected.id===o.id)&&o.x===x && o.y===y)) return 'occupied';
  const plots = state.plots.filter(p => !(selected?.kind === 'plot' && selected.id === p.id) && Math.hypot(p.x-x,p.y-y)<.8);
  if (plots.some(p => !p.unlocked)) return 'locked';
  if (plots.length || state.structures.some(s => { if(!s.unlocked || (selected?.kind === 'structure' && selected.id === s.id))return false; if(s.id==='hostel'){const rotated=(s.rotation||0)%2!==0;const dx=Math.abs(s.x-x),dy=Math.abs(s.y-y);return rotated?dx<1.2&&dy<2.1:dx<2.1&&dy<1.2;} return Math.hypot(s.x-x,s.y-y)<1.2; })) return 'occupied';
  if (Math.hypot(x-.2,y-4.6)<1.2) return 'occupied';
  if (([['east',3.7,3.7],['north',5.7,.2],['barnyard',7.8,2.5]] as [string,number,number][]).some(([id,px,py])=>!state.unlockedPads.includes(id)&&Math.hypot(x-px,y-py)<1.2)) return 'locked';
  return 'free';
}

// Hostel is longer than one cell; its footprint turns with the building.
export function cellStatus(state: GameState, x:number, y:number, selected:Selection|null):CellStatus {
  const center=cellStatusSingle(state,x,y,selected);
  if(center!=='free'||selected?.kind!=='structure'||selected.id!=='hostel') return center;
  const hostel=state.structures.find(s=>s.id==='hostel');
  const rotated=(hostel?.rotation||0)%2!==0;
  for(const offset of [-1,1]){
    const status=cellStatusSingle(state,x+(rotated?0:offset),y+(rotated?offset:0),selected);
    if(status!=='free')return status;
  }
  return 'free';
}

// The stream runs between x=-2 and x=-1. Both banks must be unlocked and clear.
export function bridgeStatus(state:GameState,x:number,y:number,kind:BridgeKind):CellStatus {
  if ((x!==-2 && x!==-1) || !Number.isInteger(y)) return 'occupied';
  const radius=kind==='wide'?1:0;
  for (let row=y-radius;row<=y+radius;row++) {
    const west=zoneAt(-3,row),east=zoneAt(0,row);
    if (!west || !east) return 'occupied';
    if (!state.unlockedZones.includes(west)||!state.unlockedZones.includes(east)) return 'locked';
    if (cellStatus(state,-3,row,null)!=='free' || cellStatus(state,0,row,null)!=='free') return 'occupied';
  }
  if (state.unlockedZones.includes('west_bank') && Math.abs(y-4)<=radius+1) return 'occupied';
  if (state.bridges.some(b=>Math.abs(b.y-y)<=radius+(b.kind==='wide'?1:0))) return 'occupied';
  return 'free';
}
export function crossingRow(state:GameState,from:number,to:number):number|null {
  const rows=state.bridges.map(b=>b.y);
  if(state.unlockedZones.includes('west_bank')) rows.push(4);
  if(!rows.length)return null;
  return rows.reduce((best,row)=>Math.abs(row-from)+Math.abs(row-to)<Math.abs(best-from)+Math.abs(best-to)?row:best);
}
