import * as THREE from 'three';

/**
 * Fast vertex-clustering decimation for dense scanned meshes (rocks, stumps, bark).
 * Vertices inside one grid cell collapse to their average position. They stay separate vertices
 * when their UVs are far apart, so texture seams keep their colours without opening cracks.
 */
export function clusterDecimate(source: THREE.BufferGeometry, cellsAlongLongestSide: number): THREE.BufferGeometry {
  const pos = source.attributes.position;
  const uv = source.attributes.uv;
  if (!pos || !uv || source.morphAttributes.position) return source;
  source.computeBoundingBox();
  const box = source.boundingBox!;
  const size = box.getSize(new THREE.Vector3());
  const cell = Math.max(size.x, size.y, size.z) / cellsAlongLongestSide;
  if (!(cell > 0)) return source;

  const cellIds = new Map<string, number>();
  const sums: number[] = [];
  const vertexIds = new Map<string, number>();
  const outCell: number[] = [];
  const outUv: number[] = [];
  const remap = new Uint32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = `${Math.floor((x - box.min.x) / cell)},${Math.floor((y - box.min.y) / cell)},${Math.floor((z - box.min.z) / cell)}`;
    let c = cellIds.get(key);
    if (c === undefined) {
      c = cellIds.size;
      cellIds.set(key, c);
      sums.push(0, 0, 0, 0);
    }
    sums[c * 4] += x;
    sums[c * 4 + 1] += y;
    sums[c * 4 + 2] += z;
    sums[c * 4 + 3]++;
    const u = uv.getX(i);
    const v = uv.getY(i);
    const vertexKey = `${c}|${Math.round(u * 10)}|${Math.round(v * 10)}`;
    let id = vertexIds.get(vertexKey);
    if (id === undefined) {
      id = outCell.length;
      vertexIds.set(vertexKey, id);
      outCell.push(c);
      outUv.push(u, v);
    }
    remap[i] = id;
  }

  const index: number[] = [];
  const count = source.index ? source.index.count : pos.count;
  const at = (i: number): number => remap[source.index ? source.index.getX(i) : i];
  for (let i = 0; i + 2 < count; i += 3) {
    const a = at(i);
    const b = at(i + 1);
    const c = at(i + 2);
    if (outCell[a] === outCell[b] || outCell[b] === outCell[c] || outCell[a] === outCell[c]) continue;
    index.push(a, b, c);
  }

  const outPos = new Float32Array(outCell.length * 3);
  outCell.forEach((c, i) => {
    for (let k = 0; k < 3; k++) outPos[i * 3 + k] = sums[c * 4 + k] / sums[c * 4 + 3];
  });

  // Smooth normals across the whole cell, so UV seams do not show up as creases.
  const cellNormals = new Float32Array(cellIds.size * 3);
  const pa = new THREE.Vector3();
  const pb = new THREE.Vector3();
  const pc = new THREE.Vector3();
  for (let i = 0; i < index.length; i += 3) {
    pa.fromArray(outPos, index[i] * 3);
    pb.fromArray(outPos, index[i + 1] * 3).sub(pa);
    pc.fromArray(outPos, index[i + 2] * 3).sub(pa);
    pb.cross(pc);
    for (let k = 0; k < 3; k++) {
      const c = outCell[index[i + k]] * 3;
      cellNormals[c] += pb.x;
      cellNormals[c + 1] += pb.y;
      cellNormals[c + 2] += pb.z;
    }
  }
  const outNormal = new Float32Array(outPos.length);
  outCell.forEach((c, i) => {
    pa.fromArray(cellNormals, c * 3).normalize().toArray(outNormal, i * 3);
  });

  const result = new THREE.BufferGeometry();
  result.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
  result.setAttribute('normal', new THREE.BufferAttribute(outNormal, 3));
  result.setAttribute('uv', new THREE.Float32BufferAttribute(outUv, 2));
  result.setIndex(index);
  return result;
}
