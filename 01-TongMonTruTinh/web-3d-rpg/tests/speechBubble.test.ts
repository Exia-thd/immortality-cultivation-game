import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { fitSpeechBubble } from '../src/game/nameplate';

function fit(anchor: [number, number, number], aspect = 16 / 9) {
  const camera = new THREE.PerspectiveCamera(58, aspect, 0.2, 2700);
  camera.position.set(4, 3, 7);
  camera.rotation.set(-0.1, 0.8, 0, 'YXZ');
  camera.updateMatrixWorld();
  const sprite = new THREE.Sprite();
  sprite.scale.set(3, 0.6, 1);
  fitSpeechBubble(sprite, new THREE.Vector3(...anchor).applyMatrix4(camera.matrixWorld), camera);
  const at = sprite.position.clone().applyMatrix4(camera.matrixWorldInverse);
  const halfH = -at.z * Math.tan(THREE.MathUtils.degToRad(29));
  const halfW = halfH * aspect;
  return {
    sprite,
    /** Share of the screen height. */
    width: sprite.scale.x / (2 * halfH),
    left: (at.x - sprite.scale.x / 2) / halfW,
    right: (at.x + sprite.scale.x / 2) / halfW,
    top: (at.y + sprite.scale.y / 2) / halfH,
    bottom: (at.y - sprite.scale.y / 2) / halfH,
  };
}

describe('speech bubbles', () => {
  it('keep their full size from afar', () => {
    const b = fit([0, 0, -9]);
    expect(b.sprite.scale.x).toBeCloseTo(3);
    expect(b.bottom).toBeCloseTo(0);
  });

  it('stop growing on the screen when the speaker comes close, and keep their shape', () => {
    for (const depth of [4, 2, 1, 0.5]) {
      const b = fit([0, 0, -depth]);
      expect(b.width).toBeCloseTo(0.44);
      expect(b.sprite.scale.y / b.sprite.scale.x).toBeCloseTo(0.2);
    }
  });

  it('stay on the screen while the speaker is on it', () => {
    const tan = Math.tan(THREE.MathUtils.degToRad(29));
    for (const aspect of [16 / 9, 21 / 9, 4 / 3, 0.6])
      for (const depth of [1.5, 3, 8])
        for (const x of [-1, 0, 1])
          for (const y of [-0.9, 0, 1]) {
            const b = fit([x * depth * tan * aspect, y * depth * tan, -depth], aspect);
            expect(Math.max(-b.left, b.right, b.top, -b.bottom)).toBeLessThan(1 + 1e-9);
          }
  });

  it('leave the screen with the speaker and hide behind the camera', () => {
    expect(fit([20, 0, -3]).left).toBeGreaterThan(1);
    expect(fit([0, 0, 2]).sprite.visible).toBe(false);
  });
});
