import * as THREE from 'three';
import type { WorkQueue } from './workQueue';

export const TERRAIN_CHUNK = 500;
const SEGS = 46;
const STEP = TERRAIN_CHUNK / SEGS;
const BUILD_RANGE = 1120;
const DROP_RANGE = 1450;
/** The ground textures repeat this many times per UV unit, and one UV unit covers 2 km. */
const UV_METRES = 2000;

export interface TerrainChunks {
  group: THREE.Group;
  /** Height of the drawn triangles, which are ~11 m wide and differ from the height function. */
  meshHeight: (x: number, z: number) => number;
  update: (x: number, z: number) => void;
  dispose: () => void;
}

interface Chunk {
  mesh: THREE.Mesh | null;
  dropped: boolean;
}

/** Ground of a zone in 500 m tiles that exist only around the player. */
export function createTerrainChunks(o: {
  halfSize: number;
  material: THREE.Material;
  height: (x: number, z: number) => number;
  /** Writes the vertex colour for a point into `out`. */
  color: (x: number, z: number, y: number, out: THREE.Color) => void;
  queue: WorkQueue;
}): TerrainChunks {
  const group = new THREE.Group();
  group.name = 'TerrainChunks';
  const count = Math.round((o.halfSize * 2) / TERRAIN_CHUNK);
  const chunks = new Map<number, Chunk>();
  const index = new Uint16Array(SEGS * SEGS * 6);
  for (let j = 0, k = 0; j < SEGS; j++) {
    for (let i = 0; i < SEGS; i++) {
      const a = j * (SEGS + 1) + i;
      const c = a + SEGS + 1;
      index.set([a, c, a + 1, c, c + 1, a + 1], k);
      k += 6;
    }
  }
  const sharedIndex = new THREE.BufferAttribute(index, 1);
  const tint = new THREE.Color();

  function* build(cx: number, cz: number, chunk: Chunk): Generator<void> {
    const x0 = -o.halfSize + cx * TERRAIN_CHUNK;
    const z0 = -o.halfSize + cz * TERRAIN_CHUNK;
    const side = SEGS + 1;
    // One extra ring of samples makes the normals match across tile borders.
    const pad = side + 2;
    const heights = new Float32Array(pad * pad);
    for (let j = 0; j < pad; j++) {
      for (let i = 0; i < pad; i++) heights[j * pad + i] = o.height(x0 + (i - 1) * STEP, z0 + (j - 1) * STEP);
      if (j % 6 === 5) yield;
    }
    const position = new Float32Array(side * side * 3);
    const normal = new Float32Array(side * side * 3);
    const uv = new Float32Array(side * side * 2);
    const color = new Float32Array(side * side * 3);
    let low = Infinity;
    let high = -Infinity;
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        const n = j * side + i;
        const h = (j + 1) * pad + i + 1;
        const x = x0 + i * STEP;
        const z = z0 + j * STEP;
        const y = heights[h];
        position[n * 3] = x;
        position[n * 3 + 1] = y;
        position[n * 3 + 2] = z;
        const nx = heights[h - 1] - heights[h + 1];
        const nz = heights[h - pad] - heights[h + pad];
        const len = Math.hypot(nx, 2 * STEP, nz);
        normal[n * 3] = nx / len;
        normal[n * 3 + 1] = (2 * STEP) / len;
        normal[n * 3 + 2] = nz / len;
        uv[n * 2] = x / UV_METRES + 0.5;
        uv[n * 2 + 1] = 0.5 - z / UV_METRES;
        o.color(x, z, y, tint);
        color[n * 3] = tint.r;
        color[n * 3 + 1] = tint.g;
        color[n * 3 + 2] = tint.b;
        if (y < low) low = y;
        if (y > high) high = y;
      }
      if (j % 12 === 11) yield;
    }
    const geo = new THREE.BufferGeometry();
    geo.setIndex(sharedIndex);
    geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
    geo.boundingSphere = new THREE.Sphere(
      new THREE.Vector3(x0 + TERRAIN_CHUNK / 2, (low + high) / 2, z0 + TERRAIN_CHUNK / 2),
      Math.hypot(TERRAIN_CHUNK * Math.SQRT1_2, (high - low) / 2)
    );
    const mesh = new THREE.Mesh(geo, o.material);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    chunk.mesh = mesh;
    group.add(mesh);
  }

  const reach = (cx: number, cz: number, x: number, z: number): number => {
    const x0 = -o.halfSize + cx * TERRAIN_CHUNK;
    const z0 = -o.halfSize + cz * TERRAIN_CHUNK;
    return Math.hypot(Math.max(x0 - x, 0, x - x0 - TERRAIN_CHUNK), Math.max(z0 - z, 0, z - z0 - TERRAIN_CHUNK));
  };

  const drop = (chunk: Chunk): void => {
    chunk.dropped = true;
    if (!chunk.mesh) return;
    group.remove(chunk.mesh);
    // The index is shared by every tile; detach it so disposing one tile leaves the others alone.
    chunk.mesh.geometry.setIndex(null);
    chunk.mesh.geometry.dispose();
  };

  return {
    group,
    meshHeight: (x, z) => {
      const gx = (x + o.halfSize) / STEP;
      const gz = (z + o.halfSize) / STEP;
      const ix = Math.floor(gx);
      const iz = Math.floor(gz);
      const fx = gx - ix;
      const fz = gz - iz;
      const h = (i: number, j: number): number => o.height(i * STEP - o.halfSize, j * STEP - o.halfSize);
      const near = h(ix + 1, iz);
      const far = h(ix, iz + 1);
      if (fx + fz <= 1) {
        const c = h(ix, iz);
        return c + (near - c) * fx + (far - c) * fz;
      }
      const c = h(ix + 1, iz + 1);
      return c + (far - c) * (1 - fx) + (near - c) * (1 - fz);
    },
    update: (x, z) => {
      for (const [key, chunk] of chunks) {
        if (reach(Math.floor(key / 100), key % 100, x, z) <= DROP_RANGE) continue;
        drop(chunk);
        chunks.delete(key);
      }
      const wanted: Array<{ cx: number; cz: number; d: number }> = [];
      for (let cx = 0; cx < count; cx++) {
        for (let cz = 0; cz < count; cz++) {
          if (chunks.has(cx * 100 + cz)) continue;
          const d = reach(cx, cz, x, z);
          if (d <= BUILD_RANGE) wanted.push({ cx, cz, d });
        }
      }
      wanted.sort((a, b) => a.d - b.d);
      for (const w of wanted) {
        const chunk: Chunk = { mesh: null, dropped: false };
        chunks.set(w.cx * 100 + w.cz, chunk);
        o.queue.add(build(w.cx, w.cz, chunk), () => chunk.dropped);
      }
    },
    dispose: () => {
      for (const c of chunks.values()) drop(c);
      chunks.clear();
    },
  };
}
