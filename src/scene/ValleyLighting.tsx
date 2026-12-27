import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

/** Visual lighting follows the existing ten-minute day/night cycle. */
export function ValleyLighting({ effects }: { effects: boolean }) {
  const sun = useRef<THREE.DirectionalLight>(null);
  const hemisphere = useRef<THREE.HemisphereLight>(null);
  const { scene, gl } = useThree();
  const colors = useMemo(() => ({
    sky: new THREE.Color(), daySky: new THREE.Color('#c6e5ec'), nightSky: new THREE.Color('#172a45'),
    fog: new THREE.Color(), dayFog: new THREE.Color('#c7dee0'), nightFog: new THREE.Color('#26394f'),
    light: new THREE.Color(), dayLight: new THREE.Color('#ffe6ba'), dusk: new THREE.Color('#ffa374'), moon: new THREE.Color('#a9c4ef'),
  }), []);
  useFrame(() => {
    if (!sun.current || !hemisphere.current) return;
    const phase = (Date.now() % 600000) / 600000 * Math.PI * 2;
    const altitude = Math.cos(phase);
    const day = effects ? THREE.MathUtils.smoothstep(altitude, -.15, .3) : 1;
    const twilight = effects ? (1 - THREE.MathUtils.smoothstep(Math.abs(altitude), .04, .45)) * day : 0;
    colors.sky.copy(colors.nightSky).lerp(colors.daySky, day);
    colors.fog.copy(colors.nightFog).lerp(colors.dayFog, day);
    colors.light.copy(colors.moon).lerp(colors.dayLight, day).lerp(colors.dusk, twilight * .65);
    if (scene.background instanceof THREE.Color) scene.background.copy(colors.sky);
    if (scene.fog instanceof THREE.FogExp2) scene.fog.color.copy(colors.fog);
    sun.current.position.set(Math.sin(phase) * 16, 5 + Math.abs(altitude) * 14, 6);
    sun.current.color.copy(colors.light);
    sun.current.intensity = THREE.MathUtils.lerp(.75, 2.6, day);
    hemisphere.current.intensity = THREE.MathUtils.lerp(.9, 2, day);
    gl.toneMappingExposure = THREE.MathUtils.lerp(.84, 1.08, day);
  });
  return <>
    <hemisphereLight ref={hemisphere} args={['#d9f4ff', '#b9b66d', 2]}/>
    <directionalLight ref={sun} position={[-8, 14, 6]} intensity={2.6} castShadow
      shadow-mapSize={[2048, 2048]} shadow-bias={-.00015} shadow-normalBias={.025}
      shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={16} shadow-camera-bottom={-16}/>
  </>;
}
