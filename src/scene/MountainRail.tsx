import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { sampleValleyHeight, type ValleyDimensions } from './CinematicValley';

// Scenic hillside railway. It stays outside the playable grid and does not
// change the existing train route, bridge locations, or saved coordinates.
export function MountainRail({dims}:{dims:ValleyDimensions}) {
  const track = useMemo(() => {
    const count=56, geometry=new THREE.BoxGeometry(1,1,1);
    const railMaterial=new THREE.MeshStandardMaterial({color:'#83918c',metalness:.45,roughness:.6});
    const sleeperMaterial=new THREE.MeshStandardMaterial({color:'#66543f',roughness:.95});
    const rails=new THREE.InstancedMesh(geometry,railMaterial,count*2);
    const sleepers=new THREE.InstancedMesh(geometry,sleeperMaterial,count);
    const matrix=new THREE.Object3D();
    for(let i=0;i<count;i++){
      const z=-23+i, x=-42-.5*Math.sin(i*.06);
      const nextZ=z+1, nextX=-42-.5*Math.sin((i+1)*.06);
      const y=sampleValleyHeight(x,z,dims)+.25, nextY=sampleValleyHeight(nextX,nextZ,dims)+.25;
      const yaw=Math.atan2(nextX-x,nextZ-z), pitch=-Math.atan2(nextY-y,Math.hypot(nextX-x,nextZ-z));
      for(let side=0;side<2;side++){
        matrix.position.set((x+nextX)/2+(side? .35:-.35), (y+nextY)/2, z+.5);
        matrix.rotation.set(pitch,yaw,0);matrix.scale.set(.09,.09,Math.hypot(1,nextY-y)+.08);matrix.updateMatrix();rails.setMatrixAt(i*2+side,matrix.matrix);
      }
      matrix.position.set(x,y-.07,z);matrix.rotation.set(0,yaw,0);matrix.scale.set(.95,.09,.14);matrix.updateMatrix();sleepers.setMatrixAt(i,matrix.matrix);
    }
    rails.instanceMatrix.needsUpdate=true;sleepers.instanceMatrix.needsUpdate=true;
    rails.computeBoundingSphere();sleepers.computeBoundingSphere();
    rails.receiveShadow=true;sleepers.receiveShadow=true;
    rails.raycast=()=>null;sleepers.raycast=()=>null;
    return {rails,sleepers,geometry,railMaterial,sleeperMaterial};
  },[dims]);
  useEffect(()=>()=>{track.rails.dispose();track.sleepers.dispose();track.geometry.dispose();track.railMaterial.dispose();track.sleeperMaterial.dispose();},[track]);
  return <group dispose={null}><primitive object={track.rails}/><primitive object={track.sleepers}/></group>;
}
