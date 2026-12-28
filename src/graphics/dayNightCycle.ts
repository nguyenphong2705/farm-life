import type { CinematicMood } from './CinematicAtmosphere';

export const DAY_CYCLE_MS=24*60*1000;
const key='farm-day-night-cycle';
const eventName='farm-day-night-change';
let enabled=true;
try {const value=localStorage.getItem(key);enabled=value===null?localStorage.getItem('farm-lighting-mood')===null:value==='1';} catch { /* Use the default when storage is unavailable. */ }
export function isDayNightEnabled(){return enabled;}
export function setDayNightEnabled(value:boolean){enabled=value;try{localStorage.setItem(key,value?'1':'0');}catch{/* Session-only preference. */}if(typeof window!=='undefined')window.dispatchEvent(new Event(eventName));}
export function onDayNightChange(callback:()=>void){window.addEventListener(eventName,callback);return()=>window.removeEventListener(eventName,callback);}

const stops:readonly {at:number;mood:CinematicMood}[]=[
  {at:0,mood:'moonlight'},{at:.20,mood:'moonlight'},{at:.28,mood:'dawn'},
  {at:.38,mood:'alpineDay'},{at:.62,mood:'alpineDay'},{at:.73,mood:'goldenHour'},
  {at:.79,mood:'sunset'},{at:.87,mood:'moonlight'},{at:1,mood:'moonlight'},
];
export function sampleDayNight(now:number){
  const phase=Number.isFinite(now)?((now%DAY_CYCLE_MS)+DAY_CYCLE_MS)%DAY_CYCLE_MS/DAY_CYCLE_MS:0;
  const index=Math.min(stops.length-2,Math.max(0,stops.findIndex((s,i)=>i<stops.length-1&&phase>=s.at&&phase<stops[i+1].at)));
  const a=stops[index],b=stops[index+1],t=(phase-a.at)/(b.at-a.at);
  return {from:a.mood,to:b.mood,mix:t*t*(3-2*t),phase};
}
