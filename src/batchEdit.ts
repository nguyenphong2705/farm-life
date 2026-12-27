import type { GameState } from './state';
import { cellStatus, type Selection } from './placement';

type Item = { selection:Selection; x:number; y:number; rotation?:number; kind?:string };
export function editableItems(state:GameState):Item[] {
  return [
    ...state.plots.filter(p=>p.unlocked).map(p=>({...p,selection:{kind:'plot',id:p.id} as Selection})),
    ...state.decorations.map(p=>({...p,selection:{kind:'decoration',id:p.id} as Selection})),
    ...state.structures.filter(p=>p.unlocked).map(p=>({...p,selection:{kind:'structure',id:p.id} as Selection})),
    ...state.houses.map(p=>({...p,selection:{kind:'house',id:p.id} as Selection})),
    ...state.modelDecorations.map(p=>({...p,selection:{kind:'modelDecoration',id:p.id} as Selection})),
    ...state.waterFacilities.map(p=>({...p,selection:{kind:'waterFacility',id:p.id} as Selection})),
  ];
}
export const selectionKey=(s:Selection)=>`${s.kind}:${s.id}`;
export function selectBetween(items:Item[],start:Item,end:Item):Item[] {
  const same=(a:Item,b:Item)=>a.selection.kind===b.selection.kind && (a.selection.kind!=='decoration'||a.kind===b.kind);
  if(!same(start,end))return [start];
  const rectangle=()=>items.filter(p=>same(p,start)&&p.x>=Math.min(start.x,end.x)&&p.x<=Math.max(start.x,end.x)&&p.y>=Math.min(start.y,end.y)&&p.y<=Math.max(start.y,end.y));
  const candidates=items.filter(p=>same(p,start)), byCell=new Map(candidates.map(p=>[`${p.x},${p.y}`,p]));
  const queue=[start], previous=new Map<string,string|null>([[`${start.x},${start.y}`,null]]);
  for(let i=0;i<queue.length;i++){const p=queue[i],key=`${p.x},${p.y}`;if(p.x===end.x&&p.y===end.y){const result:Item[]=[];let at:string|null=key;while(at){result.push(byCell.get(at)!);at=previous.get(at)??null;}return result.reverse();}for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const k=`${p.x+dx},${p.y+dy}`,next=byCell.get(k);if(next&&!previous.has(k)){previous.set(k,key);queue.push(next);}}}
  return rectangle();
}
export function lineCells(a:{x:number;y:number},b:{x:number;y:number}) {
  const result:{x:number;y:number}[]=[];let x=a.x,y=a.y;result.push({x,y});while(x!==b.x){x+=Math.sign(b.x-x);result.push({x,y});}while(y!==b.y){y+=Math.sign(b.y-y);result.push({x,y});}return result;
}
export function groupPositions(items:Item[],origin:{x:number;y:number},target:{x:number;y:number},turn:number){return items.map(item=>{let x=item.x-origin.x,y=item.y-origin.y;for(let i=0;i<turn;i++)[x,y]=[-y,x];return {item,x:target.x+x,y:target.y+y};});}
export function validateGroup(state:GameState,items:Item[],positions:ReturnType<typeof groupPositions>) {
  const ids=new Set(items.map(p=>selectionKey(p.selection)));
  const reduced={...state,plots:state.plots.filter(p=>!ids.has(`plot:${p.id}`)),decorations:state.decorations.filter(p=>!ids.has(`decoration:${p.id}`)),structures:state.structures.map(p=>ids.has(`structure:${p.id}`)?{...p,unlocked:false}:p),houses:state.houses.filter(p=>!ids.has(`house:${p.id}`)),modelDecorations:state.modelDecorations.filter(p=>!ids.has(`modelDecoration:${p.id}`)),waterFacilities:state.waterFacilities.filter(p=>!ids.has(`waterFacility:${p.id}`))};
  const occupied=new Set<string>();return positions.map(p=>{const key=`${p.x},${p.y}`,valid=!occupied.has(key)&&cellStatus(reduced,p.x,p.y,p.item.selection)==='free';occupied.add(key);return valid;});
}
