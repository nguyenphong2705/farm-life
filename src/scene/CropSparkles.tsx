import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { statusOf, type Plot } from '../state';
import { useGraphicsPreset } from '../graphics/graphicsSettings';
import { GRAPHICS_PRESETS } from '../graphics/CinematicPostFX';

export function CropSparkles({ plot }: { plot: Plot }) {
  const count = Math.round(3 * GRAPHICS_PRESETS[useGraphicsPreset()].particleDensity);
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!group.current) return;
    group.current.visible = statusOf(plot, Date.now()) === 'ready';
    if (!group.current.visible) return;
    group.current.children.forEach((sparkle, i) => {
      const phase = clock.elapsedTime * 2 + i * 2.1 + plot.id;
      sparkle.position.y = .45 + (Math.sin(phase) + 1) * .2;
      sparkle.scale.setScalar(.6 + (Math.sin(phase * 1.4) + 1) * .35);
    });
  });
  return <group ref={group} visible={false} raycast={() => null}>
    {Array.from({length:count}, (_, i) => <mesh key={i} position={[Math.cos(i * 2.1) * .3, .6, Math.sin(i * 2.1) * .3]} raycast={() => null}>
      <octahedronGeometry args={[.055]}/><meshBasicMaterial color="#ffe98c" transparent opacity={.8} depthWrite={false}/>
    </mesh>)}
  </group>;
}
