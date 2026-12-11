import * as THREE from 'three';
import { FOLLOW_CAMERA } from '../config/streetField';
import type { Vec2 } from '../core/math';

/** Creates an angled 2.5D perspective camera for the pitch. */
export function createFollowCamera(aspect: number): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(FOLLOW_CAMERA.fov, aspect, 0.1, 200);
  camera.position.set(FOLLOW_CAMERA.offsetX, FOLLOW_CAMERA.offsetY, FOLLOW_CAMERA.offsetZ);
  camera.lookAt(0, 0, 0);
  return camera;
}

/** Smoothly pans the 2.5D camera to follow the ball. */
export function updateFollowCamera(
  camera: THREE.PerspectiveCamera,
  ballPos: Vec2,
  dt: number,
): void {
  const desiredTargetX = ballPos.x * FOLLOW_CAMERA.targetXScale;
  const desiredTargetZ = ballPos.y * FOLLOW_CAMERA.targetZScale;

  const currentTargetX = camera.position.x - FOLLOW_CAMERA.offsetX;
  const currentTargetZ = camera.position.z - FOLLOW_CAMERA.offsetZ;

  const alpha = 1 - Math.exp(-FOLLOW_CAMERA.followSpeed * Math.max(dt, 0));
  const targetX = currentTargetX + (desiredTargetX - currentTargetX) * alpha;
  const targetZ = currentTargetZ + (desiredTargetZ - currentTargetZ) * alpha;

  camera.position.set(
    targetX + FOLLOW_CAMERA.offsetX,
    FOLLOW_CAMERA.offsetY,
    targetZ + FOLLOW_CAMERA.offsetZ,
  );
  camera.lookAt(targetX, 0, targetZ);
}

/** Updates camera aspect ratio after a viewport resize. */
export function resizeFollowCamera(
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
): void {
  if (width <= 0 || height <= 0) return;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}
