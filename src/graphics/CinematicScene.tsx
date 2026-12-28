import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CinematicPostFX, GRAPHICS_PRESETS, type GraphicsPreset } from './CinematicPostFX';
import { sampleGraphicsFrame } from './graphicsSettings';

/** A positive render priority delegates the only scene render to the composer. */
export function CinematicScene({ preset }: { preset: GraphicsPreset }) {
  const { gl, scene, camera, size, setDpr } = useThree();
  const pipeline = useRef<CinematicPostFX | null>(null);
  useEffect(() => {
    const fx = new CinematicPostFX(gl, scene, camera, size.width, size.height, preset);
    pipeline.current = fx;
    return () => {
      pipeline.current = null;
      fx.dispose();
    };
  }, [gl, scene, camera]);
  useEffect(() => {
    setDpr(Math.min(window.devicePixelRatio || 1, GRAPHICS_PRESETS[preset].maxPixelRatio));
    pipeline.current?.applyPreset(preset);
    if ('far' in camera) { const perspective = camera as THREE.PerspectiveCamera; perspective.far = GRAPHICS_PRESETS[preset].renderDistance; perspective.updateProjectionMatrix(); }
  }, [preset, setDpr, camera]);
  useEffect(() => { pipeline.current?.setSize(size.width, size.height); }, [size.width, size.height]);
  useFrame((_, delta) => {
    sampleGraphicsFrame(delta);
    if (pipeline.current) {
      pipeline.current.setPhotoMode(scene.userData.cameraMode === 'photo', scene.userData.cameraFocusDistance || 45);
      pipeline.current.render(delta);
    }
    else gl.render(scene, camera);
  }, 1);
  return null;
}
