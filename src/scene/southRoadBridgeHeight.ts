import { SOUTH_ROAD_BRIDGE_Z } from '../mapBounds';

/** Surface height for the southern bridge and its short approach ramps. */
export function southRoadBridgeHeight(x:number,z:number):number {
  if(Math.abs(z-SOUTH_ROAD_BRIDGE_Z)>.65)return 0;
  const edge=Math.max(0,Math.min(1,(x+3.6)*2,(.6-x)*2));
  return .22*edge;
}
