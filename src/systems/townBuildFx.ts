import type { DistrictLot } from './townDistricts';

// Presentation-only state: never serialized into a farm save.
const starts = new Map<string, number>();
export function markTownBuild(lot:DistrictLot) {
  const now=performance.now();
  lot.buildings.forEach((_,index)=>starts.set(`town:${lot.id}:${index}`,now+index*180));
}
export function townBuildProgress(id:string,now:number):number|null {
  const start=starts.get(id);if(start===undefined)return null;
  const progress=(now-start)/650;
  if(progress>=1){starts.delete(id);return null;}
  return Math.max(0,progress);
}
