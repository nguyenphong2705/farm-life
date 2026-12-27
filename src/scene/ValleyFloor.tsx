import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

export function ValleyFloor() {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const context = canvas.getContext('2d')!;
    const image = context.createImageData(512, 512);
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
      const grain = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      const fine = (grain - Math.floor(grain) - .5) * 12;
      const patches = Math.sin(x * .035 + Math.sin(y * .02)) * Math.cos(y * .028 + Math.sin(x * .014)) * 7;
      const n = (y * 512 + x) * 4;
      image.data[n] = 119 + fine + patches;
      image.data[n + 1] = 178 + fine + patches;
      image.data[n + 2] = 97 + fine + patches;
      image.data[n + 3] = 255;
    }
    context.putImageData(image,0,0);
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    result.anisotropy = 4;
    return result;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return <mesh rotation={[-Math.PI / 2,0,0]} position={[0,0,4]} receiveShadow>
    <planeGeometry args={[66,66]}/><meshStandardMaterial map={texture} roughness={.96}/>
  </mesh>;
}
