import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HengdaoWeapon } from '../src/engine/hengdaoWeapon';

describe('Hengdao blade forms', () => {
  it('drops the crimson halo at once when play starts from the title showcase', () => {
    const blade = new HengdaoWeapon(new THREE.Scene());
    blade.setForm(2);
    for (let i = 0; i < 120; i++) blade.update(1 / 60);
    expect(blade.backHalo.visible).toBe(true);
    blade.setForm(0, true);
    blade.update(1 / 60);
    expect(blade.backHalo.visible).toBe(false);
  });
});
