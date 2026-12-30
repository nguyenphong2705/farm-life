import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CinematicWater } from './CinematicWater';
import type { ValleyDimensions } from './CinematicValley';

// The farm's stream is a flat strip; the silhouettes sit just above its bed
// and the translucent highlights move over them in the direction of flow.
export function River({ bridgeRow, dims, segments }: { bridgeRow?: number; dims: ValleyDimensions; segments: number }) {
  const fish = useRef<THREE.Group>(null);
  const mist = useRef<THREE.Group>(null);
  const { scene } = useThree();
  const length = (dims.flatHalfDepth - 1) * 2;
  const centerZ = dims.centerZ ?? 0;
  const water = useMemo(() => new CinematicWater({ width: dims.riverHalfWidth * 2, length: length + 19, centerX: dims.riverCenterX, centerZ: centerZ - 9.5, waterY: .09, portalZ: -29, segments }), [dims, length, centerZ, segments]);
  const fallbackSun = useMemo(() => new THREE.Vector3(-.6, .4, -.6).normalize(), []);
  useEffect(() => () => water.dispose(), [water]);
  useEffect(() => { water.setBridge(bridgeRow); }, [water, bridgeRow]);
  const fishShape = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, .22);
    shape.quadraticCurveTo(.12, .12, .08, -.1);
    shape.lineTo(.14, -.21);
    shape.lineTo(0, -.16);
    shape.lineTo(-.14, -.21);
    shape.lineTo(-.08, -.1);
    shape.quadraticCurveTo(-.12, .12, 0, .22);
    return new THREE.ShapeGeometry(shape);
  }, []);
  useEffect(() => () => fishShape.dispose(), [fishShape]);
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    const light = scene.userData.farmAtmosphere as { sunDirection: THREE.Vector3; isNight: boolean } | undefined;
    water.update(Math.min(delta, .1), light?.sunDirection ?? fallbackSun, light?.isNight ?? false, clock.elapsedTime);
    if (mist.current) mist.current.position.z = -28.7 + Math.sin(t * .35) * .12;
    fish.current?.children.forEach((child, i) => {
      child.position.x = dims.riverCenterX + Math.sin(t * .45 + i * 2.1) * dims.riverHalfWidth * .5;
      child.position.z = centerZ - length / 2 + 4 + ((i * 9.2 + t * (.12 + i % 3 * .025)) % (length - 8));
      child.rotation.z = Math.sin(t * .45 + i * 2.1) * .18;
    });
  });
  return <group>
    <primitive object={water.group} dispose={null}/>
    <group ref={mist} position={[dims.riverCenterX, .18, -28.7]}>
      {[-.38,.1,.42].map((x,i)=><mesh key={x} position={[x,.04+i*.045,i*.17]} scale={[.28,.05,.16]}><sphereGeometry args={[1,8,5]}/><meshBasicMaterial color="#d6e7e5" transparent opacity={.07} depthWrite={false}/></mesh>)}
    </group>
    <group ref={fish}>
      {Array.from({ length: 7 }, (_, i) => <mesh key={i} geometry={fishShape} position={[dims.riverCenterX, .036, centerZ - length / 2 + 4 + i * 8]} rotation={[-Math.PI / 2, 0, 0]} scale={.8 + (i % 3) * .2} raycast={() => null} renderOrder={1}>
        <meshBasicMaterial color="#286b70" transparent opacity={.52} depthWrite={false}/>
      </mesh>)}
    </group>
  </group>;
}
