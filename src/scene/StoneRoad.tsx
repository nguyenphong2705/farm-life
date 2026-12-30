import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

/** Two stone approaches terminate at the existing bridge rather than covering it. */
export function StoneRoad({ row }: { row: number }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#827d70'; ctx.fillRect(0, 0, 256, 128);
    for (let y = 0; y < 128; y += 32) {
      const offset = (y / 32 % 2) * 32;
      for (let x = -offset; x < 256; x += 64) {
        const shade = 158 + ((x * 3 + y * 7 + 1024) % 24);
        ctx.fillStyle = `rgb(${shade},${shade - 4},${shade - 12})`;
        ctx.fillRect(x + 2, y + 2, 60, 28);
      }
    }
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    result.wrapS = result.wrapT = THREE.RepeatWrapping;
    result.repeat.set(12, 1);
    result.anisotropy = 4;
    return result;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return <group>
    {[[-14.25, 22.5], [12.25, 24.5]].map(([x, length]) =>
      <mesh key={x} position={[x, .045, row]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={() => null}>
        <planeGeometry args={[length, 1.15]}/>
        <meshStandardMaterial map={texture} roughness={.92}/>
      </mesh>)}
    {[-3.05,.05].map((x,i)=><mesh key={`ramp:${x}`} position={[x,.10,row]} rotation={[0,0,i===0?.12:-.12]} receiveShadow raycast={()=>null}>
      <boxGeometry args={[1,.12,1.15]}/><meshStandardMaterial color="#a9a69a" roughness={.92}/>
    </mesh>)}
  </group>;
}
