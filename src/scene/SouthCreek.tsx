import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CinematicWater } from './CinematicWater';
import { southCreekPath } from './southCreekPath';
import { TRAIN_PORTAL_X } from './trainPath';

export function SouthCreek(){
  const {scene}=useThree();
  const sun=useMemo(()=>new THREE.Vector3(-.6,.4,-.6).normalize(),[]);
  const water=useMemo(()=>{
    const result=new CinematicWater({width:1,length:1,centerX:0,centerZ:0,waterY:0,stream:true,confluenceX:-1.5});
    const positions:number[]=[],uvs:number[]=[],indices:number[]=[],point=new THREE.Vector3(),tangent=new THREE.Vector3(),segments=140;
    for(let i=0;i<=segments;i++){
      const t=i/segments;southCreekPath.getPointAt(t,point);southCreekPath.getTangentAt(t,tangent);
      const length=Math.hypot(tangent.x,tangent.z)||1,nx=-tangent.z/length,nz=tangent.x/length;
      const underBridge=1-THREE.MathUtils.smoothstep(Math.abs(point.x-TRAIN_PORTAL_X),1,3);
      const y=point.y-.075*underBridge,width=.32+.16*t;
      positions.push(point.x+nx*width,y,point.z+nz*width,point.x-nx*width,y,point.z-nz*width);
      uvs.push(0,t,1,t);
      if(i){const a=(i-1)*2,b=i*2;indices.push(a,a+1,b,b,a+1,b+1);}
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.setIndex(indices);geometry.computeVertexNormals();
    result.mesh.geometry.dispose();result.mesh.geometry=geometry;
    return result;
  },[]);
  useEffect(()=>()=>water.dispose(),[water]);
  useFrame(({clock},delta)=>{const mood=scene.userData.farmAtmosphere as {sunDirection?:THREE.Vector3;isNight?:boolean}|undefined;water.update(Math.min(delta,.1),mood?.sunDirection??sun,!!mood?.isNight,clock.elapsedTime);});
  return <primitive object={water.group} dispose={null}/>;
}
