export interface CameraState { x:number; y:number; zoom:number; yaw:number; pitch:number }
const DEFAULT_YAW=Math.atan2(14,18);
const DEFAULT_PITCH=Math.atan2(18,Math.hypot(14,18));
export const MIN_ZOOM=.5;
export const MAX_ZOOM=4;
export function createCamera():CameraState {return {x:0,y:0,zoom:1,yaw:DEFAULT_YAW,pitch:DEFAULT_PITCH};}
export function zoomCamera(camera:CameraState,factor:number) {camera.zoom=Math.max(MIN_ZOOM,Math.min(MAX_ZOOM,camera.zoom*factor));}
export function orbitCamera(camera:CameraState,yawDelta:number,pitchDelta:number) {
  camera.yaw+=yawDelta;
  camera.pitch=Math.max(.7,Math.min(1.35,camera.pitch+pitchDelta));
}
// Translate along the ground plane while keeping pointer motion screen-relative.
export function panCamera(camera:CameraState,dx:number,dy:number) {
  const scale=42*camera.zoom, sin=Math.sin(camera.yaw), cos=Math.cos(camera.yaw);
  const depth=dy/Math.sin(camera.pitch);
  camera.x=Math.max(-8,Math.min(8,camera.x+(-cos*dx-sin*depth)/scale));
  camera.y=Math.max(-4,Math.min(12,camera.y+(sin*dx-cos*depth)/scale));
}
