import * as THREE from 'three';
import type { CharacterAnimator } from '../engine/animator';

const frustum = new THREE.Frustum();
const matrix = new THREE.Matrix4();
const sphere = new THREE.Sphere(new THREE.Vector3(), 1.9);
const FULL_RATE_RADIUS = 24;

/** Call once a frame, before `updateBystander`. */
export function lookFrom(camera: THREE.Camera): void {
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
}

/** Bystanders keep the soft blob under their feet; a full shadow would draw all of their 60-90k triangles again. */
export function dropCastShadows(body: THREE.Object3D): void {
  body.traverse((o) => {
    o.castShadow = false;
  });
}

export interface AnimationClock {
  owed: number;
}

/** Draws and animates somebody only as much as the player can notice. */
export function updateBystander(root: THREE.Object3D, body: THREE.Object3D | null, animator: CharacterAnimator | null, clock: AnimationClock, distance: number, dt: number): void {
  if (!body) return;
  sphere.center.copy(root.position);
  sphere.center.y += 1;
  body.visible = frustum.intersectsSphere(sphere);
  clock.owed += dt;
  if (!body.visible || (distance > FULL_RATE_RADIUS && clock.owed < 1 / 24)) return;
  animator?.update(Math.min(0.1, clock.owed));
  clock.owed = 0;
}
