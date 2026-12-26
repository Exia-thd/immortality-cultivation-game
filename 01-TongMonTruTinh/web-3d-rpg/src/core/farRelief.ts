import type { FarZoneId } from '../data/zones/far/types';
import { fbm, hash2, mixBed, noise, riverBank, smooth, step } from './landNoise';

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Visits the nine cells around a point; each cell has one randomly placed centre. */
function eachCell(x: number, z: number, size: number, seed: number, visit: (dx: number, dz: number, roll: (n: number) => number) => void): void {
  const cx = Math.floor(x / size);
  const cz = Math.floor(z / size);
  for (let i = cx - 1; i <= cx + 1; i++) {
    for (let k = cz - 1; k <= cz + 1; k++) {
      const roll = (n: number): number => hash2(i, k, seed + n);
      visit(x - (i + 0.25 + roll(21) * 0.5) * size, z - (k + 0.25 + roll(22) * 0.5) * size, roll);
    }
  }
}

/** Landforms of the twelve far zones. Like the first six, no two share a silhouette. */
export function farRelief(zoneId: FarZoneId, x: number, z: number, seed: number): number {
  switch (zoneId) {
    case 'lotus_marsh': {
      // Lily ponds with dry dikes between them, and a few low round hills.
      const hill = step(0.25, 0.75, noise(x / 620, z / 620, seed + 9));
      const pond = step(0.08, 0.34, noise(x / 125, z / 125, seed + 7) + noise(x / 47, z / 47, seed + 8) * 0.12) * (1 - hill);
      return mixBed(2.4 + fbm(x / 280, z / 280, seed) * 1.6 + hill * 24, 1 - pond);
    }
    case 'maple_hills': {
      // Long parallel ranges of rounded hills, all leaning the same way.
      const along = (x * 0.8 + z * 0.6) / 300 + fbm(x / 700, z / 700, seed) * 1.3;
      const wave = 0.5 + 0.5 * Math.sin(along * Math.PI * 2);
      const lift = 0.55 + 0.45 * noise(x / 800, z / 800, seed + 9);
      return mixBed(5 + smooth(wave) * 44 * lift + fbm(x / 130, z / 130, seed + 3) * 4, riverBank(x, z, seed + 11, 720, 0.09));
    }
    case 'poison_jungle': {
      // Sodden ground webbed by root ridges as sharp as fences.
      const root = Math.pow(1 - Math.abs(noise(x / 190, z / 190, seed + 7)), 4);
      const twig = Math.pow(1 - Math.abs(noise(x / 78, z / 78, seed + 8)), 5);
      const rise = step(-0.2, 0.7, noise(x / 640, z / 640, seed + 9));
      return mixBed(2.6 + fbm(x / 210, z / 210, seed) * 2.2 + root * (12 + rise * 26) + twig * 4, riverBank(x, z, seed + 11, 360, 0.13));
    }
    case 'desert_sea': {
      // Marching dunes: a long windward slope, a short steep lee. Rock tables and oases interrupt them.
      const u = (x * 0.9 + z * 0.44) / 175 + fbm(x / 420, z / 420, seed) * 1.5;
      const s = u - Math.floor(u);
      const dune = s < 0.72 ? smooth(s / 0.72) : 1 - smooth((s - 0.72) / 0.28);
      const table = step(0.44, 0.52, noise(x / 560, z / 560, seed + 9));
      const oasis = step(0.5, 0.72, noise(x / 380, z / 380, seed + 11)) * (1 - table);
      return mixBed(3.5 + dune * (13 + 9 * noise(x / 900, z / 900, seed + 3)) * (1 - table * 0.8) + table * 34, 1 - oasis);
    }
    case 'azure_isles': {
      // Green islands with beaches, a shallow sea between them.
      const f = fbm(x / 360, z / 360, seed) + noise(x / 95, z / 95, seed + 7) * 0.09;
      const land = step(-0.2, 0.02, f);
      return mixBed(1.8 + step(0.04, 0.6, f) * 46 + noise(x / 70, z / 70, seed + 3) * 0.7, land);
    }
    case 'coral_palace': {
      // The drained sea floor: smooth reef domes above a net of trenches.
      let dome = 0;
      eachCell(x, z, 330, seed, (dx, dz, roll) => {
        const d = Math.hypot(dx, dz) / (95 + roll(23) * 105);
        if (d < 1) dome = Math.max(dome, Math.sqrt(1 - d * d) * (16 + roll(24) * 24));
      });
      return 6 + fbm(x / 240, z / 240, seed) * 7 + dome - (1 - riverBank(x, z, seed + 11, 420, 0.12)) * 13;
    }
    case 'blood_sea': {
      // Dark shelves in a red sea, bristling with fangs of rock.
      const shelf = 4 + step(-0.05, 0.12, fbm(x / 430, z / 430, seed)) * 9;
      const field = step(0, 0.5, noise(x / 520, z / 520, seed + 9));
      const fang = Math.pow(1 - Math.abs(noise(x / 105, z / 105, seed + 7)), 6) * field * 40;
      return mixBed(shelf + fang + noise(x / 60, z / 60, seed + 3), riverBank(x, z, seed + 11, 540, 0.2));
    }
    case 'nether_land': {
      // Stairways of a giant: every slope is cut into broad steps going down to the soul river.
      const slope = (fbm(x / 460, z / 460, seed) * 1.25 + 1) * 4.6;
      const tread = Math.floor(slope);
      return mixBed(2 + (tread + step(0.72, 1, slope - tread)) * 6.2, riverBank(x, z, seed + 11, 560, 0.1));
    }
    case 'crystal_realm': {
      // Cut like a gem: tilted flat facets that meet in sharp creases.
      let sum = 0;
      let weight = 0;
      eachCell(x, z, 210, seed, (dx, dz, roll) => {
        const w = Math.exp(-(dx * dx + dz * dz) / 1500);
        const plane = 4 + Math.pow(roll(23), 1.6) * 42 + ((roll(24) - 0.5) * dx + (roll(25) - 0.5) * dz) * 0.32;
        sum += plane * w;
        weight += w;
      });
      return weight > 1e-12 ? Math.max(1, sum / weight) : 6;
    }
    case 'cloud_isles': {
      // Flat-topped pillars standing in a sea of cloud.
      const f = noise(x / 230, z / 230, seed) + noise(x / 80, z / 80, seed + 1) * 0.2;
      const top = 20 + noise(x / 640, z / 640, seed + 9) * 11 + step(0.42, 0.52, f) * 19;
      return mixBed(top + noise(x / 70, z / 70, seed + 3) * 0.8, step(-0.1, 0.02, f));
    }
    case 'starfall_plain': {
      // A plain hit by fallen stars: ringed craters, the largest filled with a mirror of ice.
      let h = 6 + fbm(x / 520, z / 520, seed) * 9;
      eachCell(x, z, 430, seed, (dx, dz, roll) => {
        const r = 45 + Math.pow(roll(23), 2) * 135;
        const d = Math.hypot(dx, dz) / r;
        if (d >= 1.7) return;
        const rim = Math.exp(-Math.pow((d - 1) / 0.22, 2)) * (5 + r * 0.075);
        h = d < 1 ? mix(r > 85 ? -4 : 0.8, h, smooth(d)) + rim : h + rim;
      });
      return h;
    }
    case 'heaven_court': {
      // Square stepped platforms of a ruined palace city; some have lost a corner.
      let h = 0;
      eachCell(x, z, 460, seed, (dx, dz, roll) => {
        const half = 120 + roll(23) * 95;
        const d = 1 - Math.max(Math.abs(dx), Math.abs(dz)) / half;
        if (d <= 0 || (roll(24) < 0.4 && dx * (roll(25) - 0.5) > 0 && dz * (roll(26) - 0.5) > 0)) return;
        const tier = Math.min(3.999, d * 5.2);
        const tread = Math.floor(tier);
        h = Math.max(h, (tread + step(0, 0.3, tier - tread)) * 8.5);
      });
      return 3 + fbm(x / 340, z / 340, seed) * 2.4 + h;
    }
  }
}
