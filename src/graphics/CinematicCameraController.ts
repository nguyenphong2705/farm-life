import * as THREE from 'three';
import type { CameraState } from '../camera';

export type CameraMode = 'cinematic' | 'topDown' | 'follow' | 'photo';

/** Interpolates the existing orbit controls without changing saved farm coordinates. */
export class CinematicCameraController {
  private lookAt = new THREE.Vector3();
  private desiredPosition = new THREE.Vector3();
  private desiredTarget = new THREE.Vector3();
  private initialized = false;
  constructor(privateCamera: THREE.PerspectiveCamera) { this.camera = privateCamera; }
  private camera: THREE.PerspectiveCamera;

  update(delta: number, view: CameraState, mode: CameraMode, player: {x:number;y:number}) {
    const follow = mode === 'follow';
    const x = follow ? player.x : view.x;
    const z = follow ? player.y : view.y;
    const height = follow ? 1 : 0;
    const pitch = THREE.MathUtils.clamp(view.pitch, .6, 1.54);
    const radius = THREE.MathUtils.clamp(95 * .14 / view.zoom, 5, 180);
    const horizontal = radius * Math.cos(pitch);
    this.desiredTarget.set(x, height, z);
    this.desiredPosition.set(x + horizontal * Math.sin(view.yaw), height + radius * Math.sin(pitch), z + horizontal * Math.cos(view.yaw));
    this.desiredPosition.y = Math.max(3.5, this.desiredPosition.y);
    const factor = this.initialized ? 1 - Math.exp(-Math.max(0, delta) * 5) : 1;
    this.initialized = true;
    this.camera.position.lerp(this.desiredPosition, factor);
    this.lookAt.lerp(this.desiredTarget, factor);
    this.camera.lookAt(this.lookAt);
    this.camera.updateMatrixWorld();
    const fov = mode === 'photo' ? 32 : mode === 'topDown' ? 45 : mode === 'follow' ? 38 : 36;
    const nextFov = THREE.MathUtils.lerp(this.camera.fov, fov, factor);
    if (Math.abs(this.camera.fov - nextFov) > .001) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
    return this.camera.position.distanceTo(this.lookAt);
  }
}
