import type { GraphicsPreset } from '../graphics/CinematicPostFX';

export const TRAFFIC_LIMITS:Record<GraphicsPreset,number>={cinematic:14,ultra:14,high:9,medium:7,performance:5};
export type RoadId='cross'|'west'|'east';
export interface VehicleState { road:RoadId; position:number; direction:1|-1; speed:number; wheelAngle:number; heading:number; kind:'car'|'bus'|'truck'; color:number; stopUntil:number }
export const CROSSING_X=27.72;
export const ROAD_CROSS_Z=39;
const colors=[0xe9e3d2,0x263f5a,0x7d3038,0xadb5b4];
const key='farm-traffic-visible';
let enabled=true;
try{enabled=localStorage.getItem(key)!=='0';}catch{/* Storage is optional. */}
export function trafficEnabled(){return enabled;}
export function setTrafficEnabled(value:boolean){enabled=value;try{localStorage.setItem(key,value?'1':'0');}catch{/* Keep the session setting. */}}
function approaching(car:VehicleState,target:number){const distance=(target-car.position)*car.direction;return distance>0&&distance<1.5;}

export function createFleet(preset:GraphicsPreset):VehicleState[]{
  const count=TRAFFIC_LIMITS[preset], result:VehicleState[]=[];
  for(let i=0;i<count;i++){
    const road:RoadId=i%3===0?'cross':i%3===1?'west':'east';
    const min=road==='cross'?-30:29,max=road==='cross'?30:46;
    const group=Math.floor(i/3),groups=Math.ceil((count-i%3)/3);
    result.push({road,position:min+(max-min)*(group+.5)/groups,direction:group%2===0?1:-1,speed:0,wheelAngle:0,heading:0,kind:i===1?'bus':i===2?'truck':'car',color:colors[i%colors.length],stopUntil:0});
  }
  return result;
}

/** Mutates preallocated vehicles. The crossing and intersection give priority to trains and the active road. */
export function updateTraffic(fleet:VehicleState[],dt:number,now:number,westTrain:boolean,eastTrain:boolean):void{
  const elapsed=Math.min(Math.max(dt,0),.1), horizontalGreen=(Math.floor(now/9000)%2)===0;
  for(let i=0;i<fleet.length;i++){
    const car=fleet[i],min=car.road==='cross'?-30:29,max=car.road==='cross'?30:46;
    if(car.position>=max&&car.direction===1){car.position=max;car.direction=-1;car.stopUntil=now+500;}
    else if(car.position<=min&&car.direction===-1){car.position=min;car.direction=1;car.stopUntil=now+500;}
    let stop=now<car.stopUntil;
    if(car.road==='cross'){
      if(!horizontalGreen&&(approaching(car,-6.5)||approaching(car,4.5)))stop=true;
      if((westTrain&&approaching(car,-CROSSING_X))||(eastTrain&&approaching(car,CROSSING_X)))stop=true;
    } else if(horizontalGreen&&approaching(car,ROAD_CROSS_Z))stop=true;
    // Keep a following distance on each lane without allocating temporary arrays.
    for(let j=0;j<fleet.length;j++){
      const other=fleet[j];if(i===j||other.road!==car.road||other.direction!==car.direction)continue;
      const gap=(other.position-car.position)*car.direction;if(gap>0&&gap<1.8)stop=true;
    }
    const desired=stop?0:car.kind==='bus'?.75:car.kind==='truck'?.82:1.05;
    car.speed+=Math.max(-elapsed*2,Math.min(elapsed*2,desired-car.speed));
    car.position=Math.max(min,Math.min(max,car.position+car.direction*car.speed*elapsed));
    car.wheelAngle+=car.speed*elapsed/.12;
  }
}
