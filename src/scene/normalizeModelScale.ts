import * as THREE from 'three';

export interface ModelFootprint { w:number; h:number; targetHeight?:number }

/** Measure without mutating the source model; return the transform for a wrapper. */
export function normalizeModelScale(object:THREE.Object3D, footprint:ModelFootprint, tileSize:number) {
  object.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(object);
  if(box.isEmpty()) return {scale:1,offset:new THREE.Vector3()};
  const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  const width=Math.max(.001,footprint.w*tileSize*.9),depth=Math.max(.001,footprint.h*tileSize*.9);
  const targetHeight=footprint.targetHeight??Infinity;
  const scale=Math.min(width/Math.max(size.x,.001),depth/Math.max(size.z,.001),targetHeight/Math.max(size.y,.001));
  return {scale,offset:new THREE.Vector3(-center.x*scale,-box.min.y*scale,-center.z*scale)};
}
