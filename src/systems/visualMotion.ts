/** Frame-rate independent interpolation factor for visual motion. */
export function dampingFactor(deltaSeconds: number, responsiveness: number): number {
  return 1 - Math.exp(-responsiveness * Math.max(0, deltaSeconds));
}

/** Small, deterministic sway; phase varies by plot so crops do not move in lockstep. */
export function cropSway(seconds: number, plotId: number): number {
  return Math.sin(seconds * 1.2 + plotId * .73) * .035;
}

export type VisualActivity = 'idle'|'walking'|'working'|'resting'|'traveling';
export type VisualActorKind = 'resident'|'carrier'|'cyclist'|'animal'|'bird';
export interface VisualActorPose { x:number; y:number; z:number; heading:number; activity:VisualActivity }

/** Client-only waypoint motion. The mutable output avoids per-frame allocations. */
export function setVisualActorPose(out:VisualActorPose,kind:VisualActorKind,index:number,seconds:number):void {
  const t=Math.max(0,seconds)+index*7.3;
  if(kind==='bird'){
    const angle=t*.11+index*1.8;out.x=Math.sin(angle)*(13+index%3*3);out.z=12+Math.cos(angle)*15;out.y=9+index%3+Math.sin(t*.7)*.3;out.heading=angle+Math.PI/2;out.activity='traveling';return;
  }
  const cycle=kind==='cyclist'?32:kind==='animal'?58:52;
  const phase=(t%cycle)/cycle;
  const forward=phase<.4, backward=phase>=.55&&phase<.95;
  const ratio=forward?phase/.4:backward?1-(phase-.55)/.4:phase<.55?1:0;
  out.y=0;out.heading=forward?0:backward?Math.PI:0;
  out.activity=forward||backward?(kind==='cyclist'?'traveling':'walking'):(kind==='carrier'&&phase<.55?'working':phase<.55?'resting':'idle');
  if(kind==='animal'){out.x=(index%2?1:-1)*(30+.3*Math.sin(t*.2));out.z=-16+ratio*34;}
  else {out.x=index%2?-7.23:5.23;out.z=30+ratio*15;}
}

export function withinVisualDistance(x:number,z:number,cameraX:number,cameraZ:number,maxDistance:number):boolean {
  return (x-cameraX)**2+(z-cameraZ)**2<=maxDistance**2;
}
