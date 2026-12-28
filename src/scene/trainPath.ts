import * as THREE from 'three';
import { SOUTH_RAIL_Z } from '../mapBounds';

export const TRAIN_PORTAL_X = 27.72;
export const TUNNEL_PORTAL_Z = -29;
// The normalized carriage is approximately 0.60 wide and 0.84 high.
export const TRAIN_TUNNEL = { halfWidth: .49, spring: .84, height: 1.33 } as const;
export const RIVER_TUNNEL = { halfWidth: .96, spring: .85, height: 1.81 } as const;
export const trainPath=new THREE.CatmullRomCurve3([
  [18,-57],[TRAIN_PORTAL_X,-53],[TRAIN_PORTAL_X,-44],
  [TRAIN_PORTAL_X,-35],[TRAIN_PORTAL_X,-29],[TRAIN_PORTAL_X,-20],
  [TRAIN_PORTAL_X,-7.88],[TRAIN_PORTAL_X,15.88],[TRAIN_PORTAL_X,32],[TRAIN_PORTAL_X,49.76],
  [22.44,SOUTH_RAIL_Z],[10.56,SOUTH_RAIL_Z],[-10.56,SOUTH_RAIL_Z],[-22.44,SOUTH_RAIL_Z],
  [-TRAIN_PORTAL_X,49.76],[-TRAIN_PORTAL_X,32],[-TRAIN_PORTAL_X,15.88],[-TRAIN_PORTAL_X,-7.88],
  [-TRAIN_PORTAL_X,-20],[-TRAIN_PORTAL_X,-29],[-TRAIN_PORTAL_X,-35],
  [-TRAIN_PORTAL_X,-44],[-TRAIN_PORTAL_X,-53],[-18,-57],[0,-60],
].map(([x,z])=>new THREE.Vector3(x,0,z)),true,'centripetal');

const occupiedRailCells=new Set<string>();
for(let i=0;i<1440;i++){
  const point=trainPath.getPointAt(i/1440);
  for(let x=Math.floor(point.x-1);x<=Math.ceil(point.x+1);x++)for(let y=Math.floor(point.z-1);y<=Math.ceil(point.z+1);y++){
    if(Math.abs(point.x-x)<=1&&Math.abs(point.z-y)<=1)occupiedRailCells.add(`${x},${y}`);
  }
}
export function isRailCell(x:number,y:number){return occupiedRailCells.has(`${x},${y}`);}
