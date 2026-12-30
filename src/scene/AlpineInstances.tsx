import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { attachWindSwayShader, scatterAlpineInstances, type ValleyDimensions } from './CinematicValley';

type Props = { url: string; count: number; height: number; wind: boolean; dims: ValleyDimensions };

export function AlpineInstances({ url, count, height, wind, dims }: Props) {
  const gltf = useGLTF(url);
  const forest = url.endsWith('/pine.glb') || url.endsWith('/alpine-pine-new.glb');
  const result = useMemo(() => {
    gltf.scene.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(gltf.scene);
    const size = bounds.getSize(new THREE.Vector3()), center = bounds.getCenter(new THREE.Vector3());
    const factor = height / Math.max(size.y, .001);
    const transform = new THREE.Matrix4().makeTranslation(-center.x * factor, -bounds.min.y * factor, -center.z * factor)
      .multiply(new THREE.Matrix4().makeScale(factor, factor, factor));
    const instances: THREE.InstancedMesh[] = [];
    const times: THREE.IUniform<number>[] = [];
    const mergedGrass:THREE.BufferGeometry[]=[];
    let grassMaterial:THREE.Material|undefined;
    gltf.scene.traverse(object => {
      if (!(object instanceof THREE.Mesh) || !object.geometry) return;
      const geometry = object.geometry.clone();
      geometry.applyMatrix4(transform.clone().multiply(object.matrixWorld));
      if(url.endsWith('/alpine-grass-green.glb')&&!Array.isArray(object.material)){
        mergedGrass.push(geometry);grassMaterial=object.material;return;
      }
      const cloneMaterial = (material: THREE.Material) => {
        const copy = material.clone();
        if (wind && copy instanceof THREE.MeshStandardMaterial) times.push(attachWindSwayShader(copy, .045).uTime);
        return copy;
      };
      const material = Array.isArray(object.material) ? object.material.map(cloneMaterial) : cloneMaterial(object.material);
      const source = new THREE.Mesh(geometry, material);
      const mesh = scatterAlpineInstances(source, count, dims, {
        minScale: forest ? .55 : .75, maxScale: forest ? 1.65 : 1.45, maxSlope: forest ? 2 : .85, minHeight: .05, maxHeight: forest ? 110 : 24,
        seed: [...url].reduce((sum, char) => sum + char.charCodeAt(0), 0),
        colorPalette: forest ? [0x426745, 0x53794e, 0x62815a] : [0xffffff, 0xf3f8ef, 0xe9f1e6],
        clusteredForest: forest,
      });
      instances.push(mesh);
    });
    // The grass asset has dozens of small meshes sharing one material. Merge
    // them before instancing to avoid dozens of draw calls for each patch.
    if(mergedGrass.length&&grassMaterial){
      const geometry=mergeGeometries(mergedGrass);
      mergedGrass.forEach(part=>part.dispose());
      if(geometry){const material=(grassMaterial as THREE.Material).clone();if(wind&&material instanceof THREE.MeshStandardMaterial)times.push(attachWindSwayShader(material,.045).uTime);instances.push(scatterAlpineInstances(new THREE.Mesh(geometry,material),count,dims,{minScale:.75,maxScale:1.3,maxSlope:.85,minHeight:.05,maxHeight:24,seed:[...url].reduce((sum,char)=>sum+char.charCodeAt(0),0),colorPalette:[0xffffff,0xf3f8ef,0xe9f1e6]}));}
    }
    return { instances, times };
  }, [gltf.scene, url, count, height, wind, dims, forest]);
  useFrame(({clock}) => { for (const time of result.times) time.value = clock.elapsedTime; });
  useEffect(() => () => {
    for (const instance of result.instances) {
      instance.dispose();
      instance.geometry.dispose();
      for (const material of Array.isArray(instance.material) ? instance.material : [instance.material]) material.dispose();
    }
  }, [result]);
  return <>{result.instances.map((mesh, i) => <primitive key={i} object={mesh} dispose={null}/>)}</>;
}
