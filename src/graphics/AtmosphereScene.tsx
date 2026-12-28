import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CinematicAtmosphere } from './CinematicAtmosphere';
import type { GraphicsPreset } from './CinematicPostFX';
import { isDistantFogEnabled, onDistantFogChange } from './fogSettings';
import { getLightingMood, onLightingMoodChange } from './moodSettings';
import { isDayNightEnabled, onDayNightChange, sampleDayNight } from './dayNightCycle';

export function AtmosphereScene({preset}: {preset: GraphicsPreset}) {
  const { gl, scene, camera } = useThree();
  const atmosphere = useRef<CinematicAtmosphere | null>(null);
  const lastProjection = useRef(new THREE.Matrix4());
  const scanAt = useRef(0);
  const cycleAt = useRef(0);
  const bakeAt = useRef(0);
  useEffect(() => {
    const instance = new CinematicAtmosphere(gl, scene, camera, preset);
    atmosphere.current = instance;
    instance.setDistantFog(isDistantFogEnabled());
    const stopFogListener = onDistantFogChange(enabled => instance.setDistantFog(enabled));
    instance.setMood(getLightingMood(), scene);
    cycleAt.current=0;bakeAt.current=0;
    const stopCycleListener=onDayNightChange(()=>{cycleAt.current=0;bakeAt.current=0;if(!isDayNightEnabled())instance.setMood(getLightingMood(),scene);});
    const stopMoodListener = onLightingMoodChange(mood => {if(!isDayNightEnabled()&&instance.currentMood!==mood)instance.setMood(mood, scene);});
    instance.normalizeModelMaterials(scene);
    return () => { stopFogListener(); stopMoodListener(); stopCycleListener(); instance.applyNightLights(scene,false); scene.fog = null; atmosphere.current = null; instance.dispose(); };
  }, [gl, scene, camera, preset]);
  useFrame(({ clock }) => {
    const instance = atmosphere.current;
    if (!instance) return;
    if(isDayNightEnabled()&&clock.elapsedTime>=cycleAt.current){
      cycleAt.current=clock.elapsedTime+.25;
      const sample=sampleDayNight(Date.now()),rebake=clock.elapsedTime>=bakeAt.current;
      if(rebake)bakeAt.current=clock.elapsedTime+30;
      instance.setCycleBlend(sample.from,sample.to,sample.mix,rebake);
    }
    if (clock.elapsedTime >= scanAt.current) {
      scanAt.current = clock.elapsedTime + 1;
      const current = instance.normalizeModelMaterials(scene);
      instance.applyNightLights(scene, instance.nightLevel>0, instance.nightLevel);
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
