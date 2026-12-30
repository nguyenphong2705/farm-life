import * as THREE from 'three';

// Outside the old playable bounds until it enters the southern extension.
export const southCreekPath = new THREE.CatmullRomCurve3([
  new THREE.Vector3(37,2.08,-12),new THREE.Vector3(35,.38,7),new THREE.Vector3(32,.11,24),
  new THREE.Vector3(24,.11,30),new THREE.Vector3(16,.11,32),new THREE.Vector3(9,.11,35),
  new THREE.Vector3(3,.09,37),new THREE.Vector3(-1.5,.09,37),
],false,'centripetal');
const reserved=new Set<string>();
for(let i=0;i<=600;i++){
  const p=southCreekPath.getPointAt(i/600);
  for(let x=Math.floor(p.x-2);x<=Math.ceil(p.x+2);x++)for(let z=Math.floor(p.z-2);z<=Math.ceil(p.z+2);z++)
    if(z>=29&&x>=0&&Math.hypot(x-p.x,z-p.z)<1.8)reserved.add(`${x},${z}`);
}
export function isSouthCreekCell(x:number,z:number){return reserved.has(`${x},${z}`);}
export const creekBanks=[.7,.76,.82].flatMap((t,i)=>{const p=southCreekPath.getPointAt(t),v=southCreekPath.getTangentAt(t),length=Math.hypot(v.x,v.z)||1;return [-1,1].map(side=>({x:p.x-v.z/length*side*1.1,z:p.z+v.x/length*side*1.1,flower:(i+side)%2===0}));});
