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
  // Expanded outskirts inherit the adjacent existing zone and its unlock state.
  if (x>=-24 && x<=23 && y>=-20 && y<=28) {
    if (y < -14) return 'north_highlands';
    if (y > 22) return 'south_meadow';
    if (x < -18) return 'west_meadow';
    if (x > 17) return 'east_hills';
  }
  return null;
}
export type CellStatus = 'free' | 'locked' | 'occupied';

function cellStatusSingle(state: GameState, x: number, y: number, selected: Selection | null): CellStatus {
  if (x===-2 || x===-1) return 'occupied';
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

export interface FenceCorner { id:string; x:number; y:number; horizontal?:{x:number;y:number;length:number}; vertical?:{x:number;y:number;length:number}; owner:number; }
// Join adjacent perpendicular fence sections without changing the saved layout.
export function getFenceCorners(state:GameState):FenceCorner[] {
  const fences=state.decorations.filter(d=>d.kind==='fence');
  const cells=new Map(fences.map(f=>[`${f.x},${f.y}`,f]));
  const corners:FenceCorner[]=[];
  for(const horizontal of fences){
    if(Math.abs(horizontal.rotation||0)%2!==0)continue;
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
      if(dx===0&&dy===0)continue;
      const vertical=cells.get(`${horizontal.x+dx},${horizontal.y+dy}`);
      if(!vertical||Math.abs(vertical.rotation||0)%2!==1)continue;
      const x=vertical.x,y=horizontal.y;
      const owner:Selection|null=x===horizontal.x&&y===horizontal.y?{kind:'decoration',id:horizontal.id}:x===vertical.x&&y===vertical.y?{kind:'decoration',id:vertical.id}:null;
      if(cellStatus(state,x,y,owner)!=='free')continue;
      const hLength=Math.max(0,Math.abs(x-horizontal.x)-.49),vLength=Math.max(0,Math.abs(y-vertical.y)-.49);
      if(!hLength&&!vLength)continue;
      corners.push({id:`${horizontal.id}:${vertical.id}`,x,y,owner:horizontal.id,
        horizontal:hLength?{x:horizontal.x+Math.sign(x-horizontal.x)*(.49+hLength/2),y:horizontal.y,length:hLength}:undefined,
        vertical:vLength?{x:vertical.x,y:vertical.y+Math.sign(y-vertical.y)*(.49+vLength/2),length:vLength}:undefined});
    }
  }
  return corners;
}

// A turn at a section's midpoint should end there, unless the fence continues
// on both sides (a deliberate T junction). Keep the saved sections intact.
export function getFenceTrims(state:GameState,corners:FenceCorner[]):Map<number,{offset:number;scale:number}> {
  const fences=state.decorations.filter(d=>d.kind==='fence');
  const cells=new Map(fences.map(f=>[`${f.x},${f.y}`,f]));
  const junctions=new Set(corners.map(c=>`${c.x},${c.y}`));
  const trims=new Map<number,{offset:number;scale:number}>();
  for(const fence of fences){
    const vertical=Math.abs(fence.rotation||0)%2===1;
    if(!junctions.has(`${fence.x},${fence.y}`))continue;
    const aligned=(direction:number)=>{
      const other=cells.get(`${fence.x+(vertical?0:direction)},${fence.y+(vertical?direction:0)}`);
      return !!other&&(Math.abs(other.rotation||0)%2===Number(vertical));
    };
    const negative=aligned(-1),positive=aligned(1);
    if(negative===positive)continue;
    // Positive local X points toward negative world Z after a 90° rotation.
    const rotation=((fence.rotation||0)%4+4)%4;
    const localDirection=(positive?1:-1)*([1,-1,-1,1][rotation]);
    trims.set(fence.id,{offset:localDirection*.245,scale:.5});
  }
  return trims;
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
