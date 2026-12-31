import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import '../src/engine/atmosphere';
import { castInLayers, castsIn, FAR_SECONDS, FAR_STEP, farLayerDue, snapToTexels, SUN_CASCADES, SunCascades } from '../src/engine/world/sunCascades';

describe('sun shadow layers', () => {
  it('still finds its place in the Three.js light shader', () => {
    const light = THREE.ShaderChunk.lights_fragment_begin;
    expect(light).toContain(`NUM_DIR_LIGHT_SHADOWS == ${SUN_CASCADES}`);
    expect(light).toContain('sunCascadeShadow()');
    // Caves have one sun light and must keep the stock lookup.
    expect(light).toContain('getShadow( directionalShadowMap[ i ]');
    expect(THREE.ShaderChunk.shadowmap_pars_fragment).toContain('float sunCascadeShadow()');
  });

  it('moves shadow boxes by whole texels only', () => {
    const toSun = new THREE.Vector3(86, 62, 54).normalize();
    const right = new THREE.Vector3(0, 1, 0).cross(toSun).normalize();
    const up = new THREE.Vector3().crossVectors(toSun, right);
    const texel = 0.34;
    for (let i = 0; i < 40; i++) {
      const at = new THREE.Vector3(i * 0.137, 3 + i * 0.05, -i * 0.41);
      const s = snapToTexels(at, toSun, texel, new THREE.Vector3());
      for (const axis of [right, up]) {
        const steps = s.dot(axis) / texel;
        expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-6);
      }
      expect(s.distanceTo(at)).toBeLessThan(texel);
    }
  });

  it('redraws the far layer only when something changed', () => {
    const idle = { moved: 0, seconds: 0, sunMoved: false };
    expect(farLayerDue(idle)).toBe(false);
    expect(farLayerDue({ ...idle, moved: FAR_STEP })).toBe(true);
    expect(farLayerDue({ ...idle, seconds: FAR_SECONDS })).toBe(true);
    expect(farLayerDue({ ...idle, sunMoved: true })).toBe(true);
  });

  it('keeps small things out of the wide layers and honours explicit layers', () => {
    const o = new THREE.Object3D();
    expect(castsIn(o, 2, 2.5, 1)).toBe(false);
    expect(castsIn(o, 2, 2.5, 4)).toBe(true);
    castInLayers(o, [1, 2]);
    expect(castsIn(o, 0, 0, 100)).toBe(false);
    expect(castsIn(o, 1, 0.7, 0.1)).toBe(true);
  });

  it('has one shining light and covers at least 300 m', () => {
    const root = new THREE.Group();
    const cascades = new SunCascades(root, 0xffffff, 2);
    const lights = root.children.filter((o) => (o as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight[];
    expect(lights.map((l) => l.intensity)).toEqual([2, 0, 0]);
    expect(lights.every((l) => l.castShadow)).toBe(true);
    expect(lights[2].shadow.camera.right).toBeGreaterThanOrEqual(300);
    lights[2].shadow.needsUpdate = false;
    cascades.setQuality('fast');
    expect(lights.every((l) => l.shadow.map === null)).toBe(true);
    cascades.dispose();
  });
});
