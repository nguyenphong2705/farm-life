import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

import { southCreekPath } from './southCreekPath';

export function SouthCreek(){
  const time=useMemo(()=>({value:0}),[]);
  const addFlow=useMemo(()=>(shader:THREE.WebGLProgramParametersWithUniforms)=>{
    shader.uniforms.uCreekTime=time;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vCreekPos;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCreekPos=(modelMatrix*vec4(transformed,1.0)).xyz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float uCreekTime;\nvarying vec3 vCreekPos;').replace('#include <color_fragment>','#include <color_fragment>\nfloat glint=pow(max(0.0,sin(vCreekPos.z*2.7+vCreekPos.x*.8-uCreekTime*2.0)),12.0); diffuseColor.rgb+=vec3(.07,.1,.1)*glint;');
  },[time]);
  const geometry=useMemo(()=>{
    const positions:number[]=[],indices:number[]=[],point=new THREE.Vector3(),tangent=new THREE.Vector3(),segments=140;
    for(let i=0;i<=segments;i++){
      const t=i/segments;southCreekPath.getPointAt(t,point);southCreekPath.getTangentAt(t,tangent);
      const length=Math.hypot(tangent.x,tangent.z)||1,nx=-tangent.z/length,nz=tangent.x/length;
      const width=.32+.16*t;positions.push(point.x+nx*width,point.y,point.z+nz*width,point.x-nx*width,point.y,point.z-nz*width);
      if(i){const a=(i-1)*2,b=i*2;indices.push(a,a+1,b,b,a+1,b+1);}
    }
    const result=new THREE.BufferGeometry();result.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));result.setIndex(indices);result.computeVertexNormals();return result;
  },[]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  useFrame((_,delta)=>{time.value+=Math.min(delta,.1);});
  return <mesh geometry={geometry} receiveShadow raycast={()=>null}><meshStandardMaterial color="#4f999b" roughness={.25} metalness={.05} side={THREE.DoubleSide} onBeforeCompile={addFlow}/></mesh>;
}
