export interface CameraState { x:number; y:number; zoom:number; yaw:number; pitch:number }
const DEFAULT_YAW=0;
const DEFAULT_PITCH=28*Math.PI/180;
export const MIN_ZOOM=.1;
export const MAX_ZOOM=4;
export function createCamera():CameraState {return {x:0,y:4,zoom:.14,yaw:DEFAULT_YAW,pitch:DEFAULT_PITCH};}
export function zoomCamera(camera:CameraState,factor:number) {camera.zoom=Math.max(MIN_ZOOM,Math.min(MAX_ZOOM,camera.zoom*factor));}
export function orbitCamera(camera:CameraState,yawDelta:number,pitchDelta:number) {
  camera.yaw+=yawDelta;
  camera.pitch=Math.max(.42,Math.min(1.54,camera.pitch+pitchDelta));
}
// Translate along the ground plane while keeping pointer motion screen-relative.
export function panCamera(camera:CameraState,dx:number,dy:number) {
  const scale=42*camera.zoom, sin=Math.sin(camera.yaw), cos=Math.cos(camera.yaw);
  const depth=dy/Math.sin(camera.pitch);
  camera.x=Math.max(-24,Math.min(23,camera.x+(-cos*dx-sin*depth)/scale));
  camera.y=Math.max(-20,Math.min(50,camera.y+(sin*dx-cos*depth)/scale));
}
