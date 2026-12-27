import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CinematicAtmosphere, type CinematicMood } from './CinematicAtmosphere';
import { ACTIVE_GRAPHICS_PRESET } from './graphicsSettings';

export function AtmosphereScene({ effects }: { effects: boolean }) {
  const { gl, scene, camera } = useThree();
  const atmosphere = useRef<CinematicAtmosphere | null>(null);
  const lastProjection = useRef(new THREE.Matrix4());
  const scanAt = useRef(0);
  useEffect(() => {
    const instance = new CinematicAtmosphere(gl, scene, camera, ACTIVE_GRAPHICS_PRESET);
    atmosphere.current = instance;
    instance.normalizeModelMaterials(scene);
    return () => { atmosphere.current = null; instance.dispose(); };
  }, [gl, scene, camera]);
  useFrame(({ clock }) => {
    const instance = atmosphere.current;
    if (!instance) return;
    const phase = (Date.now() % 600000) / 600000;
    const mood: CinematicMood = !effects ? 'goldenHour' : phase < .18 ? 'goldenHour' : phase < .38 ? 'sunset' : phase < .72 ? 'moonlight' : 'dawn';
    if (mood !== instance.currentMood) instance.setMood(mood, scene);
    if (clock.elapsedTime >= scanAt.current) {
      scanAt.current = clock.elapsedTime + 1;
      instance.normalizeModelMaterials(scene);
      if (mood === 'moonlight') instance.applyNightLights(scene, true);
      const current = new Set<THREE.Material>();
      scene.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return;
        (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => current.add(material));
      });
      for (const material of instance.csm.shaders.keys()) {
        if (!current.has(material as THREE.Material)) instance.forgetMaterial(material as THREE.Material);
      }
    }
    if (!lastProjection.current.equals(camera.projectionMatrix)) {
      lastProjection.current.copy(camera.projectionMatrix);
      instance.csm.updateFrustums();
    }
    instance.update();
  }, .5);
  return null;
}
