import * as THREE from 'three';
import { mulberry32 } from '../../core/prng';
import type { ZonePalette } from '../../data/zones/palettes';

interface RidgeLayer {
  radius: number;
  height: number;
  peaks: number;
  /** Peak half-width in radians. */
  width: number;
}

/** Near to far. Taller toward the back, so the shared haze separates them into three tones. */
const LAYERS: readonly RidgeLayer[] = [
  { radius: 1085, height: 95, peaks: 26, width: 0.07 },
  { radius: 1190, height: 215, peaks: 30, width: 0.05 },
  { radius: 1300, height: 370, peaks: 22, width: 0.052 },
];
const SEGMENTS = 540;
const ROWS = 9;

/** Karst mountain ranges on the horizon, in the layered style of ink landscape painting. They travel with the player and hide the edge of the streamed ground. */
export function createRidgeRing(seed: number, palette: ZonePalette): { mesh: THREE.Mesh; dispose: () => void } {
  const rng = mulberry32(seed + 7707);
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const cliff = new THREE.Color(palette.terrain.cliff);
  const top = new THREE.Color(palette.foliage.snow > 0.5 ? palette.terrain.peak : palette.terrain.meadow);
  const c = new THREE.Color();

  for (const layer of LAYERS) {
    const peaks = Array.from({ length: layer.peaks }, (_, i) => ({
      at: ((i + (rng() - 0.5) * 0.9) / layer.peaks) * Math.PI * 2,
      width: layer.width * (0.55 + rng() * 0.9),
      height: layer.height * (0.45 + rng() * 0.75),
      /** Low values make rounded hills, high values make steep-sided pillars. */
      steep: 1.7 + rng() * 2.2,
    }));
    const phase = rng() * 100;
    const wobble = (a: number, f: number): number => Math.sin(a * f + phase) * 0.5 + Math.sin(a * f * 2.3 + phase * 1.7) * 0.3 + Math.sin(a * f * 5.1 + phase * 0.6) * 0.2;
    const crest = (a: number): number => {
      let h = layer.height * 0.16;
      for (const p of peaks) {
        const d = Math.abs(Math.atan2(Math.sin(a - p.at), Math.cos(a - p.at))) / p.width;
        if (d < 3) h = Math.max(h, p.height * Math.exp(-Math.pow(d, p.steep)));
      }
      return h * (1 + wobble(a, 41) * 0.09) + wobble(a, 97) * layer.height * 0.02;
    };
    const base = positions.length / 3;
    for (let s = 0; s <= SEGMENTS; s++) {
      const a = ((s % SEGMENTS) / SEGMENTS) * Math.PI * 2;
      const h = crest(a);
      for (let r = 0; r < ROWS; r++) {
        const t = r / (ROWS - 1);
        // Gullies: the face moves in and out along the ring, more in the middle than at the crest.
        const gully = wobble(a + t * 0.012, 63) * 22 * Math.sin(t * Math.PI) + wobble(a, 150) * 7;
        const radius = layer.radius + t * h * 0.42 + gully;
        const y = -45 + (h + 45) * Math.pow(t, 0.85);
        positions.push(Math.cos(a) * radius, y, Math.sin(a) * radius);
        const strata = 0.86 + 0.14 * Math.sin(y * 0.16 + wobble(a, 20) * 4);
        c.copy(cliff).multiplyScalar(strata).lerp(top, THREE.MathUtils.smoothstep(t, 0.62, 0.98) * 0.75);
        colors.push(c.r, c.g, c.b);
      }
    }
    for (let s = 0; s < SEGMENTS; s++) {
      for (let r = 0; r < ROWS - 1; r++) {
        const i = base + s * ROWS + r;
        indices.push(i, i + 1, i + ROWS, i + 1, i + ROWS + 1, i + ROWS);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'RidgeRing';
  mesh.frustumCulled = false;
  return {
    mesh,
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
