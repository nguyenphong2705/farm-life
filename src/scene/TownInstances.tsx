import { useGLTF } from '@react-three/drei';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { MODEL_CATALOG, type ModelKind } from '../modelCatalog';
import type { ModelDecoration } from '../state';
import { normalizeModelScale } from './normalizeModelScale';

export const TOWN_INSTANCE_KINDS = ['straight_path','fence','pink_flowers','purple_flowers','yellow_flowers'] as const satisfies readonly ModelKind[];

export function TownInstances({kind,items}:{kind:ModelKind;items:ModelDecoration[]}) {
  const info=MODEL_CATALOG[kind], gltf=useGLTF(`/models/${info.file}`);
  const result=useMemo(()=>{
    gltf.scene.updateMatrixWorld(true);
    const normalized=normalizeModelScale(gltf.scene,{w:info.width/.9,h:info.width/.9,targetHeight:info.height},1);
    const meshes:THREE.InstancedMesh[]=[];
    const identity=new THREE.Vector3(1,1,1),origin=new THREE.Vector3(),rotation=new THREE.Quaternion();
    const fixed=new THREE.Matrix4().makeTranslation(normalized.offset.x,normalized.offset.y,normalized.offset.z).multiply(new THREE.Matrix4().makeScale(normalized.scale,normalized.scale,normalized.scale));
    gltf.scene.traverse(child=>{
      if(!(child instanceof THREE.Mesh)||!child.geometry)return;
      const material=Array.isArray(child.material)?child.material.map(m=>m.clone()):child.material.clone();
      const mesh=new THREE.InstancedMesh(child.geometry,material,items.length);
      mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.townInstanceIds=items.map(item=>item.id);
      const part=new THREE.Matrix4().multiplyMatrices(fixed,child.matrixWorld);
      for(let i=0;i<items.length;i++){
        const item=items[i];origin.set(item.x,0,item.y);rotation.setFromAxisAngle(THREE.Object3D.DEFAULT_UP,item.rotation*Math.PI/2);
        const transform=new THREE.Matrix4().compose(origin,rotation,identity).multiply(new THREE.Matrix4().makeScale(1,info.scaleY??1,1)).multiply(part);
        mesh.setMatrixAt(i,transform);
      }
      mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();meshes.push(mesh);
    });
    return meshes;
  },[gltf.scene,items,info]);
  useEffect(()=>()=>{for(const mesh of result){mesh.dispose();for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])material.dispose();}},[result]);
  return <>{result.map((mesh,i)=><primitive key={i} object={mesh} dispose={null}/>)}</>;
}
