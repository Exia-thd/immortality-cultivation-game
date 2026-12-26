import * as THREE from 'three';
import type { ElementType } from '../../../core/types';

/** Three flat tones: a bright core, the element colour and a dark ink rim. */
export interface StrokePalette {
  core: THREE.Color;
  body: THREE.Color;
  rim: THREE.Color;
}

export const INK = 0x14121f;

/** Body colours. Kim is pale steel-gold and Tho ochre, so the two stay apart. */
export const ELEMENT_COLORS: Record<ElementType, number> = {
  Kim: 0xffdf8a,
  Moc: 0x4fce5d,
  Thuy: 0x2f9df4,
  Hoa: 0xff5a1f,
  Tho: 0xc07a34,
  Loi: 0xa66bff,
  Ma: 0xb3205f,
};

const WHITE = new THREE.Color(1, 1, 1);

/** The particle shader derives its tones with the same formula. */
export function makePalette(body: THREE.Color): StrokePalette {
  return {
    body,
    core: body.clone().lerp(WHITE, 0.82),
    rim: new THREE.Color(body.r * 0.26 + 0.004, body.g * 0.2 + 0.003, body.b * 0.36 + 0.012),
  };
}

const cache = new Map<number, StrokePalette>();

export function paletteFor(hex: number): StrokePalette {
  let p = cache.get(hex);
  if (!p) {
    p = makePalette(new THREE.Color(hex));
    cache.set(hex, p);
  }
  return p;
}

let seed: number | null = null;

/** Random source of the stroke effects. The effect viewer fixes the seed so that scrubbing is repeatable. */
export function strokeRandom(): number {
  if (seed === null) return Math.random();
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

export function setStrokeSeed(value: number | null): void {
  seed = value;
}
