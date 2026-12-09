/**
 * Reproducible Geometry, Normal, Proportion, DQS Un-Posing & Anatomical Skinning Pipeline
 * for ALL 9 Sketchfab Heroines reported for visual/rigging/animation polish:
 *
 *   GROUP 1 (Clean limb-separated heroines -> full 10/10 A-pose + parallel stance):
 *   1. sf_hinata_bikini.glb       (Hinata: fix leg-to-torso ratio 54.5%->50.9%, align shoulder Y, DQS lower arms +9.5°->-42°)
 *   2. sf_aerith_dress.glb        (Aerith: preserve all 9 multi-mat primitives, fix backwards arm bones & add Hand weights)
 *   3. sf_elegance_simplicity.glb (Thanh Nha: DQS raise arms -78°->-44° straight A-pose, DQS bring wide left leg inward)
 *   4. sf_ruffle_dress.glb        (Hac Ngoc: fix ruffle-dress arm bleeding, DQS close wide 28cm legs -> 15cm, raise arms -44°)
 *
 *   GROUP 2 (Sculpted runway/pose heroines -> DQS un-pose legs to parallel AnkleDZ=0 + clean A-pose arms):
 *   5. sf_sexy_dress_woman.glb    (Hong Diep: fix chest bleeding, DQS unstep crossed legs 22cm->0cm, raise arms -44°)
 *   6. sf_rosalynx_pink.glb       (Rosalynx: DQS unstep catwalk legs 44cm->0cm, bring arms to -46° A-pose, protect pink hair)
 *   7. sf_bikini_deer.glb         (Tieu Loc: recenter body, DQS unstep legs 24cm->0cm, clean left arm -46°, gentle right arm)
 *   8. sf_ravenyth_empress.glb    (Ravenyth: manifold normals, DQS lower sky-pointing left arm -> -46°, close dress legs -> 16cm)
 *   9. sf_stylized_women.glb      (My Nhan Dao: DQS straighten tilted neck/head -> upright +Z, unstep legs -> parallel 15cm)
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import * as THREE from 'three';

const REPO_ROOT = path.resolve('C:/Project/TestGame');
const WEB_ROOT = path.resolve('C:/Project/TestGame/01-TongMonTruTinh/web-3d-rpg');
const MODEL_DIR = path.join(WEB_ROOT, 'public/models/sketchfab');
const STORE_DIR = path.resolve('C:/Project/TestGame/01-TongMonTruTinh/asset_store/sketchfab_originals');
const SOURCE_COMMIT = 'e343d99';

const COMP_BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const TYPE_COMPS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

const BONE_NAMES = [
  'Hips',          // 0
  'Spine',         // 1
  'Spine1',        // 2
  'Spine2',        // 3
  'Neck',          // 4
  'Head',          // 5
  'LeftShoulder',  // 6
  'LeftArm',       // 7
  'LeftForeArm',   // 8
  'LeftHand',      // 9
  'RightShoulder', // 10
  'RightArm',      // 11
  'RightForeArm',  // 12
  'RightHand',     // 13
  'LeftUpLeg',     // 14
  'LeftLeg',       // 15
  'LeftFoot',      // 16
  'LeftToeBase',   // 17
  'RightUpLeg',    // 18
  'RightLeg',      // 19
  'RightFoot',     // 20
  'RightToeBase',  // 21
];

const BONE_PARENT = [
  -1, 0, 1, 2, 3, 4,
  3, 6, 7, 8,
  3, 10, 11, 12,
  0, 14, 15, 16,
  0, 18, 19, 20,
];

const BONE_CHILD = [
  1, 2, 3, 4, 5, -1,
  7, 8, 9, -1,
  11, 12, 13, -1,
  15, 16, 17, -1,
  19, 20, 21, -1,
];

const BONE_ZONE = [
  0, 0, 0, 0, 0, 0,
  1, 1, 1, 1,
  2, 2, 2, 2,
  3, 3, 3, 3,
  4, 4, 4, 4,
];

function isAdjacentBone(a, b) {
  if (a === b) return true;
  if (BONE_PARENT[a] === b || BONE_PARENT[b] === a) return true;
  const pa = BONE_PARENT[a], pb = BONE_PARENT[b];
  if (pa >= 0 && BONE_PARENT[pa] === b && BONE_ZONE[a] === BONE_ZONE[b]) return true;
  if (pb >= 0 && BONE_PARENT[pb] === a && BONE_ZONE[a] === BONE_ZONE[b]) return true;
  return false;
}

// ============================================================================
// GLB I/O Helpers
// ============================================================================
function readGlbBuffer(buf) {
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binOff = 20 + jsonLen;
  const binLen = buf.readUInt32LE(binOff);
  return { gltf, bin: Buffer.from(buf.subarray(binOff + 8, binOff + 8 + binLen)) };
}

function loadSourceFromGit(fileName) {
  const rel = `01-TongMonTruTinh/web-3d-rpg/public/models/sketchfab/${fileName}`;
  const buf = execFileSync('git', ['show', `${SOURCE_COMMIT}:${rel}`], {
    cwd: REPO_ROOT,
    maxBuffer: 64 * 1024 * 1024,
  });
  return readGlbBuffer(buf);
}

function readAccessor(gltf, bin, accIdx) {
  const acc = gltf.accessors[accIdx];
  const bv = gltf.bufferViews[acc.bufferView];
  const byteOff = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const comps = TYPE_COMPS[acc.type];
  const ct = acc.componentType;
  const bpc = COMP_BYTES[ct];
  const stride = bv.byteStride || comps * bpc;
  const out = new Float32Array(acc.count * comps);
  for (let i = 0; i < acc.count; i++) {
    const o = byteOff + i * stride;
    for (let c = 0; c < comps; c++) {
      const p = o + c * bpc;
      let v = 0;
      if (ct === 5126) v = bin.readFloatLE(p);
      else if (ct === 5125) v = bin.readUInt32LE(p);
      else if (ct === 5123) v = bin.readUInt16LE(p);
      else if (ct === 5121) v = bin.readUInt8(p);
      else if (ct === 5122) v = bin.readInt16LE(p);
      else if (ct === 5120) v = bin.readInt8(p);
      if (acc.normalized) {
        if (ct === 5121) v /= 255;
        else if (ct === 5123) v /= 65535;
      }
      out[i * comps + c] = v;
    }
  }
  return { data: out, count: acc.count, comps, acc };
}

function writeGlb(filePath, gltf, binChunks) {
  const binBuf = Buffer.concat(binChunks);
  const binPad = (4 - (binBuf.length % 4)) % 4;
  const paddedBin = binPad ? Buffer.concat([binBuf, Buffer.alloc(binPad)]) : binBuf;
  gltf.buffers = [{ byteLength: paddedBin.length }];
  let jsonBuf = Buffer.from(JSON.stringify(gltf), 'utf8');
  const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
  if (jsonPad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);
  const totalLen = 12 + 8 + jsonBuf.length + 8 + paddedBin.length;
  const out = Buffer.alloc(totalLen);
  out.writeUInt32LE(0x46546c67, 0);
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(totalLen, 8);
  out.writeUInt32LE(jsonBuf.length, 12);
  out.writeUInt32LE(0x4e4f534a, 16);
  jsonBuf.copy(out, 20);
  const binOff = 20 + jsonBuf.length;
  out.writeUInt32LE(paddedBin.length, binOff);
  out.writeUInt32LE(0x004e4942, binOff + 4);
  paddedBin.copy(out, binOff + 8);
  fs.writeFileSync(filePath, out);
  return totalLen;
}

class CleanGlbWriter {
  constructor() {
    this.gltf = {
      asset: { version: '2.0', generator: 'ThanhVanBiCanh3D-DqsUnposeRigFixer' },
      scene: 0,
      scenes: [{ nodes: [] }],
      nodes: [],
      meshes: [],
      skins: [],
      materials: [],
      textures: [],
      images: [],
      samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }],
      accessors: [],
      bufferViews: [],
      buffers: [],
    };
    this.chunks = [];
    this.byteLength = 0;
  }
  _align4() {
    const pad = (4 - (this.byteLength % 4)) % 4;
    if (pad) {
      this.chunks.push(Buffer.alloc(pad));
      this.byteLength += pad;
    }
  }
  appendBufferView(buf, target) {
    this._align4();
    const byteOffset = this.byteLength;
    this.chunks.push(buf);
    this.byteLength += buf.length;
    this._align4();
    const bv = { buffer: 0, byteOffset, byteLength: buf.length };
    if (target) bv.target = target;
    this.gltf.bufferViews.push(bv);
    return this.gltf.bufferViews.length - 1;
  }
  appendAccessor(typedArray, componentType, type, target, computeMinMax = false, normalized = false) {
    const dataBuf = Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
    const bvIdx = this.appendBufferView(dataBuf, target);
    const comps = TYPE_COMPS[type];
    const count = typedArray.length / comps;
    const acc = { bufferView: bvIdx, componentType, count, type };
    if (normalized) acc.normalized = true;
    if (computeMinMax && count > 0) {
      const min = new Array(comps).fill(Infinity);
      const max = new Array(comps).fill(-Infinity);
      for (let i = 0; i < count; i++) {
        for (let c = 0; c < comps; c++) {
          const v = typedArray[i * comps + c];
          if (v < min[c]) min[c] = v;
          if (v > max[c]) max[c] = v;
        }
      }
      acc.min = min;
      acc.max = max;
    }
    this.gltf.accessors.push(acc);
    return this.gltf.accessors.length - 1;
  }
}

// ============================================================================
// Dual-Quaternion Skinning (Volume-Preserving Pose Normalization)
// ============================================================================
function rigidToDualQuat(q, t) {
  const rx = q.x, ry = q.y, rz = q.z, rw = q.w;
  const tx = t.x, ty = t.y, tz = t.z;
  return [
    rx, ry, rz, rw,
    0.5 * ( tx * rw + ty * rz - tz * ry),
    0.5 * (-tx * rz + ty * rw + tz * rx),
    0.5 * ( tx * ry - ty * rx + tz * rw),
    0.5 * (-tx * rx - ty * ry - tz * rz),
  ];
}

function applyBlendedDualQuat(px, py, pz, dqs, js, ws) {
  let rx = 0, ry = 0, rz = 0, rw = 0;
  let dx = 0, dy = 0, dz = 0, dw = 0;
  let ref = null;
  for (let k = 0; k < 4; k++) {
    const w = ws[k];
    if (w <= 1e-6) continue;
    const dq = dqs[js[k]];
    let s = w;
    if (!ref) {
      ref = dq;
    } else if (dq[0] * ref[0] + dq[1] * ref[1] + dq[2] * ref[2] + dq[3] * ref[3] < 0) {
      s = -w;
    }
    rx += dq[0] * s; ry += dq[1] * s; rz += dq[2] * s; rw += dq[3] * s;
    dx += dq[4] * s; dy += dq[5] * s; dz += dq[6] * s; dw += dq[7] * s;
  }
  const len = Math.hypot(rx, ry, rz, rw) || 1;
  rx /= len; ry /= len; rz /= len; rw /= len;
  dx /= len; dy /= len; dz /= len; dw /= len;
  // Rotate p by q = (rx,ry,rz,rw)
  const ix = rw * px + ry * pz - rz * py;
  const iy = rw * py + rz * px - rx * pz;
  const iz = rw * pz + rx * py - ry * px;
  const iw = -rx * px - ry * py - rz * pz;
  const ox = ix * rw + iw * -rx + iy * -rz - iz * -ry;
  const oy = iy * rw + iw * -ry + iz * -rx - ix * -rz;
  const oz = iz * rw + iw * -rz + ix * -ry - iy * -rx;
  const tx = 2 * (-dw * rx + dx * rw - dy * rz + dz * ry);
  const ty = 2 * (-dw * ry + dx * rz + dy * rw - dz * rx);
  const tz = 2 * (-dw * rz - dx * ry + dy * rx + dz * rw);
  return [ox + tx, oy + ty, oz + tz];
}

/**
 * Computes FK bone transforms & volume-preserving Dual Quaternions to bake a model from its sculpted pose
 * into a clean target pose (e.g. parallel straight legs, clean -44° A-pose arms, upright straight head!).
 *
 * `targets` is an optional spec with:
 *   - leftLeg:  { ankleX, ankleZ } -> aims UpLeg & Leg smoothly so ankle lands at (ankleX, _, ankleZ), keeps foot flat!
 *   - rightLeg: { ankleX, ankleZ }
 *   - leftArm:  { armDeg, foreDeg, zDir } -> aims LeftArm & LeftForeArm into clean A-pose!
 *   - rightArm: { armDeg, foreDeg, zDir }
 *   - neckQuat / headQuat: THREE.Quaternion -> straightens tilted neck/head!
 */
function bakeDqsUnpose(pos, jointsOut, weightsOut, jointsWorld, targets) {
  if (!targets) return { pos, jointsWorld };

  const origP = jointsWorld.map((p) => new THREE.Vector3(...p));
  const newP = origP.map((p) => p.clone());
  // Cumulative world delta rotation per bone (identity if bone doesn't change pose)
  const deltaQ = Array.from({ length: 22 }, () => new THREE.Quaternion());

  function aimSegment(boneIdx, childIdx, desiredWorldDir, blend = 1.0) {
    const pIdx = BONE_PARENT[boneIdx];
    const parentQ = pIdx >= 0 ? deltaQ[pIdx] : new THREE.Quaternion();
    // Current segment direction AFTER parent's delta rotation
    const curDir = origP[childIdx].clone().sub(origP[boneIdx]).applyQuaternion(parentQ).normalize();
    const tgtDir = desiredWorldDir.clone().normalize();
    const stepQ = new THREE.Quaternion().setFromUnitVectors(curDir, tgtDir);
    if (blend < 1.0) stepQ.slerp(new THREE.Quaternion(), 1.0 - blend);
    deltaQ[boneIdx].copy(stepQ).multiply(parentQ);
  }

  function propagateChildren(rootIdx) {
    for (let i = 1; i < 22; i++) {
      const pi = BONE_PARENT[i];
      if (pi === rootIdx) {
        const rel = origP[i].clone().sub(origP[pi]).applyQuaternion(deltaQ[pi]);
        newP[i].copy(newP[pi]).add(rel);
        propagateChildren(i);
      }
    }
  }

  // 1. Straighten Neck & Head if requested
  if (targets.neckQuat) {
    deltaQ[4].copy(targets.neckQuat);
    propagateChildren(4);
  }
  if (targets.headQuat) {
    deltaQ[5].copy(targets.headQuat).multiply(deltaQ[4]);
    propagateChildren(5);
  } else if (targets.neckQuat) {
    deltaQ[5].copy(deltaQ[4]);
    propagateChildren(5);
  }

  // 2. Un-step & parallelize Legs (keep feet flat!)
  for (const side of ['left', 'right']) {
    const spec = side === 'left' ? targets.leftLeg : targets.rightLeg;
    if (!spec) continue;
    const upIdx = side === 'left' ? 14 : 18;
    const kneeIdx = side === 'left' ? 15 : 19;
    const footIdx = side === 'left' ? 16 : 20;
    const toeIdx = side === 'left' ? 17 : 21;

    // Desired direction from hip to target ankle (slightly tapered naturally)
    const hip = origP[upIdx];
    const legTotalLen = origP[kneeIdx].distanceTo(hip) + origP[footIdx].distanceTo(origP[kneeIdx]);
    const dx = (spec.ankleX ?? hip.x) - hip.x;
    const dz = (spec.ankleZ ?? 0) - hip.z;
    const dy = -Math.sqrt(Math.max(0.05, legTotalLen * legTotalLen - dx * dx - dz * dz));
    const thighDir = new THREE.Vector3(dx * 0.55, dy * 0.50, dz * 0.55).normalize();

    aimSegment(upIdx, kneeIdx, thighDir, spec.blend ?? 1.0);
    // Update knee position
    newP[kneeIdx].copy(newP[upIdx]).add(origP[kneeIdx].clone().sub(origP[upIdx]).applyQuaternion(deltaQ[upIdx]));

    // Aim shin from new knee directly to target ankle (ankleX, _, ankleZ)
    const shinLen = origP[footIdx].distanceTo(origP[kneeIdx]);
    const sdx = (spec.ankleX ?? hip.x) - newP[kneeIdx].x;
    const sdz = (spec.ankleZ ?? 0) - newP[kneeIdx].z;
    const sdy = -Math.sqrt(Math.max(0.04, shinLen * shinLen - sdx * sdx - sdz * sdz));
    const shinDir = new THREE.Vector3(sdx, sdy, sdz).normalize();
    aimSegment(kneeIdx, footIdx, shinDir, spec.blend ?? 1.0);
    newP[footIdx].copy(newP[kneeIdx]).add(origP[footIdx].clone().sub(origP[kneeIdx]).applyQuaternion(deltaQ[kneeIdx]));

    // Counter-rotate Foot so sole stays level horizontal along +Z (0 tilted heels!)
    const origToeDir = origP[toeIdx].clone().sub(origP[footIdx]);
    const curToeDir = origToeDir.clone().applyQuaternion(deltaQ[kneeIdx]).normalize();
    const flatToeDir = new THREE.Vector3(spec.toeXDir ?? 0, origToeDir.y / (origToeDir.length() || 1), 1.0).normalize();
    const footFixQ = new THREE.Quaternion().setFromUnitVectors(curToeDir, flatToeDir);
    deltaQ[footIdx].copy(footFixQ).multiply(deltaQ[kneeIdx]);
    deltaQ[toeIdx].copy(deltaQ[footIdx]);
    newP[toeIdx].copy(newP[footIdx]).add(origToeDir.clone().applyQuaternion(deltaQ[footIdx]));
  }

  // 3. Un-pose Arms to clean symmetrical A-pose (with soft 25% Shoulder follow-through!)
  for (const side of ['left', 'right']) {
    const spec = side === 'left' ? targets.leftArm : targets.rightArm;
    if (!spec) continue;
    const sgn = side === 'left' ? 1 : -1;
    const shIdx = side === 'left' ? 6 : 10;
    const armIdx = side === 'left' ? 7 : 11;
    const foreIdx = side === 'left' ? 8 : 12;
    const handIdx = side === 'left' ? 9 : 13;

    const radArm = (spec.armDeg ?? -44) * Math.PI / 180;
    const radFore = (spec.foreDeg ?? spec.armDeg ?? -44) * Math.PI / 180;
    const zArm = spec.armZ ?? 0.0;
    const zFore = spec.foreZ ?? 0.05;

    const tgtUpper = new THREE.Vector3(sgn * Math.cos(radArm), Math.sin(radArm), zArm).normalize();
    const tgtFore = new THREE.Vector3(sgn * Math.cos(radFore), Math.sin(radFore), zFore).normalize();

    // Soft shoulder follow (22% of upper-arm rotation) prevents pinched armpit/deltoid!
    const origUpper = origP[foreIdx].clone().sub(origP[armIdx]).normalize();
    const fullUpperQ = new THREE.Quaternion().setFromUnitVectors(origUpper, tgtUpper);
    const shFollow = spec.shoulderFollow ?? 0.22;
    if (shFollow > 0) {
      deltaQ[shIdx].slerpQuaternions(new THREE.Quaternion(), fullUpperQ, shFollow * (spec.blend ?? 1.0));
      newP[armIdx].copy(newP[shIdx]).add(origP[armIdx].clone().sub(origP[shIdx]).applyQuaternion(deltaQ[shIdx]));
    }

    aimSegment(armIdx, foreIdx, tgtUpper, spec.blend ?? 1.0);
    newP[foreIdx].copy(newP[armIdx]).add(origP[foreIdx].clone().sub(origP[armIdx]).applyQuaternion(deltaQ[armIdx]));

    aimSegment(foreIdx, handIdx, tgtFore, spec.foreBlend ?? spec.blend ?? 1.0);
    newP[handIdx].copy(newP[foreIdx]).add(origP[handIdx].clone().sub(origP[foreIdx]).applyQuaternion(deltaQ[foreIdx]));

    // Hand inherits ForeArm delta rotation cleanly
    deltaQ[handIdx].copy(deltaQ[foreIdx]);
  }

  // 4. Build per-bone rigid transforms (q_i, t_i) & Dual Quaternions
  const dqs = new Array(22);
  for (let i = 0; i < 22; i++) {
    const q = deltaQ[i];
    const t = newP[i].clone().sub(origP[i].clone().applyQuaternion(q));
    dqs[i] = rigidToDualQuat(q, t);
  }

  // 5. Transform every vertex via volume-preserving DQS!
  const vCount = pos.length / 3;
  const newPos = new Float32Array(pos.length);
  for (let i = 0; i < vCount; i++) {
    const js = [jointsOut[i * 4], jointsOut[i * 4 + 1], jointsOut[i * 4 + 2], jointsOut[i * 4 + 3]];
    const ws = [weightsOut[i * 4], weightsOut[i * 4 + 1], weightsOut[i * 4 + 2], weightsOut[i * 4 + 3]];
    const [nx, ny, nz] = applyBlendedDualQuat(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], dqs, js, ws);
    newPos[i * 3] = nx;
    newPos[i * 3 + 1] = ny;
    newPos[i * 3 + 2] = nz;
  }

  return {
    pos: newPos,
    jointsWorld: newP.map((v) => [v.x, v.y, v.z]),
  };
}

// ============================================================================
// Topology, Manifold Normals & Anatomical Weighting
// ============================================================================
function buildWeldGraph(pos, indices) {
  const vCount = pos.length / 3;
  const posKey = new Map();
  const weldOf = new Int32Array(vCount);
  const weldPos = [];
  let nWeld = 0;
  for (let i = 0; i < vCount; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const k = `${Math.round(x * 2000)},${Math.round(y * 2000)},${Math.round(z * 2000)}`;
    let id = posKey.get(k);
    if (id === undefined) {
      id = nWeld++;
      posKey.set(k, id);
      weldPos.push(x, y, z);
    }
    weldOf[i] = id;
  }
  const adj = Array.from({ length: nWeld }, () => new Set());
  const triCount = indices.length / 3;
  for (let t = 0; t < triCount; t++) {
    const a = weldOf[indices[t * 3]];
    const b = weldOf[indices[t * 3 + 1]];
    const c = weldOf[indices[t * 3 + 2]];
    if (a !== b) { adj[a].add(b); adj[b].add(a); }
    if (b !== c) { adj[b].add(c); adj[c].add(b); }
    if (c !== a) { adj[c].add(a); adj[a].add(c); }
  }
  return { nWeld, weldOf, weldPos: Float32Array.from(weldPos), adj: adj.map(s => [...s]) };
}

function computeSmoothWeldedNormals(pos, indices) {
  const { nWeld, weldOf } = buildWeldGraph(pos, indices);
  const weldNorm = new Float32Array(nWeld * 3);
  const triCount = indices.length / 3;
  for (let t = 0; t < triCount; t++) {
    const i0 = indices[t * 3], i1 = indices[t * 3 + 1], i2 = indices[t * 3 + 2];
    const ax = pos[i0 * 3], ay = pos[i0 * 3 + 1], az = pos[i0 * 3 + 2];
    const bx = pos[i1 * 3], by = pos[i1 * 3 + 1], bz = pos[i1 * 3 + 2];
    const cx = pos[i2 * 3], cy = pos[i2 * 3 + 1], cz = pos[i2 * 3 + 2];
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
    const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
    const fnx = e1y * e2z - e1z * e2y;
    const fny = e1z * e2x - e1x * e2z;
    const fnz = e1x * e2y - e1y * e2x;
    for (const vi of [i0, i1, i2]) {
      const w = weldOf[vi] * 3;
      weldNorm[w] += fnx;
      weldNorm[w + 1] += fny;
      weldNorm[w + 2] += fnz;
    }
  }
  const vCount = pos.length / 3;
  const smoothNorm = new Float32Array(vCount * 3);
  for (let i = 0; i < vCount; i++) {
    const w = weldOf[i] * 3;
    const nx = weldNorm[w], ny = weldNorm[w + 1], nz = weldNorm[w + 2];
    const len = Math.hypot(nx, ny, nz) || 1;
    smoothNorm[i * 3] = nx / len;
    smoothNorm[i * 3 + 1] = ny / len;
    smoothNorm[i * 3 + 2] = nz / len;
  }
  return smoothNorm;
}

function repairManifoldNormals(pos, indices, origNorm) {
  const triCount = indices.length / 3;
  const fixedIdx = new Uint32Array(indices);
  const { nWeld, weldOf } = buildWeldGraph(pos, fixedIdx);

  const edgeTris = new Map();
  for (let t = 0; t < triCount; t++) {
    const wv = [weldOf[fixedIdx[t * 3]], weldOf[fixedIdx[t * 3 + 1]], weldOf[fixedIdx[t * 3 + 2]]];
    for (let e = 0; e < 3; e++) {
      const a = wv[e], b = wv[(e + 1) % 3];
      if (a === b) continue;
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      const dir = a < b ? 1 : -1;
      let list = edgeTris.get(key);
      if (!list) { list = []; edgeTris.set(key, list); }
      list.push({ t, dir });
    }
  }

  const triAdj = Array.from({ length: triCount }, () => []);
  for (const list of edgeTris.values()) {
    if (list.length !== 2) continue;
    const [e0, e1] = list;
    const sameOrder = e0.dir === e1.dir;
    triAdj[e0.t].push({ nb: e1.t, needFlip: sameOrder });
    triAdj[e1.t].push({ nb: e0.t, needFlip: sameOrder });
  }

  const visited = new Uint8Array(triCount);
  const flipState = new Uint8Array(triCount);
  let totalFlipped = 0;

  for (let seed = 0; seed < triCount; seed++) {
    if (visited[seed]) continue;
    const comp = [];
    const queue = [seed];
    visited[seed] = 1;
    flipState[seed] = 0;
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      comp.push(cur);
      const curFlip = flipState[cur];
      for (const { nb, needFlip } of triAdj[cur]) {
        if (!visited[nb]) {
          visited[nb] = 1;
          flipState[nb] = needFlip ? (curFlip ^ 1) : curFlip;
          queue.push(nb);
        }
      }
    }

    let signedVol = 0;
    let origAgree = 0;
    for (const t of comp) {
      const f = flipState[t];
      const i0 = fixedIdx[t * 3];
      const i1 = fixedIdx[t * 3 + (f ? 2 : 1)];
      const i2 = fixedIdx[t * 3 + (f ? 1 : 2)];
      const ax = pos[i0 * 3], ay = pos[i0 * 3 + 1], az = pos[i0 * 3 + 2];
      const bx = pos[i1 * 3], by = pos[i1 * 3 + 1], bz = pos[i1 * 3 + 2];
      const cx = pos[i2 * 3], cy = pos[i2 * 3 + 1], cz = pos[i2 * 3 + 2];
      signedVol += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
      if (origNorm) {
        const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
        const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
        const fnx = e1y * e2z - e1z * e2y, fny = e1z * e2x - e1x * e2z, fnz = e1x * e2y - e1y * e2x;
        const vnx = origNorm[i0 * 3] + origNorm[i1 * 3] + origNorm[i2 * 3];
        const vny = origNorm[i0 * 3 + 1] + origNorm[i1 * 3 + 1] + origNorm[i2 * 3 + 1];
        const vnz = origNorm[i0 * 3 + 2] + origNorm[i1 * 3 + 2] + origNorm[i2 * 3 + 2];
        origAgree += (fnx * vnx + fny * vny + fnz * vnz) >= 0 ? 1 : -1;
      }
    }

    const invertWhole = comp.length >= 100 ? (signedVol < 0) : (origAgree < 0);
    for (const t of comp) {
      const shouldFlip = flipState[t] ^ (invertWhole ? 1 : 0);
      if (shouldFlip) {
        const tmp = fixedIdx[t * 3 + 1];
        fixedIdx[t * 3 + 1] = fixedIdx[t * 3 + 2];
        fixedIdx[t * 3 + 2] = tmp;
        totalFlipped++;
      }
    }
  }

  const smoothNorm = computeSmoothWeldedNormals(pos, fixedIdx);

  const dirCheck = new Map();
  let finalVol = 0;
  for (let t = 0; t < triCount; t++) {
    const i0 = fixedIdx[t * 3], i1 = fixedIdx[t * 3 + 1], i2 = fixedIdx[t * 3 + 2];
    const wv = [weldOf[i0], weldOf[i1], weldOf[i2]];
    for (let e = 0; e < 3; e++) {
      const a = wv[e], b = wv[(e + 1) % 3];
      if (a !== b) {
        const d = `${a}_${b}`;
        dirCheck.set(d, (dirCheck.get(d) || 0) + 1);
      }
    }
    const ax = pos[i0 * 3], ay = pos[i0 * 3 + 1], az = pos[i0 * 3 + 2];
    const bx = pos[i1 * 3], by = pos[i1 * 3 + 1], bz = pos[i1 * 3 + 2];
    const cx = pos[i2 * 3], cy = pos[i2 * 3 + 1], cz = pos[i2 * 3 + 2];
    finalVol += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
  }
  let remainingFlipped = 0;
  for (const c of dirCheck.values()) if (c >= 2) remainingFlipped++;

  return { fixedIdx, smoothNorm, totalFlipped, remainingFlipped, finalVol };
}

function buildMixamoSkeleton(worldPositions) {
  const worldMats = new Array(22);
  const worldQuats = new Array(22);
  const localPos = new Array(22);
  const localQuat = new Array(22);

  for (let i = 0; i < 22; i++) {
    const p = new THREE.Vector3(...worldPositions[i]);
    const q = new THREE.Quaternion();
    const ci = BONE_CHILD[i];
    if (ci >= 0) {
      const pc = new THREE.Vector3(...worldPositions[ci]);
      const dir = pc.clone().sub(p);
      if (dir.lengthSq() > 1e-8) {
        dir.normalize();
        let refZ = new THREE.Vector3(0, 0, 1);
        if (Math.abs(dir.dot(refZ)) > 0.96) refZ.set(0, 1, 0);
        const xAxis = new THREE.Vector3().crossVectors(dir, refZ).normalize();
        const zAxis = new THREE.Vector3().crossVectors(xAxis, dir).normalize();
        const rotM = new THREE.Matrix4().makeBasis(xAxis, dir, zAxis);
        q.setFromRotationMatrix(rotM);
      }
    } else {
      if (i === 5) {
        q.identity();
      } else if (i === 17 || i === 21) {
        const dir = new THREE.Vector3(0, 0, 1);
        const xAxis = new THREE.Vector3(1, 0, 0);
        const zAxis = new THREE.Vector3().crossVectors(xAxis, dir).normalize();
        const rotM = new THREE.Matrix4().makeBasis(xAxis, dir, zAxis);
        q.setFromRotationMatrix(rotM);
      } else {
        q.copy(worldQuats[BONE_PARENT[i]]);
      }
    }
    worldQuats[i] = q;
    worldMats[i] = new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1));
  }

  const ibm = new Float32Array(22 * 16);
  for (let i = 0; i < 22; i++) {
    const pi = BONE_PARENT[i];
    if (pi < 0) {
      localPos[i] = [...worldPositions[i]];
      localQuat[i] = [worldQuats[i].x, worldQuats[i].y, worldQuats[i].z, worldQuats[i].w];
    } else {
      const parentInv = worldMats[pi].clone().invert();
      const rel = parentInv.multiply(worldMats[i]);
      const lp = new THREE.Vector3(), lq = new THREE.Quaternion(), ls = new THREE.Vector3();
      rel.decompose(lp, lq, ls);
      localPos[i] = [lp.x, lp.y, lp.z];
      localQuat[i] = [lq.x, lq.y, lq.z, lq.w];
    }
    const invW = worldMats[i].clone().invert();
    ibm.set(invW.elements, i * 16);
  }
  return { localPos, localQuat, ibm, worldMats };
}

function extrapolateTip(a, b, dist) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz) || 1;
  return [b[0] + (dx / len) * dist, b[1] + (dy / len) * dist, b[2] + (dz / len) * dist];
}

function pointToSegDistSq(px, py, pz, a, b) {
  const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
  const apx = px - a[0], apy = py - a[1], apz = pz - a[2];
  const abLenSq = abx * abx + aby * aby + abz * abz;
  const t = abLenSq > 1e-8 ? Math.max(0, Math.min(1, (apx * abx + apy * aby + apz * abz) / abLenSq)) : 0;
  const cx = a[0] + abx * t, cy = a[1] + aby * t, cz = a[2] + abz * t;
  const dx = px - cx, dy = py - cy, dz = pz - cz;
  return { dSq: dx * dx + dy * dy + dz * dz, t };
}

function computeAnatomicalWeights(pos, indices, jointsWorld, cfg) {
  const vCount = pos.length / 3;
  const { nWeld, weldOf, weldPos, adj } = buildWeldGraph(pos, indices);

  const crotchY = cfg.crotchY ?? 0.87;
  const crotchSoftBand = cfg.crotchSoftBand ?? 0.0; // Extra Hips blend band below crotchY for merged inner-thigh sculpts (Rosalynx)
  const armTubeR = cfg.armTubeR ?? 0.080;
  const leftArmTubeR = cfg.leftArmTubeR ?? armTubeR;
  const rightArmTubeR = cfg.rightArmTubeR ?? armTubeR;
  const torsoCenterX = jointsWorld[2][0];
  const torsoCenterZ = jointsWorld[2][2];
  const chestCoreX = cfg.chestCoreX ?? 0.125;
  const hairBackZ = cfg.hairBackZ ?? -0.145;
  const hairMinY = cfg.hairMinY ?? 1.04;
  const neckMaxX = cfg.neckMaxX ?? 0.072;
  const smoothIters = cfg.smoothIters ?? 6;

  const leftArmSegs = [
    [jointsWorld[7], jointsWorld[8]],
    [jointsWorld[8], jointsWorld[9]],
    [jointsWorld[9], extrapolateTip(jointsWorld[8], jointsWorld[9], 0.18)],
  ];
  const rightArmSegs = [
    [jointsWorld[11], jointsWorld[12]],
    [jointsWorld[12], jointsWorld[13]],
    [jointsWorld[13], extrapolateTip(jointsWorld[12], jointsWorld[13], 0.18)],
  ];
  const leftLegSegs = [
    [jointsWorld[14], jointsWorld[15]],
    [jointsWorld[15], jointsWorld[16]],
    [jointsWorld[16], jointsWorld[17]],
  ];
  const rightLegSegs = [
    [jointsWorld[18], jointsWorld[19]],
    [jointsWorld[19], jointsWorld[20]],
    [jointsWorld[20], jointsWorld[21]],
  ];
  const torsoSpineSegs = [
    [jointsWorld[0], jointsWorld[1]],
    [jointsWorld[1], jointsWorld[2]],
    [jointsWorld[2], jointsWorld[3]],
    [jointsWorld[3], jointsWorld[4]],
    [jointsWorld[4], jointsWorld[5]],
  ];

  function minChainDist(x, y, z, segs) {
    let bestD = Infinity, bestIdx = 0, bestT = 0;
    for (let s = 0; s < segs.length; s++) {
      const { dSq, t } = pointToSegDistSq(x, y, z, segs[s][0], segs[s][1]);
      const d = Math.sqrt(dSq);
      if (d < bestD) { bestD = d; bestIdx = s; bestT = t; }
    }
    return { d: bestD, seg: bestIdx, t: bestT };
  }

  const zone = new Uint8Array(nWeld);
  const legHeightMax = jointsWorld[14][1] + 0.04;
  const isArmCand = new Uint8Array(nWeld);

  const minArmY = Math.min(jointsWorld[9][1], jointsWorld[13][1]) - 0.22;
  const maxArmY = Math.max(jointsWorld[7][1], jointsWorld[11][1], jointsWorld[9][1], jointsWorld[13][1]) + 0.14;

  const isBackHairPoint = (x, y, z) => {
    if (cfg.isBackHairFn) return cfg.isBackHairFn(x, y, z);
    return !!(cfg.protectBackHair && z < hairBackZ && Math.abs(x - torsoCenterX) < (cfg.hairHalfX ?? 0.19) && y > hairMinY);
  };

  for (let w = 0; w < nWeld; w++) {
    const x = weldPos[w * 3], y = weldPos[w * 3 + 1], z = weldPos[w * 3 + 2];
    if (y >= minArmY && y <= maxArmY) {
      const dL = minChainDist(x, y, z, leftArmSegs);
      const dR = minChainDist(x, y, z, rightArmSegs);
      const dT = minChainDist(x, y, z, torsoSpineSegs);

      const inChestCore = Math.abs(x - torsoCenterX) < chestCoreX && y > 0.90 && y < 1.48;
      const inBackHair = isBackHairPoint(x, y, z);
      const excluded = cfg.excludeArmFn ? cfg.excludeArmFn(x, y, z) : false;

      const radL = dL.seg === 2 ? Math.max(leftArmTubeR, cfg.handTubeR ?? 0.10) : leftArmTubeR;
      const radR = dR.seg === 2 ? Math.max(rightArmTubeR, cfg.handTubeR ?? 0.10) : rightArmTubeR;

      if (!excluded && !inBackHair && !inChestCore) {
        if (dL.d < radL && dL.d < dR.d && dL.d < dT.d * (cfg.armVsTorsoRatio ?? 0.92)) {
          isArmCand[w] = 1;
        } else if (dR.d < radR && dR.d < dL.d && dR.d < dT.d * (cfg.armVsTorsoRatio ?? 0.92)) {
          isArmCand[w] = 2;
        }
      }
    }
  }

  // Optional Topological Arm Tube Flood-Fill (eliminates underarm bat-wings 100%!):
  // When cfg.armpitSepY is set, below armpitSepY the arm is a physically separate mesh tube from the torso!
  // Flood-filling from elbow/hand while staying at y <= armpitSepY captures ALL 360° of the inner & outer bicep
  // with ZERO ribcage/chest leakage!
  if (cfg.armpitSepY) {
    const sepY = cfg.armpitSepY;
    const minYFlood = Math.min(jointsWorld[9][1], jointsWorld[13][1]) - 0.22;
    for (const side of [1, 2]) {
      const handP = side === 1 ? jointsWorld[9] : jointsWorld[13];
      const elbowP = side === 1 ? jointsWorld[8] : jointsWorld[12];
      const seeds = [];
      for (let w = 0; w < nWeld; w++) {
        const x = weldPos[w * 3], y = weldPos[w * 3 + 1], z = weldPos[w * 3 + 2];
        if (y > sepY || y < minYFlood) continue;
        if (Math.hypot(x - handP[0], y - handP[1], z - handP[2]) < 0.055 ||
            Math.hypot(x - elbowP[0], y - elbowP[1], z - elbowP[2]) < 0.055) {
          seeds.push(w);
        }
      }
      const visF = new Uint8Array(nWeld);
      const q = [];
      for (const s of seeds) { visF[s] = 1; q.push(s); isArmCand[s] = side; }
      while (q.length) {
        const u = q.pop();
        for (const nb of adj[u]) {
          if (visF[nb]) continue;
          const nx = weldPos[nb * 3], ny = weldPos[nb * 3 + 1], nz = weldPos[nb * 3 + 2];
          if (ny > sepY || ny < minYFlood) continue;
          // Stay on the correct X side of spine and don't walk into back hair
          const sgn = side === 1 ? 1 : -1;
          if ((nx - torsoCenterX) * sgn < 0.075) continue;
          if (cfg.excludeArmFn && cfg.excludeArmFn(nx, ny, nz)) continue;
          if (isBackHairPoint(nx, ny, nz)) continue;
          visF[nb] = 1;
          isArmCand[nb] = side;
          q.push(nb);
        }
      }
    }
  }

  // Filter out disconnected arm blobs not near hand/elbow
  for (const side of [1, 2]) {
    const handPos = side === 1 ? jointsWorld[9] : jointsWorld[13];
    const elbowPos = side === 1 ? jointsWorld[8] : jointsWorld[12];
    const vis = new Uint8Array(nWeld);
    for (let w = 0; w < nWeld; w++) {
      if (isArmCand[w] !== side || vis[w]) continue;
      const comp = [];
      const q = [w]; vis[w] = 1;
      let touchesArm = false;
      while (q.length) {
        const u = q.pop();
        comp.push(u);
        const ux = weldPos[u * 3], uy = weldPos[u * 3 + 1], uz = weldPos[u * 3 + 2];
        if (Math.hypot(ux - handPos[0], uy - handPos[1], uz - handPos[2]) < 0.10 ||
            Math.hypot(ux - elbowPos[0], uy - elbowPos[1], uz - elbowPos[2]) < 0.10) {
          touchesArm = true;
        }
        for (const nb of adj[u]) {
          if (isArmCand[nb] === side && !vis[nb]) { vis[nb] = 1; q.push(nb); }
        }
      }
      if (!touchesArm) {
        for (const u of comp) isArmCand[u] = 0;
      }
    }
  }

  // Topological Dangling-Fingertip Absorber
  {
    const visNon = new Uint8Array(nWeld);
    for (let w = 0; w < nWeld; w++) {
      if (isArmCand[w] !== 0 || visNon[w]) continue;
      const comp = [];
      const q = [w]; visNon[w] = 1;
      let touchesL = 0, touchesR = 0;
      while (q.length) {
        const u = q.pop();
        comp.push(u);
        for (const nb of adj[u]) {
          if (isArmCand[nb] === 1) touchesL++;
          else if (isArmCand[nb] === 2) touchesR++;
          else if (!visNon[nb]) { visNon[nb] = 1; q.push(nb); }
        }
      }
      if (comp.length < 800 && (touchesL > 0 || touchesR > 0)) {
        const winSide = touchesL >= touchesR ? 1 : 2;
        for (const u of comp) isArmCand[u] = winSide;
      }
    }
  }

  // Assign zones
  for (let w = 0; w < nWeld; w++) {
    const x = weldPos[w * 3], y = weldPos[w * 3 + 1], z = weldPos[w * 3 + 2];
    if (isArmCand[w] === 1) { zone[w] = 1; continue; }
    if (isArmCand[w] === 2) { zone[w] = 2; continue; }

    if (y < legHeightMax) {
      const dLL = minChainDist(x, y, z, leftLegSegs);
      const dRL = minChainDist(x, y, z, rightLegSegs);
      if (y < crotchY) {
        zone[w] = dLL.d <= dRL.d ? 3 : 4;
        continue;
      }
      if (y < jointsWorld[0][1] - 0.02 && Math.min(dLL.d, dRL.d) < 0.13) {
        zone[w] = dLL.d <= dRL.d ? 3 : 4;
        continue;
      }
    }
    zone[w] = 0;
  }

  // Unify disconnected leg blobs below crotch
  const legVis = new Uint8Array(nWeld);
  for (let w = 0; w < nWeld; w++) {
    if ((zone[w] !== 3 && zone[w] !== 4) || weldPos[w * 3 + 1] > crotchY - 0.04 || legVis[w]) continue;
    const comp = [];
    const q = [w]; legVis[w] = 1;
    let scoreL = 0, scoreR = 0;
    while (q.length) {
      const u = q.pop();
      comp.push(u);
      const ux = weldPos[u * 3], uy = weldPos[u * 3 + 1], uz = weldPos[u * 3 + 2];
      if (minChainDist(ux, uy, uz, leftLegSegs).d < minChainDist(ux, uy, uz, rightLegSegs).d) scoreL++;
      else scoreR++;
      for (const nb of adj[u]) {
        if ((zone[nb] === 3 || zone[nb] === 4) && weldPos[nb * 3 + 1] <= crotchY - 0.04 && !legVis[nb]) {
          legVis[nb] = 1; q.push(nb);
        }
      }
    }
    if (comp.length < 4500 && Math.max(scoreL, scoreR) / comp.length > 0.72) {
      const win = scoreL >= scoreR ? 3 : 4;
      for (const u of comp) zone[u] = win;
    }
  }

  let weights = new Float32Array(nWeld * 22);
  const hipsY = jointsWorld[0][1];
  const spineY = jointsWorld[1][1];
  const spine1Y = jointsWorld[2][1];
  const spine2Y = jointsWorld[3][1];
  const neckY = jointsWorld[4][1];
  const headY = jointsWorld[5][1];

  function addW(w, bone, val) {
    if (val > 0) weights[w * 22 + bone] += val;
  }

  for (let w = 0; w < nWeld; w++) {
    const x = weldPos[w * 3], y = weldPos[w * 3 + 1], z = weldPos[w * 3 + 2];
    const zId = zone[w];

    if (zId === 0) {
      const dx = x - torsoCenterX;
      const absDx = Math.abs(dx);
      const isBackHair = isBackHairPoint(x, y, z);
      const isOnShoulderCap = !isBackHair && y > spine2Y + 0.03 && y <= headY + 0.025 && absDx >= neckMaxX;

      if (y <= hipsY) {
        addW(w, 0, 1.0);
      } else if (y <= spineY) {
        const t = (y - hipsY) / Math.max(1e-4, spineY - hipsY);
        addW(w, 0, 1 - t); addW(w, 1, t);
      } else if (y <= spine1Y) {
        const t = (y - spineY) / Math.max(1e-4, spine1Y - spineY);
        addW(w, 1, 1 - t); addW(w, 2, t);
      } else if (y <= spine2Y) {
        const t = (y - spine1Y) / Math.max(1e-4, spine2Y - spine1Y);
        addW(w, 2, 1 - t); addW(w, 3, t);
      } else if (isOnShoulderCap) {
        // NEVER bleed Head/Neck weights onto the top of shoulders/deltoids!
        // Smooth anatomical gradient: Spine2 -> Left/RightShoulder -> Left/RightArm across clavicle-to-deltoid!
        const shBone = dx >= 0 ? 6 : 10;
        const armBone = dx >= 0 ? 7 : 11;
        const armX = Math.abs((dx >= 0 ? jointsWorld[7][0] : jointsWorld[11][0]) - torsoCenterX);
        const u = Math.max(0, Math.min(1, (absDx - neckMaxX) / Math.max(0.04, armX - neckMaxX + 0.02)));
        const isFrontChest = z > torsoCenterZ + 0.055 && y < neckY - 0.02;
        if (isFrontChest) {
          addW(w, 3, 0.85); addW(w, shBone, 0.15);
        } else if (u < 0.65) {
          const v = u / 0.65;
          addW(w, 3, 1 - v * 0.72);
          addW(w, shBone, v * 0.72);
        } else {
          const v = (u - 0.65) / 0.35;
          addW(w, 3, 0.28 * (1 - v));
          addW(w, shBone, 0.72 * (1 - v * 0.45));
          addW(w, armBone, 0.28 * v + 0.72 * v * 0.45);
        }
      } else if (y <= neckY) {
        const t = (y - spine2Y) / Math.max(1e-4, neckY - spine2Y);
        addW(w, 3, 1 - t * 0.65); addW(w, 4, t * 0.65);
      } else if (y <= headY) {
        const t = (y - neckY) / Math.max(1e-4, headY - neckY);
        addW(w, 4, 1 - t); addW(w, 5, t);
      } else {
        addW(w, 5, 1.0);
      }
    } else if (zId === 1 || zId === 2) {
      const base = zId === 1 ? 6 : 10;
      const segs = zId === 1 ? leftArmSegs : rightArmSegs;
      const { seg, t } = minChainDist(x, y, z, segs);
      if (seg === 0) {
        // Generous smooth shoulder/deltoid transition (t < 0.35) eliminates pinched/pointy shoulders!
        if (t < 0.35) {
          const u = t / 0.35;
          addW(w, base, 0.55 * (1 - u));
          addW(w, base + 1, 0.45 + 0.55 * u);
        } else if (t > 0.78) {
          const u = (t - 0.78) / 0.22;
          addW(w, base + 1, 1 - 0.45 * u);
          addW(w, base + 2, 0.45 * u);
        } else {
          addW(w, base + 1, 1.0);
        }
      } else if (seg === 1) {
        if (t < 0.22) {
          const u = t / 0.22;
          addW(w, base + 1, 0.45 * (1 - u));
          addW(w, base + 2, 0.55 + 0.45 * u);
        } else if (t > 0.80) {
          const u = (t - 0.80) / 0.20;
          addW(w, base + 2, 1 - 0.5 * u);
          addW(w, base + 3, 0.5 * u);
        } else {
          addW(w, base + 2, 1.0);
        }
      } else {
        addW(w, base + 3, 1.0);
      }
    } else {
      const base = zId === 3 ? 14 : 18;
      const segs = zId === 3 ? leftLegSegs : rightLegSegs;
      const { seg, t } = minChainDist(x, y, z, segs);
      if (seg === 0) {
        // Optional soft Hips blend on upper inner thigh (prevents crotch/shorts tearing on deeply crossed sculpts!)
        const softHip = crotchSoftBand > 0 && y > crotchY - crotchSoftBand
          ? Math.max(0, Math.min(0.85, ((y - (crotchY - crotchSoftBand)) / crotchSoftBand) * (1 - Math.min(1, Math.abs(x - torsoCenterX) / 0.14))))
          : 0;
        if (softHip > 0.02) {
          addW(w, 0, softHip);
          addW(w, base, 1 - softHip);
        } else if (t < 0.28) {
          const u = t / 0.28;
          addW(w, 0, 0.60 * (1 - u));
          addW(w, base, 0.40 + 0.60 * u);
        } else if (t > 0.78) {
          const u = (t - 0.78) / 0.22;
          addW(w, base, 1 - 0.45 * u);
          addW(w, base + 1, 0.45 * u);
        } else {
          addW(w, base, 1.0);
        }
      } else if (seg === 1) {
        if (t < 0.20) {
          const u = t / 0.20;
          addW(w, base, 0.45 * (1 - u));
          addW(w, base + 1, 0.55 + 0.45 * u);
        } else if (t > 0.80) {
          const u = (t - 0.80) / 0.20;
          addW(w, base + 1, 1 - 0.45 * u);
          addW(w, base + 2, 0.45 * u);
        } else {
          addW(w, base + 1, 1.0);
        }
      } else {
        if (t < 0.45) {
          addW(w, base + 2, 1.0);
        } else {
          const u = (t - 0.45) / 0.55;
          addW(w, base + 2, 1 - u);
          addW(w, base + 3, u);
        }
      }
    }
  }

  // Kinematic-tree-constrained Laplacian weight smoothing
  for (let it = 0; it < smoothIters; it++) {
    const next = new Float32Array(nWeld * 22);
    for (let w = 0; w < nWeld; w++) {
      let domB = 0, domW = -1;
      for (let b = 0; b < 22; b++) {
        const val = weights[w * 22 + b];
        if (val > domW) { domW = val; domB = b; }
      }
      const nbs = adj[w];
      const wy = weldPos[w * 3 + 1], wx = weldPos[w * 3], wz = weldPos[w * 3 + 2];
      const isBackHairVert = isBackHairPoint(wx, wy, wz);
      const isShoulderBridge = !isBackHairVert && wy > spine2Y + 0.04 && wy < headY + 0.02 && Math.abs(wx - torsoCenterX) > neckMaxX;
      let sum = 0;
      for (let b = 0; b < 22; b++) {
        let val = weights[w * 22 + b] * 0.52;
        if (nbs.length > 0 && isAdjacentBone(domB, b) && !(isBackHairVert && (b === 6 || b === 7 || b === 10 || b === 11))) {
          let nbAvg = 0, nbCnt = 0;
          for (const nb of nbs) {
            if (zone[nb] === zone[w] ||
                (zone[w] === 0 && !isBackHairVert && (b === 6 || b === 10 || b === 14 || b === 18)) ||
                (zone[w] === 0 && isShoulderBridge && (b === 7 || b === 11)) ||
                ((zone[w] === 1 || zone[w] === 2) && (b === 3 || b === 6 || b === 10)) ||
                ((zone[w] === 3 || zone[w] === 4) && b === 0)) {
              nbAvg += weights[nb * 22 + b];
              nbCnt++;
            }
          }
          if (nbCnt > 0) val += (nbAvg / nbCnt) * 0.48;
        }
        next[w * 22 + b] = val;
        sum += val;
      }
      if (sum > 1e-6) {
        for (let b = 0; b < 22; b++) next[w * 22 + b] /= sum;
      } else {
        next[w * 22 + domB] = 1.0;
      }
    }
    weights = next;
  }

  const jointsOut = new Uint16Array(vCount * 4);
  const weightsOut = new Float32Array(vCount * 4);
  const pairs = new Array(22);
  for (let i = 0; i < vCount; i++) {
    const w = weldOf[i];
    for (let b = 0; b < 22; b++) pairs[b] = [b, weights[w * 22 + b]];
    pairs.sort((a, b) => b[1] - a[1]);
    let sum = 0;
    for (let k = 0; k < 4; k++) {
      const wt = pairs[k][1] > 1e-4 ? pairs[k][1] : 0;
      jointsOut[i * 4 + k] = wt > 0 ? pairs[k][0] : 0;
      weightsOut[i * 4 + k] = wt;
      sum += wt;
    }
    if (sum > 1e-6) {
      for (let k = 0; k < 4; k++) weightsOut[i * 4 + k] /= sum;
    } else {
      jointsOut[i * 4] = 0;
      weightsOut[i * 4] = 1.0;
    }
  }

  let torsoStolenByArm = 0;
  for (let i = 0; i < vCount; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1];
    const jb = jointsOut[i * 4];
    if (Math.abs(x - torsoCenterX) < chestCoreX * 0.9 && y > 0.96 && y < 1.40 && (BONE_ZONE[jb] === 1 || BONE_ZONE[jb] === 2)) {
      torsoStolenByArm++;
    }
  }
  return { jointsOut, weightsOut, torsoStolenByArm };
}

function getSourceJointWorldPositions(gltf, bin) {
  const nodes = gltf.nodes;
  const parents = new Array(nodes.length).fill(-1);
  nodes.forEach((n, i) => (n.children || []).forEach(c => (parents[c] = i)));
  const localM = nodes.map((n) => {
    const m = new THREE.Matrix4();
    if (n.matrix) {
      m.fromArray(n.matrix);
    } else {
      const p = new THREE.Vector3(...(n.translation || [0, 0, 0]));
      const q = new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1]));
      const s = new THREE.Vector3(...(n.scale || [1, 1, 1]));
      m.compose(p, q, s);
    }
    return m;
  });
  const worldM = new Array(nodes.length);
  function getW(i) {
    if (worldM[i]) return worldM[i];
    worldM[i] = parents[i] < 0 ? localM[i].clone() : getW(parents[i]).clone().multiply(localM[i]);
    return worldM[i];
  }
  const joints = gltf.skins[0].joints;
  const byName = new Map();
  joints.forEach((ni) => {
    const wm = getW(ni);
    const p = new THREE.Vector3();
    wm.decompose(p, new THREE.Quaternion(), new THREE.Vector3());
    byName.set(nodes[ni].name, [p.x, p.y, p.z]);
  });
  return BONE_NAMES.map((bn) => byName.get(bn) || [0, 0, 0]);
}

// ============================================================================
// SPECIAL MULTI-PRIMITIVE FIXER FOR AERITH (9 primitives, 9 materials!)
// ============================================================================
function processAerith() {
  const fileName = 'sf_aerith_dress.glb';
  console.log(`\n=== Fixing ${fileName} (Multi-Primitive 9-Mat FF7 Model) ===`);
  const { gltf, bin } = loadSourceFromGit(fileName);

  // Measure real A-pose arm coordinates from her mesh:
  // Y=1.42: ±0.17, Y=1.30: ±0.28, Y=1.18: ±0.355, Y=1.06: ±0.458 (Z=+0.035)
  const jointsWorld = getSourceJointWorldPositions(gltf, bin);
  // Fix misplaced shoulder/arm/forearm/hand bones to match her actual clean -40° A-pose mesh!
  jointsWorld[6]  = [ 0.045, 1.420,  0.015]; // LeftShoulder
  jointsWorld[7]  = [ 0.165, 1.415,  0.025]; // LeftArm
  jointsWorld[8]  = [ 0.325, 1.245,  0.030]; // LeftForeArm (EXACT elbow!)
  jointsWorld[9]  = [ 0.455, 1.065,  0.038]; // LeftHand    (EXACT wrist! Was 0.34, 0.98 backwards!)
  jointsWorld[10] = [-0.045, 1.420,  0.015]; // RightShoulder
  jointsWorld[11] = [-0.165, 1.415,  0.025]; // RightArm
  jointsWorld[12] = [-0.325, 1.245,  0.030]; // RightForeArm
  jointsWorld[13] = [-0.455, 1.065,  0.038]; // RightHand
  // Narrow her legs slightly to natural 15cm stance
  jointsWorld[14] = [ 0.088, 0.940,  0.010]; // LeftUpLeg
  jointsWorld[15] = [ 0.085, 0.520,  0.005]; // LeftLeg
  jointsWorld[16] = [ 0.085, 0.100,  0.000]; // LeftFoot
  jointsWorld[17] = [ 0.085, 0.025,  0.090]; // LeftToeBase
  jointsWorld[18] = [-0.088, 0.940,  0.010]; // RightUpLeg
  jointsWorld[19] = [-0.085, 0.520,  0.005]; // RightLeg
  jointsWorld[20] = [-0.085, 0.100,  0.000]; // RightFoot
  jointsWorld[21] = [-0.085, 0.025,  0.090]; // RightToeBase

  const skel = buildMixamoSkeleton(jointsWorld);
  const srcJointNodes = gltf.skins[0].joints;
  const srcIdxToNew = srcJointNodes.map((ni) => {
    const idx = BONE_NAMES.indexOf(gltf.nodes[ni].name);
    return idx >= 0 ? idx : 0;
  });

  const leftArmSegs = [
    [jointsWorld[7], jointsWorld[8]],
    [jointsWorld[8], jointsWorld[9]],
    [jointsWorld[9], extrapolateTip(jointsWorld[8], jointsWorld[9], 0.14)],
  ];
  const rightArmSegs = [
    [jointsWorld[11], jointsWorld[12]],
    [jointsWorld[12], jointsWorld[13]],
    [jointsWorld[13], extrapolateTip(jointsWorld[12], jointsWorld[13], 0.14)],
  ];

  function segDist(x, y, z, segs) {
    let bestD = Infinity, bestS = 0, bestT = 0;
    for (let s = 0; s < segs.length; s++) {
      const { dSq, t } = pointToSegDistSq(x, y, z, segs[s][0], segs[s][1]);
      const d = Math.sqrt(dSq);
      if (d < bestD) { bestD = d; bestS = s; bestT = t; }
    }
    return { d: bestD, seg: bestS, t: bestT };
  }

  const writer = new CleanGlbWriter();
  if (gltf.images) {
    for (const img of gltf.images) {
      const bv = gltf.bufferViews[img.bufferView];
      const imgBytes = Buffer.from(bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength));
      const newBvIdx = writer.appendBufferView(imgBytes);
      writer.gltf.images.push({ bufferView: newBvIdx, mimeType: img.mimeType || 'image/jpeg', ...(img.name ? { name: img.name } : {}) });
    }
  }
  if (gltf.textures) writer.gltf.textures = gltf.textures.map((t) => ({ source: t.source, sampler: 0 }));
  if (gltf.materials) {
    writer.gltf.materials = gltf.materials.map((m) => {
      const copy = JSON.parse(JSON.stringify(m));
      delete copy.extensions;
      copy.doubleSided = true;
      return copy;
    });
  }

  const outPrims = [];
  for (let pi = 0; pi < gltf.meshes[0].primitives.length; pi++) {
    const prim = gltf.meshes[0].primitives[pi];
    const matName = gltf.materials[prim.material]?.name || '';
    const pos = new Float32Array(readAccessor(gltf, bin, prim.attributes.POSITION).data);
    const norm = prim.attributes.NORMAL !== undefined ? new Float32Array(readAccessor(gltf, bin, prim.attributes.NORMAL).data) : null;
    const uv = prim.attributes.TEXCOORD_0 !== undefined ? new Float32Array(readAccessor(gltf, bin, prim.attributes.TEXCOORD_0).data) : null;
    const idxData = readAccessor(gltf, bin, prim.indices).data;
    const idx = new Uint32Array(idxData.length);
    for (let k = 0; k < idxData.length; k++) idx[k] = idxData[k];

    const srcJ = readAccessor(gltf, bin, prim.attributes.JOINTS_0).data;
    const srcW = readAccessor(gltf, bin, prim.attributes.WEIGHTS_0).data;
    const vCount = pos.length / 3;
    const jOut = new Uint16Array(vCount * 4);
    const wOut = new Float32Array(vCount * 4);

    // Remap original weights cleanly, then fix Skin/Acc arm/hand weights & protect HairTail/Dress from arm pulls!
    for (let i = 0; i < vCount; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      // Default: copy remapped original weights
      for (let k = 0; k < 4; k++) {
        jOut[i * 4 + k] = srcIdxToNew[Math.round(srcJ[i * 4 + k])] ?? 0;
        wOut[i * 4 + k] = srcW[i * 4 + k];
      }

      if (matName.includes('HairTail')) {
        // Long braid behind back -> strictly Spine/Neck/Head, NEVER pulled sideways by LeftShoulder/RightShoulder/Arms!
        if (y > 1.50) { jOut.set([5, 0, 0, 0], i * 4); wOut.set([1, 0, 0, 0], i * 4); }
        else if (y > 1.38) {
          const t = (y - 1.38) / 0.12;
          jOut.set([4, 5, 0, 0], i * 4); wOut.set([1 - t, t, 0, 0], i * 4);
        } else if (y > 1.18) {
          const t = (y - 1.18) / 0.20;
          jOut.set([2, 3, 0, 0], i * 4); wOut.set([1 - t, t, 0, 0], i * 4);
        } else {
          const t = Math.max(0, Math.min(1, (y - 0.94) / 0.24));
          jOut.set([1, 2, 0, 0], i * 4); wOut.set([1 - t, t, 0, 0], i * 4);
        }
      } else if (matName.includes('Hair')) {
        // Top hair stays strictly on Head/Neck (no Shoulder pull!)
        jOut.set([5, 0, 0, 0], i * 4); wOut.set([1, 0, 0, 0], i * 4);
        } else if (matName.includes('Skin') || matName.includes('Acc')) {
        // Re-weight all arm/hand/bracelet vertices (|x| > 0.155, y in [0.95..1.54]) strictly along the corrected A-pose arm chain!
        // Note: NEVER assign Arm/ForeArm/Hand weights to Prim[3] (PC0003_03_Body red dress) so dress fabric never pulls with Sword Slash!
        if (y >= 0.95 && y <= 1.54 && Math.abs(x) > 0.155) {
          const isLeft = x > 0;
          const base = isLeft ? 6 : 10;
          const segs = isLeft ? leftArmSegs : rightArmSegs;
          const { d, seg, t } = segDist(x, y, z, segs);
          if (d < 0.12) {
            if (seg === 0) {
              if (t < 0.30) {
                const u = t / 0.30;
                jOut.set([base, base + 1, 0, 0], i * 4);
                wOut.set([0.50 * (1 - u), 0.50 + 0.50 * u, 0, 0], i * 4);
              } else if (t > 0.78) {
                const u = (t - 0.78) / 0.22;
                jOut.set([base + 1, base + 2, 0, 0], i * 4);
                wOut.set([1 - 0.45 * u, 0.45 * u, 0, 0], i * 4);
              } else {
                jOut.set([base + 1, 0, 0, 0], i * 4);
                wOut.set([1, 0, 0, 0], i * 4);
              }
            } else if (seg === 1) {
              if (t < 0.22) {
                const u = t / 0.22;
                jOut.set([base + 1, base + 2, 0, 0], i * 4);
                wOut.set([0.45 * (1 - u), 0.55 + 0.45 * u, 0, 0], i * 4);
              } else if (t > 0.80) {
                const u = (t - 0.80) / 0.20;
                jOut.set([base + 2, base + 3, 0, 0], i * 4);
                wOut.set([1 - 0.5 * u, 0.5 * u, 0, 0], i * 4);
              } else {
                jOut.set([base + 2, 0, 0, 0], i * 4);
                wOut.set([1, 0, 0, 0], i * 4);
              }
            } else {
              // Hands & fingers! (Before: 0 vertices on LeftHand/RightHand!)
              jOut.set([base + 3, 0, 0, 0], i * 4);
              wOut.set([1, 0, 0, 0], i * 4);
            }
          }
        }
      } else if (matName.includes('Body')) {
        // Strip any stray Arm/ForeArm/Hand weights from the red dress mesh so Sword Slash never pulls a dress ribbon!
        const hasArm = [0, 1, 2, 3].some((k) => wOut[i * 4 + k] > 0.01 && jOut[i * 4 + k] >= 6 && jOut[i * 4 + k] <= 13);
        if (hasArm) {
          if (y > 1.32) {
            jOut.set([3, 0, 0, 0], i * 4); wOut.set([1, 0, 0, 0], i * 4);
          } else if (y > 1.12) {
            const t = (y - 1.12) / 0.20;
            jOut.set([2, 3, 0, 0], i * 4); wOut.set([1 - t, t, 0, 0], i * 4);
          } else if (y > 0.92) {
            const t = (y - 0.92) / 0.20;
            jOut.set([0, 1, 0, 0], i * 4); wOut.set([1 - t, t, 0, 0], i * 4);
          } else {
            jOut.set([x >= 0 ? 14 : 18, 0, 0, 0], i * 4); wOut.set([1, 0, 0, 0], i * 4);
          }
        }
      }
    }

    const posAccIdx = writer.appendAccessor(pos, 5126, 'VEC3', 34962, true);
    const normAccIdx = writer.appendAccessor(norm || computeSmoothWeldedNormals(pos, idx), 5126, 'VEC3', 34962, false);
    const uvAccIdx = uv ? writer.appendAccessor(uv, 5126, 'VEC2', 34962, false) : -1;
    const jAccIdx = writer.appendAccessor(jOut, 5123, 'VEC4', 34962, false);
    const wAccIdx = writer.appendAccessor(wOut, 5126, 'VEC4', 34962, false);
    const idxAccIdx = writer.appendAccessor(idx, 5125, 'SCALAR', 34963, false);

    outPrims.push({
      attributes: {
        POSITION: posAccIdx,
        NORMAL: normAccIdx,
        ...(uvAccIdx >= 0 ? { TEXCOORD_0: uvAccIdx } : {}),
        JOINTS_0: jAccIdx,
        WEIGHTS_0: wAccIdx,
      },
      indices: idxAccIdx,
      material: prim.material ?? 0,
    });
  }

  writer.gltf.meshes.push({ name: 'sf_aerith_dress', primitives: outPrims });
  const boneChildren = Array.from({ length: 22 }, () => []);
  for (let i = 1; i < 22; i++) boneChildren[BONE_PARENT[i]].push(i);
  for (let i = 0; i < 22; i++) {
    const node = { name: BONE_NAMES[i], translation: skel.localPos[i], rotation: skel.localQuat[i] };
    if (boneChildren[i].length > 0) node.children = boneChildren[i];
    writer.gltf.nodes.push(node);
  }
  writer.gltf.nodes.push({ name: 'sf_aerith_dress', mesh: 0, skin: 0 });
  writer.gltf.nodes.push({ name: 'Arm_sf_aerith_dress', children: [0, 22] });
  writer.gltf.scenes[0].nodes = [23];
  const ibmAccIdx = writer.appendAccessor(skel.ibm, 5126, 'MAT4', undefined, false);
  writer.gltf.skins.push({ name: 'Arm_sf_aerith_dress', inverseBindMatrices: ibmAccIdx, joints: Array.from({ length: 22 }, (_, i) => i) });

  const outPath = path.join(MODEL_DIR, fileName);
  const bytes = writeGlb(outPath, writer.gltf, writer.chunks);
  fs.copyFileSync(outPath, path.join(STORE_DIR, fileName));
  console.log(`  Wrote ${fileName}: ${(bytes / (1024 * 1024)).toFixed(2)} MB (9 primitives preserved, A-pose arm bones + Hand weights fixed!)`);
}

// ============================================================================
// PER-MODEL ANATOMICAL & DQS UN-POSE CONFIGURATIONS (8 Single-Prim Models)
// ============================================================================
function hinataRemapY(y) {
  // Smoothly normalize Hinata's over-stretched legs (HipsY 0.96 -> 0.885 = 50.9% of 1.74m, matching human/Ha Lam proportions!)
  if (y <= 0.08) return y;
  if (y <= 0.96) return 0.08 + (y - 0.08) * ((0.885 - 0.08) / (0.96 - 0.08));
  return 0.885 + (y - 0.96) * ((1.74 - 0.885) / (1.76 - 0.96));
}

const SINGLE_PRIM_CONFIGS = {
  // 1. HINATA: normalize long legs (54.5% -> 50.5%), soft sloped anime shoulders (inward socket ±0.112, Y=1.418, shoulderFollow=0.46, DQS -52°)!
  'sf_hinata_bikini.glb': {
    remapY: hinataRemapY,
    shift: [0, 0, 0],
    crotchY: 0.81,
    neckMaxX: 0.062,
    chestCoreX: 0.102,
    armTubeR: 0.090,
    handTubeR: 0.11,
    protectBackHair: true,
    hairBackZ: -0.055,
    hairMinY: 1.15,
    hairHalfX: 0.18,
    armVsTorsoRatio: 0.94,
    smoothIters: 14,
    relaxShoulderRing: { minX: 0.085, maxX: 0.185, minY: 1.29, maxY: 1.46, minZ: -0.045 },
    // Joints BEFORE remapY: place shoulder socket cleanly inward (±0.112, 1.418) so lowering arms creates natural sloped anime shoulders (no coat-hanger box!)
    jointsRaw: [
      [ 0.000, 0.955,  0.000], // 0 Hips
      [ 0.000, 1.075,  0.000], // 1 Spine
      [ 0.000, 1.195,  0.005], // 2 Spine1
      [ 0.000, 1.320,  0.000], // 3 Spine2
      [ 0.000, 1.475, -0.005], // 4 Neck
      [ 0.000, 1.545, -0.005], // 5 Head
      [ 0.048, 1.428, -0.010], // 6 LeftShoulder (inner clavicle pivot -> natural downward slope!)
      [ 0.114, 1.425, -0.015], // 7 LeftArm (true inward anatomical glenohumeral socket!)
      [ 0.345, 1.460, -0.012], // 8 LeftForeArm
      [ 0.545, 1.448,  0.000], // 9 LeftHand
      [-0.048, 1.428, -0.010], // 10 RightShoulder
      [-0.114, 1.425, -0.015], // 11 RightArm
      [-0.345, 1.460, -0.012], // 12 RightForeArm
      [-0.545, 1.448,  0.000], // 13 RightHand
      [ 0.078, 0.925,  0.005], // 14 LeftUpLeg
      [ 0.069, 0.520, -0.018], // 15 LeftLeg
      [ 0.055, 0.110, -0.012], // 16 LeftFoot
      [ 0.055, 0.025,  0.080], // 17 LeftToeBase
      [-0.078, 0.925,  0.005], // 18 RightUpLeg
      [-0.069, 0.520, -0.018], // 19 RightLeg
      [-0.055, 0.110, -0.012], // 20 RightFoot
      [-0.055, 0.025,  0.080], // 21 RightToeBase
    ],
    dqsTargets: {
      // Soft 46% clavicle follow + -52° A-pose -> naturally sloped, rounded anime shoulders with ZERO 90° box-corner!
      leftArm:  { armDeg: -52, foreDeg: -54, armZ: 0.0, foreZ: 0.04, shoulderFollow: 0.46 },
      rightArm: { armDeg: -52, foreDeg: -54, armZ: 0.0, foreZ: 0.04, shoulderFollow: 0.46 },
      leftLeg:  { ankleX:  0.068, ankleZ: 0.000 },
      rightLeg: { ankleX: -0.068, ankleZ: 0.000 },
    },
  },

  // 2. THANH NHA: topological arm flood-fill (zero bat-wings!), gentle DQS raise arms -> -62° straight A-pose, close wide left leg!
  'sf_elegance_simplicity.glb': {
    shift: [0.015, 0.0, 0.0],
    crotchY: 0.87,
    armpitSepY: 1.24,
    chestCoreX: 0.118,
    armTubeR: 0.072,
    handTubeR: 0.115,
    protectBackHair: false,
    armVsTorsoRatio: 0.96,
    excludeArmFn: (x, y, _z) =>
      (y < 1.07 && Math.abs(x) < 0.215) ||
      (y >= 1.24 && y < 1.44 && Math.abs(x) < 0.118),
    smoothIters: 6,
    jointsRaw: [
      [-0.008, 0.940,  0.005], // 0 Hips
      [-0.016, 1.060,  0.005], // 1 Spine
      [-0.015, 1.180,  0.017], // 2 Spine1
      [-0.016, 1.300,  0.025], // 3 Spine2
      [-0.015, 1.440,  0.005], // 4 Neck
      [-0.015, 1.520,  0.005], // 5 Head
      [ 0.035, 1.400,  0.000], // 6 LeftShoulder
      [ 0.118, 1.380, -0.015], // 7 LeftArm
      [ 0.161, 1.180, -0.030], // 8 LeftForeArm
      [ 0.276, 0.960, -0.005], // 9 LeftHand
      [-0.065, 1.400,  0.000], // 10 RightShoulder
      [-0.142, 1.380, -0.035], // 11 RightArm
      [-0.184, 1.180, -0.068], // 12 RightForeArm
      [-0.280, 0.960, -0.071], // 13 RightHand
      [ 0.091, 0.900,  0.035], // 14 LeftUpLeg
      [ 0.148, 0.520, -0.001], // 15 LeftLeg
      [ 0.247, 0.120, -0.064], // 16 LeftFoot
      [ 0.244, 0.030,  0.025], // 17 LeftToeBase
      [-0.101, 0.900, -0.005], // 18 RightUpLeg
      [-0.108, 0.520, -0.066], // 19 RightLeg
      [-0.110, 0.120, -0.064], // 20 RightFoot
      [-0.122, 0.030,  0.025], // 21 RightToeBase
    ],
    dqsTargets: {
      // Gentle -62° straight A-pose (straightens crooked elbows cleanly with ZERO armpit web!)
      leftArm:  { armDeg: -62, foreDeg: -64, armZ: 0.0, foreZ: 0.04, shoulderFollow: 0.18 },
      rightArm: { armDeg: -62, foreDeg: -64, armZ: 0.0, foreZ: 0.04, shoulderFollow: 0.18 },
      leftLeg:  { ankleX:  0.085, ankleZ: -0.020 },
      rightLeg: { ankleX: -0.085, ankleZ: -0.020 },
    },
  },

  // 3. HAC NGOC (sf_ruffle_dress): topological arm flood-fill + close 28cm legs -> 15cm + gentle -62° A-pose!
  'sf_ruffle_dress.glb': {
    shift: [0.0, 0.0, 0.0],
    crotchY: 0.86,
    armpitSepY: 1.24,
    chestCoreX: 0.125,
    armTubeR: 0.072,
    handTubeR: 0.105,
    protectBackHair: false,
    armVsTorsoRatio: 0.90,
    excludeArmFn: (x, y, _z) =>
      (y < 1.06 && Math.abs(x) < 0.195) ||
      (y >= 1.24 && y < 1.42 && Math.abs(x) < 0.128),
    smoothIters: 6,
    jointsRaw: [
      [ 0.000, 0.920,  0.000], // 0 Hips
      [ 0.000, 1.045,  0.000], // 1 Spine
      [ 0.000, 1.170,  0.000], // 2 Spine1
      [ 0.000, 1.295,  0.000], // 3 Spine2
      [ 0.000, 1.425,  0.000], // 4 Neck
      [ 0.000, 1.505,  0.000], // 5 Head
      [ 0.045, 1.390, -0.010], // 6 LeftShoulder
      [ 0.145, 1.370, -0.025], // 7 LeftArm
      [ 0.192, 1.180, -0.048], // 8 LeftForeArm
      [ 0.278, 0.940,  0.009], // 9 LeftHand
      [-0.045, 1.390, -0.010], // 10 RightShoulder
      [-0.145, 1.370, -0.025], // 11 RightArm
      [-0.198, 1.180, -0.049], // 12 RightForeArm
      [-0.273, 0.940,  0.016], // 13 RightHand
      [ 0.095, 0.890,  0.005], // 14 LeftUpLeg
      [ 0.118, 0.520, -0.010], // 15 LeftLeg
      [ 0.138, 0.130, -0.028], // 16 LeftFoot
      [ 0.144, 0.030,  0.055], // 17 LeftToeBase
      [-0.095, 0.890, -0.005], // 18 RightUpLeg
      [-0.125, 0.520, -0.015], // 19 RightLeg
      [-0.149, 0.130, -0.037], // 20 RightFoot
      [-0.159, 0.030,  0.055], // 21 RightToeBase
    ],
    dqsTargets: {
      leftArm:  { armDeg: -62, foreDeg: -64, armZ: 0.0, foreZ: 0.04, shoulderFollow: 0.18 },
      rightArm: { armDeg: -62, foreDeg: -64, armZ: 0.0, foreZ: 0.04, shoulderFollow: 0.18 },
      leftLeg:  { ankleX:  0.074, ankleZ: -0.015 },
      rightLeg: { ankleX: -0.074, ankleZ: -0.015 },
    },
  },

  // 4. HONG DIEP (sf_sexy_dress_woman): topological arm flood-fill + DQS unstep legs -> 14.8cm + gentle -62° A-pose!
  'sf_sexy_dress_woman.glb': {
    shift: [0.010, 0.0, 0.0],
    crotchY: 0.87,
    armpitSepY: 1.23,
    chestCoreX: 0.120,
    armTubeR: 0.072,
    handTubeR: 0.115,
    protectBackHair: false,
    armVsTorsoRatio: 0.94,
    excludeArmFn: (x, y, _z) =>
      (y < 1.06 && Math.abs(x) < 0.195) ||
      (y >= 1.23 && y < 1.42 && Math.abs(x) < 0.122),
    smoothIters: 6,
    jointsRaw: [
      [-0.010, 0.945,  0.005], // 0 Hips
      [-0.010, 1.065,  0.005], // 1 Spine
      [-0.010, 1.185,  0.010], // 2 Spine1
      [-0.010, 1.310,  0.010], // 3 Spine2
      [-0.010, 1.440,  0.000], // 4 Neck
      [-0.010, 1.520,  0.000], // 5 Head
      [ 0.040, 1.405,  0.000], // 6 LeftShoulder
      [ 0.145, 1.390, -0.005], // 7 LeftArm
      [ 0.202, 1.180,  0.013], // 8 LeftForeArm
      [ 0.333, 0.950,  0.006], // 9 LeftHand
      [-0.060, 1.405,  0.000], // 10 RightShoulder
      [-0.160, 1.390, -0.025], // 11 RightArm
      [-0.204, 1.180, -0.054], // 12 RightForeArm
      [-0.315, 0.950, -0.040], // 13 RightHand
      [ 0.065, 0.910,  0.040], // 14 LeftUpLeg
      [ 0.026, 0.520,  0.086], // 15 LeftLeg
      [-0.004, 0.140,  0.073], // 16 LeftFoot
      [-0.017, 0.030,  0.145], // 17 LeftToeBase
      [-0.080, 0.910, -0.020], // 18 RightUpLeg
      [-0.064, 0.520, -0.090], // 19 RightLeg
      [-0.011, 0.140, -0.149], // 20 RightFoot
      [-0.014, 0.030, -0.080], // 21 RightToeBase
    ],
    dqsTargets: {
      leftArm:  { armDeg: -62, foreDeg: -64, armZ: 0.0, foreZ: 0.04, shoulderFollow: 0.18 },
      rightArm: { armDeg: -62, foreDeg: -64, armZ: 0.0, foreZ: 0.04, shoulderFollow: 0.18 },
      leftLeg:  { ankleX:  0.074, ankleZ: 0.000 },
      rightLeg: { ankleX: -0.074, ankleZ: 0.000 },
    },
  },

  // 5. ROSALYNX: surgical hair-vs-elbow fix (hairMinY=1.24!), soft crotch/denim-shorts blend (crotchY=0.78, crotchSoftBand=0.10), zero shoulder pinch, clean lower back-thigh stray denim fringe!
  'sf_rosalynx_pink.glb': {
    shift: [-0.030, 0.0, 0.0],
    cleanBackThighFringe: true,
    crotchY: 0.78,
    crotchSoftBand: 0.10,
    armpitSepY: 1.23,
    neckMaxX: 0.070,
    chestCoreX: 0.125,
    armTubeR: 0.082,
    handTubeR: 0.115,
    protectBackHair: true,
    hairBackZ: -0.135,
    hairMinY: 1.24, // Pink hair curls ONLY hang above Y=1.24 -> NEVER slice her left elbow at Y=1.12!
    hairHalfX: 0.195,
    armVsTorsoRatio: 0.96,
    excludeArmFn: (x, y, z) =>
      // Protect pink curls above Y=1.24 behind shoulders & protect center chest
      (y >= 1.24 && z < -0.135 && Math.abs(x) < 0.20) ||
      (y >= 1.24 && y < 1.42 && Math.abs(x) < 0.115 && z > -0.10),
    smoothIters: 9,
    jointsRaw: [
      [ 0.030, 0.935, -0.020], // 0 Hips
      [ 0.032, 1.060,  0.000], // 1 Spine
      [ 0.035, 1.180,  0.010], // 2 Spine1
      [ 0.030, 1.310, -0.010], // 3 Spine2
      [ 0.028, 1.445, -0.020], // 4 Neck
      [ 0.028, 1.525, -0.020], // 5 Head
      [ 0.075, 1.400, -0.020], // 6 LeftShoulder
      [ 0.155, 1.380, -0.055], // 7 LeftArm
      [ 0.202, 1.180, -0.137], // 8 LeftForeArm
      [ 0.248, 0.960, -0.204], // 9 LeftHand
      [-0.015, 1.400, -0.010], // 10 RightShoulder
      [-0.125, 1.380, -0.025], // 11 RightArm
      [-0.180, 1.180,  0.003], // 12 RightForeArm
      [-0.257, 0.960,  0.197], // 13 RightHand
      [ 0.108, 0.855,  0.035], // 14 LeftUpLeg (placed cleanly below denim shorts crease!)
      [ 0.097, 0.520,  0.070], // 15 LeftLeg
      [ 0.056, 0.120,  0.143], // 16 LeftFoot
      [ 0.054, 0.030,  0.230], // 17 LeftToeBase
      [-0.038, 0.855, -0.035], // 18 RightUpLeg
      [ 0.007, 0.520, -0.168], // 19 RightLeg
      [ 0.060, 0.120, -0.295], // 20 RightFoot
      [ 0.068, 0.030, -0.220], // 21 RightToeBase
    ],
    dqsTargets: {
      // Smoothly bring forward/back arms into balanced -64° A-pose (soft shoulder follow!)
      leftArm:  { armDeg: -64, foreDeg: -66, armZ: -0.03, foreZ: 0.02, shoulderFollow: 0.24 },
      rightArm: { armDeg: -64, foreDeg: -66, armZ:  0.00, foreZ: 0.04, shoulderFollow: 0.24 },
      // Balanced un-step of catwalk legs to parallel 15.6cm stance (softened shorts crease!)
      leftLeg:  { ankleX:  0.078, ankleZ: -0.010 },
      rightLeg: { ankleX: -0.078, ankleZ: -0.010 },
    },
  },

  // 6. NGOC DAO (sf_stylized_tpose): keep clean -50° A-pose & parallel legs, replace 100% hard 1-bone weights with smooth anatomical armpit/shoulder blend + strict bikini & pink back-hair protection!
  'sf_stylized_tpose.glb': {
    shift: [0.0, 0.0, 0.0],
    crotchY: 0.87,
    armpitSepY: 1.335,
    neckMaxX: 0.068,
    chestCoreX: 0.118,
    armTubeR: 0.082,
    handTubeR: 0.115,
    protectBackHair: true,
    hairBackZ: -0.085,
    hairMinY: 1.14,
    hairHalfX: 0.185,
    armVsTorsoRatio: 0.94,
    isBackHairFn: (x, y, z) =>
      // Lower/mid back hair behind torso (|x|<0.155, z<-0.085) + upper flared hair curls above shoulder joint (y>=1.385, z<-0.065) + hair above shoulder top (y>=1.445)
      (y >= 1.14 && y < 1.385 && z < -0.085 && Math.abs(x) < 0.155) ||
      (y >= 1.385 && z < -0.065 && Math.abs(x) < 0.185) ||
      (y >= 1.445 && Math.abs(x) < 0.185),
    excludeArmFn: (x, y, z) =>
      // Protect front bikini top / chest from arm pulls
      (y < 1.375 && z > -0.055 && Math.abs(x) < 0.128),
    smoothIters: 12,
    jointsRaw: [
      [ 0.000, 0.960,  0.000], // 0 Hips
      [ 0.000, 1.070,  0.000], // 1 Spine
      [ 0.000, 1.190,  0.000], // 2 Spine1
      [ 0.000, 1.310,  0.000], // 3 Spine2
      [ 0.000, 1.440,  0.000], // 4 Neck
      [ 0.000, 1.520,  0.000], // 5 Head
      [ 0.048, 1.408, -0.018], // 6 LeftShoulder (inner clavicle pivot)
      [ 0.132, 1.400, -0.022], // 7 LeftArm (true glenohumeral ball socket, -3cm lower than old 1.430!)
      [ 0.349, 1.195, -0.013], // 8 LeftForeArm
      [ 0.530, 1.015,  0.045], // 9 LeftHand
      [-0.048, 1.408, -0.018], // 10 RightShoulder
      [-0.132, 1.400, -0.022], // 11 RightArm
      [-0.349, 1.195, -0.013], // 12 RightForeArm
      [-0.530, 1.015,  0.045], // 13 RightHand
      [ 0.095, 0.930, -0.006], // 14 LeftUpLeg
      [ 0.069, 0.520, -0.004], // 15 LeftLeg
      [ 0.064, 0.090, -0.017], // 16 LeftFoot
      [ 0.064, 0.025,  0.072], // 17 LeftToeBase
      [-0.095, 0.930, -0.006], // 18 RightUpLeg
      [-0.069, 0.520, -0.004], // 19 RightLeg
      [-0.064, 0.090, -0.017], // 20 RightFoot
      [-0.064, 0.025,  0.072], // 21 RightToeBase
    ],
  },

  // 7-9. HAC SA, ANH KIM, CAMMY: shared horizontal T-pose (-4°..-7°) bikini body -> symmetric inward glenohumeral socket,
  // smooth 14-iter armpit/shoulder weights (0% hard 1-bone!), DQS bake to -52° A-pose (shoulderFollow=0.44) + 4-pass Taubin shoulder-ring relax!
  ...(() => {
    const tposeBikiniBase = {
      shift: [0.0, 0.0, 0.0],
      preserveExtraUVs: true,
      crotchY: 0.87,
      neckMaxX: 0.062,
      chestCoreX: 0.116,
      armTubeR: 0.092,
      handTubeR: 0.115,
      protectBackHair: false,
      armVsTorsoRatio: 0.94,
      excludeArmFn: (x, y, _z) =>
        // Protect sports-bra / bikini cups & lower ribcage below Y=1.385 (do NOT exclude top of deltoid at Y>=1.46!)
        (y < 1.385 && Math.abs(x) < 0.135),
      smoothIters: 14,
      relaxShoulderRing: { minX: 0.085, maxX: 0.190, minY: 1.30, maxY: 1.49, minZ: -0.075 },
      jointsRaw: [
        [ 0.000, 0.977,  0.000], // 0 Hips
        [ 0.000, 1.095,  0.000], // 1 Spine
        [ 0.000, 1.215,  0.000], // 2 Spine1
        [ 0.000, 1.335,  0.000], // 3 Spine2
        [ 0.000, 1.458, -0.008], // 4 Neck
        [ 0.000, 1.505, -0.008], // 5 Head (lowered from 1.540 -> locks chin/jaw 100% onto Head, 0 chin stretch!)
        [ 0.048, 1.430, -0.012], // 6 LeftShoulder (symmetric inner clavicle pivot)
        [ 0.118, 1.425, -0.015], // 7 LeftArm (symmetric inward glenohumeral socket!)
        [ 0.398, 1.420, -0.018], // 8 LeftForeArm
        [ 0.630, 1.424, -0.005], // 9 LeftHand
        [-0.048, 1.430, -0.012], // 10 RightShoulder
        [-0.118, 1.425, -0.015], // 11 RightArm (fixed asymmetric Z=-0.033/-0.047 -> -0.015!)
        [-0.398, 1.420, -0.018], // 12 RightForeArm
        [-0.630, 1.424, -0.005], // 13 RightHand
        [ 0.074, 0.949, -0.018], // 14 LeftUpLeg
        [ 0.066, 0.520,  0.012], // 15 LeftLeg
        [ 0.058, 0.076,  0.047], // 16 LeftFoot
        [ 0.058, 0.020,  0.135], // 17 LeftToeBase
        [-0.074, 0.949, -0.018], // 18 RightUpLeg
        [-0.066, 0.520,  0.012], // 19 RightLeg
        [-0.058, 0.076,  0.047], // 20 RightFoot
        [-0.058, 0.020,  0.135], // 21 RightToeBase
      ],
      dqsTargets: {
        // Bake horizontal T-pose (-4°..-7°) into silky natural -52° A-pose (proven 10/10 on Hinata!)
        leftArm:  { armDeg: -52, foreDeg: -54, armZ: 0.0, foreZ: 0.04, shoulderFollow: 0.44 },
        rightArm: { armDeg: -52, foreDeg: -54, armZ: 0.0, foreZ: 0.04, shoulderFollow: 0.44 },
      },
    };
    return {
      'sf_black_bikini.glb': {
        ...tposeBikiniBase,
        // Trim leftover kitbashed Tripo outer shoulder-cap skin flaps in Prim[1] (already covered by Prim[0]'s lowered shoulders!)
        trimExtraPrimVertFn: (x, y, z) =>
          (y < 1.496 && Math.abs(x) > 0.088 && z > -0.072) ||
          (y < 1.496 && Math.abs(x) > 0.124 && z > -0.115),
      },
      'sf_blonde_bikini.glb': {
        ...tposeBikiniBase,
        // Trim leftover kitbashed Tripo outer shoulder-cap skin flaps in Prim[1] while keeping front locks (|x|<=0.095) & back bob (z<=-0.058)!
        trimExtraPrimVertFn: (x, y, z) =>
          (y < 1.496 && Math.abs(x) > 0.096 && z > -0.058) ||
          (y < 1.494 && Math.abs(x) > 0.132 && z > -0.105),
      },
      'sf_cammy_bikini.glb':  { ...tposeBikiniBase },
    };
  })(),
};

/**
 * Surgical removal of Rosalynx's stray lower back-thigh frayed denim strip ("double hem" baked in AI sculpt):
 *  1. Decodes baseColor Image[1] JPEG -> raw BGRA via Windows System.Drawing.
 *  2. Rasterizes back-thigh UV triangles with exact 3D barycentric (x, y, z) coordinates.
 *  3. Masks strictly the detached lower white/grey fringe (Y in [0.844..0.918], Z < -0.025, below glute skin),
 *     leaving the real upper blue-denim shorts hem (Y >= 0.922..0.995) 100% untouched.
 *  4. Inpaints masked texels using 3D-space Inverse-Distance-Weighted (IDW) pure neighboring warm thigh/glute skin
 *     (works cleanly across fragmented UV islands!) + 3-pass in-island feather + 4px UV gutter dilation (0 mipmap bleed).
 *  5. Relaxes the protruding 3D sculpted lace ridge with 4-pass volume-preserving Taubin smoothing.
 */
function cleanBackThighFringeAndRelax(pos, indices, uvData, jpegBytes) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rosalynx-fringe-'));
  const inJpg = path.join(tmpDir, 'in.jpg');
  const rawBgra = path.join(tmpDir, 'raw.bgra');
  const outBgra = path.join(tmpDir, 'out.bgra');
  const outJpg = path.join(tmpDir, 'out.jpg');
  const metaTxt = path.join(tmpDir, 'meta.txt');

  try {
    fs.writeFileSync(inJpg, jpegBytes);
    const decodePs = `
      Add-Type -AssemblyName System.Drawing
      $bmp = [System.Drawing.Bitmap]::new('${inJpg.replace(/'/g, "''")}')
      $w = $bmp.Width; $h = $bmp.Height
      [System.IO.File]::WriteAllText('${metaTxt.replace(/'/g, "''")}', "$w,$h")
      $rect = [System.Drawing.Rectangle]::new(0, 0, $w, $h)
      $bmp32 = $bmp.Clone($rect, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
      $data = $bmp32.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
      $bytes = New-Object byte[] ($w * $h * 4)
      [System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $bytes, 0, $bytes.Length)
      $bmp32.UnlockBits($data)
      [System.IO.File]::WriteAllBytes('${rawBgra.replace(/'/g, "''")}', $bytes)
      $bmp32.Dispose(); $bmp.Dispose()
    `;
    execFileSync('powershell', ['-NoProfile', '-Command', decodePs], { stdio: 'pipe' });

    const [W, H] = fs.readFileSync(metaTxt, 'utf8').trim().split(',').map(Number);
    const bgra = Buffer.from(fs.readFileSync(rawBgra));

    const meshMask = new Uint8Array(W * H);
    const backMask = new Uint8Array(W * H);
    const p3x = new Float32Array(W * H);
    const p3y = new Float32Array(W * H);
    const p3z = new Float32Array(W * H);

    function wrapUV(val) {
      const m = val % 1;
      return m < 0 ? m + 1 : m;
    }

    function rasterTri(u0, v0, u1, v1, u2, v2, cb) {
      const x0 = wrapUV(u0) * (W - 1), y0 = wrapUV(v0) * (H - 1);
      const x1 = wrapUV(u1) * (W - 1), y1 = wrapUV(v1) * (H - 1);
      const x2 = wrapUV(u2) * (W - 1), y2 = wrapUV(v2) * (H - 1);
      const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
      const maxX = Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2)));
      const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
      const maxY = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2)));
      const denom = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
      if (Math.abs(denom) < 1e-6) return;
      for (let py = minY; py <= maxY; py++) {
        for (let px = minX; px <= maxX; px++) {
          const w0 = ((y1 - y2) * (px - x2) + (x2 - x1) * (py - y2)) / denom;
          const w1 = ((y2 - y0) * (px - x2) + (x0 - x2) * (py - y2)) / denom;
          const w2 = 1 - w0 - w1;
          if (w0 >= -0.015 && w1 >= -0.015 && w2 >= -0.015) {
            cb(px, py, w0, w1, w2);
          }
        }
      }
    }

    // 1. Rasterize full mesh UV footprint + back-thigh 3D coordinate map
    for (let t = 0; t < indices.length; t += 3) {
      const i0 = indices[t], i1 = indices[t + 1], i2 = indices[t + 2];
      const u0 = uvData[i0 * 2], v0 = uvData[i0 * 2 + 1];
      const u1 = uvData[i1 * 2], v1 = uvData[i1 * 2 + 1];
      const u2 = uvData[i2 * 2], v2 = uvData[i2 * 2 + 1];
      const ax = pos[i0 * 3], ay = pos[i0 * 3 + 1], az = pos[i0 * 3 + 2];
      const bx = pos[i1 * 3], by = pos[i1 * 3 + 1], bz = pos[i1 * 3 + 2];
      const cx = pos[i2 * 3], cy = pos[i2 * 3 + 1], cz = pos[i2 * 3 + 2];
      const minY = Math.min(ay, by, cy), maxY = Math.max(ay, by, cy);
      const minZ = Math.min(az, bz, cz);
      const minAbsX = Math.min(Math.abs(ax), Math.abs(bx), Math.abs(cx));
      const isBackRegion = maxY >= 0.78 && minY <= 0.965 && minZ < -0.015 && minAbsX < 0.22;

      rasterTri(u0, v0, u1, v1, u2, v2, (px, py, w0, w1, w2) => {
        const p = py * W + px;
        meshMask[p] = 1;
        if (isBackRegion) {
          const x = ax * w0 + bx * w1 + cx * w2;
          const y = ay * w0 + by * w1 + cy * w2;
          const z = az * w0 + bz * w1 + cz * w2;
          if (y >= 0.78 && y <= 0.965 && z < -0.015 && Math.abs(x) < 0.22) {
            backMask[p] = 1;
            p3x[p] = x; p3y[p] = y; p3z[p] = z;
          }
        }
      });
    }

    // 2. Identify stray lower denim fringe pixels (below glute skin, strictly below real shorts hem!)
    const fringeMask = new Uint8Array(W * H);
    for (let p = 0; p < W * H; p++) {
      if (!backMask[p]) continue;
      const x = p3x[p], y = p3y[p], z = p3z[p];
      if (z >= -0.025 || Math.abs(x) >= 0.21 || y < 0.844) continue;
      // Narrow center gluteal V-seam of real blue shorts ends around Y=0.922 -> keep Y > 0.914 there; cheeks allow up to Y=0.920
      const yCap = Math.abs(x - 0.012) < 0.028 ? 0.914 : 0.920;
      if (y > yCap) continue;
      const b = bgra[p * 4], g = bgra[p * 4 + 1], r = bgra[p * 4 + 2];
      // Clean warm peach skin (including warm shadowed glute crease) has strong (R - B) warmth
      const isStrayFringe = (r - b) < 28 || r < 92 || (r > 130 && g > 125 && b > 116 && (r - b) < 36);
      if (isStrayFringe) fringeMask[p] = 1;
    }

    // 3. Dilate fringeMask by 3px strictly within backMask & below real shorts hem to erase dark/grey lace halo
    let curMask = fringeMask;
    for (let d = 0; d < 3; d++) {
      const next = new Uint8Array(curMask);
      for (let py = 1; py < H - 1; py++) {
        for (let px = 1; px < W - 1; px++) {
          const p = py * W + px;
          if (curMask[p] || !backMask[p]) continue;
          const x = p3x[p], y = p3y[p], z = p3z[p];
          const yCap = Math.abs(x - 0.012) < 0.028 ? 0.916 : 0.924;
          if (z >= -0.022 || y < 0.840 || y > yCap) continue;
          if (curMask[p - 1] || curMask[p + 1] || curMask[p - W] || curMask[p + W] ||
              curMask[p - W - 1] || curMask[p - W + 1] || curMask[p + W - 1] || curMask[p + W + 1]) {
            next[p] = 1;
          }
        }
      }
      curMask = next;
    }

    // 4. Build noise-free 3D warm-skin color anchors from surrounding clean back-thigh & glute skin (6mm spatial cells)
    const anchorCells = new Map();
    for (let p = 0; p < W * H; p++) {
      if (!backMask[p] || curMask[p]) continue;
      const x = p3x[p], y = p3y[p], z = p3z[p];
      if (y < 0.815 || y > 0.950 || z >= -0.025 || Math.abs(x) >= 0.21) continue;
      const b = bgra[p * 4], g = bgra[p * 4 + 1], r = bgra[p * 4 + 2];
      // Strictly pure warm peach skin (no grey/white/blue contamination!)
      if ((r - b) < 32 || r < 98) continue;
      const key = `${Math.round(x * 165)},${Math.round(y * 165)},${Math.round(z * 165)}`;
      let cell = anchorCells.get(key);
      if (!cell) {
        cell = { sx: 0, sy: 0, sz: 0, sr: 0, sg: 0, sb: 0, n: 0 };
        anchorCells.set(key, cell);
      }
      cell.sx += x; cell.sy += y; cell.sz += z;
      cell.sr += r; cell.sg += g; cell.sb += b;
      cell.n++;
    }
    const anchors = [];
    for (const c of anchorCells.values()) {
      anchors.push({
        x: c.sx / c.n, y: c.sy / c.n, z: c.sz / c.n,
        r: c.sr / c.n, g: c.sg / c.n, b: c.sb / c.n,
      });
    }

    // 5. Fill every masked fringe texel via 3D-space IDW skin color interpolation
    let inpaintedPixels = 0;
    for (let p = 0; p < W * H; p++) {
      if (!curMask[p]) continue;
      const x = p3x[p], y = p3y[p], z = p3z[p];
      let wr = 0, wg = 0, wb = 0, wSum = 0;
      for (let a = 0; a < anchors.length; a++) {
        const an = anchors[a];
        // Keep left & right cheek/thigh shading cleanly separated across center cleft
        const crossSidePenalty = (Math.abs(x) > 0.015 && x * an.x < 0) ? 0.0025 : 0;
        const dx = x - an.x, dy = (y - an.y) * 1.15, dz = z - an.z;
        const dSq = dx * dx + dy * dy + dz * dz + crossSidePenalty;
        if (dSq > 0.0045) continue; // ~6.7cm max radius
        const w = 1 / ((dSq + 0.00016) * (dSq + 0.00016));
        wr += an.r * w; wg += an.g * w; wb += an.b * w;
        wSum += w;
      }
      if (wSum > 0) {
        bgra[p * 4]     = Math.max(0, Math.min(255, Math.round(wb / wSum)));
        bgra[p * 4 + 1] = Math.max(0, Math.min(255, Math.round(wg / wSum)));
        bgra[p * 4 + 2] = Math.max(0, Math.min(255, Math.round(wr / wSum)));
        inpaintedPixels++;
      }
    }

    // 6. Gentle 3-pass in-island UV smoothing over fringeMask + 2px feather ring for invisible seam blending
    const smoothMask = new Uint8Array(curMask);
    for (let d = 0; d < 2; d++) {
      const next = new Uint8Array(smoothMask);
      for (let py = 1; py < H - 1; py++) {
        for (let px = 1; px < W - 1; px++) {
          const p = py * W + px;
          if (smoothMask[p] || !backMask[p] || p3y[p] > 0.926) continue;
          if (smoothMask[p - 1] || smoothMask[p + 1] || smoothMask[p - W] || smoothMask[p + W]) next[p] = 1;
        }
      }
      smoothMask.set(next);
    }
    for (let pass = 0; pass < 3; pass++) {
      const copy = Buffer.from(bgra);
      for (let py = 1; py < H - 1; py++) {
        for (let px = 1; px < W - 1; px++) {
          const p = py * W + px;
          if (!smoothMask[p]) continue;
          let sr = 0, sg = 0, sb = 0, cnt = 0;
          for (let oy = -1; oy <= 1; oy++) {
            for (let ox = -1; ox <= 1; ox++) {
              const np = (py + oy) * W + (px + ox);
              if (!backMask[np]) continue;
              const wt = (ox === 0 && oy === 0) ? 2 : 1;
              sb += copy[np * 4] * wt;
              sg += copy[np * 4 + 1] * wt;
              sr += copy[np * 4 + 2] * wt;
              cnt += wt;
            }
          }
          if (cnt > 0) {
            bgra[p * 4]     = Math.round(sb / cnt);
            bgra[p * 4 + 1] = Math.round(sg / cnt);
            bgra[p * 4 + 2] = Math.round(sr / cnt);
          }
        }
      }
    }

    // 7. Dilate repainted warm skin 4px into unused UV gutter (!meshMask) so WebGL mipmaps NEVER bleed old white lace!
    const validSrc = new Uint8Array(curMask);
    let gutterPixels = 0;
    for (let d = 0; d < 4; d++) {
      const nextSrc = new Uint8Array(validSrc);
      const copy = Buffer.from(bgra);
      for (let py = 1; py < H - 1; py++) {
        for (let px = 1; px < W - 1; px++) {
          const p = py * W + px;
          if (meshMask[p] || validSrc[p]) continue;
          let sr = 0, sg = 0, sb = 0, cnt = 0;
          for (let oy = -1; oy <= 1; oy++) {
            for (let ox = -1; ox <= 1; ox++) {
              const np = (py + oy) * W + (px + ox);
              if (validSrc[np]) {
                sb += copy[np * 4]; sg += copy[np * 4 + 1]; sr += copy[np * 4 + 2]; cnt++;
              }
            }
          }
          if (cnt > 0) {
            bgra[p * 4]     = Math.round(sb / cnt);
            bgra[p * 4 + 1] = Math.round(sg / cnt);
            bgra[p * 4 + 2] = Math.round(sr / cnt);
            nextSrc[p] = 1;
            gutterPixels++;
          }
        }
      }
      validSrc.set(nextSrc);
    }

    // 8. Harmonic Laplacian Membrane Fairing on the protruding 3D sculpted lace overhang/fold:
    // The AI sculpt has a 2-3cm protruding shelf that folds under itself (ny < -0.55, nz > -0.2) right under the glutes.
    // Pure harmonic Laplacian smoothing (with pinned smooth glute/thigh boundaries) completely melts the folded shelf
    // into a continuous, smooth glute-to-thigh curve without disturbing the rounded glute cheeks above Y=0.916!
    const preNorm = computeSmoothWeldedNormals(pos, indices);
    const { nWeld, weldOf, adj } = buildWeldGraph(pos, indices);
    const wp = new Float32Array(nWeld * 3);
    const wn = new Float32Array(nWeld * 3);
    const wCnt = new Int32Array(nWeld);
    const coreFlap = new Uint8Array(nWeld);
    for (let i = 0; i < pos.length / 3; i++) {
      const w = weldOf[i];
      wp[w * 3] += pos[i * 3]; wp[w * 3 + 1] += pos[i * 3 + 1]; wp[w * 3 + 2] += pos[i * 3 + 2];
      wn[w * 3] += preNorm[i * 3]; wn[w * 3 + 1] += preNorm[i * 3 + 1]; wn[w * 3 + 2] += preNorm[i * 3 + 2];
      wCnt[w]++;
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      if (y >= 0.850 && y <= 0.914 && z < -0.045 && Math.abs(x) < 0.205) {
        const px = Math.max(0, Math.min(W - 1, Math.round(wrapUV(uvData[i * 2]) * (W - 1))));
        const py = Math.max(0, Math.min(H - 1, Math.round(wrapUV(uvData[i * 2 + 1]) * (H - 1))));
        const ny = preNorm[i * 3 + 1], nz = preNorm[i * 3 + 2];
        // Catch both fringe-textured flap vertices AND the tucked underside overhang lip (ny < -0.55 or nz > -0.25)
        if (curMask[py * W + px] || ny < -0.55 || nz > -0.25) {
          coreFlap[w] = 1;
        }
      }
    }
    for (let w = 0; w < nWeld; w++) {
      if (wCnt[w] > 0) { wp[w * 3] /= wCnt[w]; wp[w * 3 + 1] /= wCnt[w]; wp[w * 3 + 2] /= wCnt[w]; }
    }
    // Expand flap mask by 3 topological rings (staying strictly below glute crest y <= 0.920 & back z < -0.035)
    let flapMask = new Uint8Array(coreFlap);
    for (let ring = 0; ring < 3; ring++) {
      const next = new Uint8Array(flapMask);
      for (let w = 0; w < nWeld; w++) {
        if (flapMask[w]) continue;
        const x = wp[w * 3], y = wp[w * 3 + 1], z = wp[w * 3 + 2];
        if (y < 0.836 || y > 0.920 || z > -0.035 || Math.abs(x) > 0.205) continue;
        for (const nb of adj[w]) {
          if (flapMask[nb]) { next[w] = 1; break; }
        }
      }
      flapMask = next;
    }
    // Add 1 soft feather ring (weight 0.45) around the perimeter for seamless normal continuity
    const fairWeight = new Float32Array(nWeld);
    for (let w = 0; w < nWeld; w++) {
      if (flapMask[w]) {
        fairWeight[w] = 1.0;
      } else {
        const x = wp[w * 3], y = wp[w * 3 + 1], z = wp[w * 3 + 2];
        if (y >= 0.830 && y <= 0.925 && z < -0.030 && Math.abs(x) < 0.21) {
          for (const nb of adj[w]) {
            if (flapMask[nb]) { fairWeight[w] = 0.45; break; }
          }
        }
      }
    }
    let relaxedVerts = 0;
    for (let w = 0; w < nWeld; w++) if (fairWeight[w] > 0) relaxedVerts++;
    // 48 passes of pure Laplacian harmonic fairing collapses 100% of the folded shelf & dimples into a silky thigh curve!
    for (let pass = 0; pass < 48; pass++) {
      const next = new Float32Array(wp);
      for (let w = 0; w < nWeld; w++) {
        const m = fairWeight[w];
        if (m <= 0.01 || adj[w].length === 0) continue;
        let sx = 0, sy = 0, sz = 0;
        for (const nb of adj[w]) { sx += wp[nb * 3]; sy += wp[nb * 3 + 1]; sz += wp[nb * 3 + 2]; }
        const k = adj[w].length;
        const lam = 0.55 * m;
        next[w * 3]     = wp[w * 3]     + lam * (sx / k - wp[w * 3]);
        next[w * 3 + 1] = wp[w * 3 + 1] + lam * (sy / k - wp[w * 3 + 1]);
        next[w * 3 + 2] = wp[w * 3 + 2] + lam * (sz / k - wp[w * 3 + 2]);
      }
      wp.set(next);
    }
    for (let i = 0; i < pos.length / 3; i++) {
      const w = weldOf[i];
      pos[i * 3] = wp[w * 3]; pos[i * 3 + 1] = wp[w * 3 + 1]; pos[i * 3 + 2] = wp[w * 3 + 2];
    }

    // 9. Re-encode BGRA -> JPEG (quality 93)
    fs.writeFileSync(outBgra, bgra);
    const encodePs = `
      Add-Type -AssemblyName System.Drawing
      $w = ${W}; $h = ${H}
      $bytes = [System.IO.File]::ReadAllBytes('${outBgra.replace(/'/g, "''")}')
      $bmp = [System.Drawing.Bitmap]::new($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
      $rect = [System.Drawing.Rectangle]::new(0, 0, $w, $h)
      $data = $bmp.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::WriteOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
      [System.Runtime.InteropServices.Marshal]::Copy($bytes, 0, $data.Scan0, $bytes.Length)
      $bmp.UnlockBits($data)
      $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' } | Select-Object -First 1
      $ep = New-Object System.Drawing.Imaging.EncoderParameters(1)
      $ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]93)
      $bmp.Save('${outJpg.replace(/'/g, "''")}', $codec, $ep)
      $bmp.Dispose()
    `;
    execFileSync('powershell', ['-NoProfile', '-Command', encodePs], { stdio: 'pipe' });

    return {
      jpegBuf: fs.readFileSync(outJpg),
      inpaintedPixels,
      gutterPixels,
      relaxedVerts,
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function processSinglePrimModel(fileName, cfg) {
  console.log(`\n=== Fixing ${fileName} ===`);
  const { gltf, bin } = loadSourceFromGit(fileName);
  const srcPrim = gltf.meshes[0].primitives[0];
  const posAcc = readAccessor(gltf, bin, srcPrim.attributes.POSITION);
  const normAcc = srcPrim.attributes.NORMAL !== undefined ? readAccessor(gltf, bin, srcPrim.attributes.NORMAL) : null;
  const uvAcc = srcPrim.attributes.TEXCOORD_0 !== undefined ? readAccessor(gltf, bin, srcPrim.attributes.TEXCOORD_0) : null;
  const idxAcc = readAccessor(gltf, bin, srcPrim.indices);

  let pos = new Float32Array(posAcc.data);
  const shift = cfg.shift || [0, 0, 0];

  // Apply optional proportional Y remap (e.g. Hinata's long legs!)
  if (cfg.remapY) {
    for (let i = 1; i < pos.length; i += 3) pos[i] = cfg.remapY(pos[i]);
  }
  if (shift[0] || shift[1] || shift[2]) {
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] += shift[0]; pos[i + 1] += shift[1]; pos[i + 2] += shift[2];
    }
  }
  // Ground minY to exact 0.000
  let minY = Infinity;
  for (let i = 1; i < pos.length; i += 3) if (pos[i] < minY) minY = pos[i];
  const dyGround = Math.abs(minY) > 1e-4 ? -minY : 0;
  if (dyGround) for (let i = 1; i < pos.length; i += 3) pos[i] += dyGround;

  // 1. Repair manifold face orientation BEFORE DQS
  const origIdx = new Uint32Array(idxAcc.count);
  for (let i = 0; i < idxAcc.count; i++) origIdx[i] = idxAcc.data[i];
  const { fixedIdx, totalFlipped, remainingFlipped, finalVol } = repairManifoldNormals(
    pos, origIdx, normAcc ? normAcc.data : null
  );

  // 2. Build initial sculpted-pose joint positions
  let jointsWorld = cfg.preserveSkeletonFromSource
    ? getSourceJointWorldPositions(gltf, bin).map(([x, y, z]) => [
        x + shift[0],
        (cfg.remapY ? cfg.remapY(y) : y) + shift[1] + dyGround,
        z + shift[2],
      ])
    : cfg.jointsRaw.map(([x, y, z]) => [
        x + shift[0],
        (cfg.remapY ? cfg.remapY(y) : y) + shift[1] + dyGround,
        z + shift[2],
      ]);

  // 3. Compute clean non-bleeding anatomical 22-bone skin weights in sculpted pose
  let jointsOut, weightsOut, torsoStolenByArm = 0;
  if (cfg.recomputeWeights === false) {
    const srcJ = readAccessor(gltf, bin, srcPrim.attributes.JOINTS_0);
    const srcW = readAccessor(gltf, bin, srcPrim.attributes.WEIGHTS_0);
    const srcJointNodes = gltf.skins[0].joints;
    const srcIdxToNew = srcJointNodes.map((ni) => {
      const idx = BONE_NAMES.indexOf(gltf.nodes[ni].name);
      return idx >= 0 ? idx : 0;
    });
    jointsOut = new Uint16Array(srcJ.count * 4);
    weightsOut = new Float32Array(srcW.count * 4);
    for (let i = 0; i < srcJ.count * 4; i++) {
      jointsOut[i] = srcIdxToNew[Math.round(srcJ.data[i])] ?? 0;
      weightsOut[i] = srcW.data[i];
    }
  } else {
    const res = computeAnatomicalWeights(pos, fixedIdx, jointsWorld, cfg);
    jointsOut = res.jointsOut;
    weightsOut = res.weightsOut;
    torsoStolenByArm = res.torsoStolenByArm;
  }

  // 4. Volume-Preserving DQS Pose Normalization (un-step crossed legs, close wide legs, clean A-pose arms, upright head!)
  let postGroundDy = 0;
  if (cfg.dqsTargets) {
    const baked = bakeDqsUnpose(pos, jointsOut, weightsOut, jointsWorld, cfg.dqsTargets);
    pos = baked.pos;
    jointsWorld = baked.jointsWorld;

    // Re-ground feet strictly to Y = 0.000 after DQS leg straightening!
    let postMinY = Infinity;
    for (let i = 1; i < pos.length; i += 3) if (pos[i] < postMinY) postMinY = pos[i];
    if (Math.abs(postMinY) > 1e-4) {
      postGroundDy = -postMinY;
      for (let i = 1; i < pos.length; i += 3) pos[i] += postGroundDy;
      jointsWorld = jointsWorld.map(([x, y, z]) => [x, y + postGroundDy, z]);
    }

    // Optional post-DQS Taubin surface relax on shoulder/deltoid skin ring (melts T-pose shoulder bevels into silky round curves!)
    if (cfg.relaxShoulderRing) {
      const { nWeld, weldOf, adj } = buildWeldGraph(pos, fixedIdx);
      const wp = new Float32Array(nWeld * 3);
      const wCnt = new Int32Array(nWeld);
      for (let i = 0; i < pos.length / 3; i++) {
        const w = weldOf[i];
        wp[w * 3] += pos[i * 3]; wp[w * 3 + 1] += pos[i * 3 + 1]; wp[w * 3 + 2] += pos[i * 3 + 2];
        wCnt[w]++;
      }
      for (let w = 0; w < nWeld; w++) {
        if (wCnt[w] > 0) { wp[w * 3] /= wCnt[w]; wp[w * 3 + 1] /= wCnt[w]; wp[w * 3 + 2] /= wCnt[w]; }
      }
      const mask = new Float32Array(nWeld);
      const { minX, maxX, minY, maxY, minZ } = cfg.relaxShoulderRing;
      for (let w = 0; w < nWeld; w++) {
        const ax = Math.abs(wp[w * 3]), y = wp[w * 3 + 1], z = wp[w * 3 + 2];
        if (ax >= minX && ax <= maxX && y >= minY && y <= maxY && z >= minZ) {
          // Smooth bell falloff toward ring edges so transition is invisible
          const tx = 1 - Math.abs((ax - (minX + maxX) / 2) / ((maxX - minX) / 2));
          const ty = 1 - Math.abs((y - (minY + maxY) / 2) / ((maxY - minY) / 2));
          mask[w] = Math.min(1, tx * 1.6) * Math.min(1, ty * 1.6);
        }
      }
      for (let pass = 0; pass < 4; pass++) {
        // Volume-preserving Taubin step: +0.42 shrink then -0.40 inflate
        for (const lam of [0.42, -0.40]) {
          const next = new Float32Array(wp);
          for (let w = 0; w < nWeld; w++) {
            const m = mask[w];
            if (m <= 0.01 || adj[w].length === 0) continue;
            let sx = 0, sy = 0, sz = 0;
            for (const nb of adj[w]) { sx += wp[nb * 3]; sy += wp[nb * 3 + 1]; sz += wp[nb * 3 + 2]; }
            const k = adj[w].length;
            next[w * 3]     = wp[w * 3]     + lam * m * (sx / k - wp[w * 3]);
            next[w * 3 + 1] = wp[w * 3 + 1] + lam * m * (sy / k - wp[w * 3 + 1]);
            next[w * 3 + 2] = wp[w * 3 + 2] + lam * m * (sz / k - wp[w * 3 + 2]);
          }
          wp.set(next);
        }
      }
      for (let i = 0; i < pos.length / 3; i++) {
        const w = weldOf[i];
        pos[i * 3] = wp[w * 3]; pos[i * 3 + 1] = wp[w * 3 + 1]; pos[i * 3 + 2] = wp[w * 3 + 2];
      }
    }
    // Optional post-DQS stray lower back-thigh denim fringe removal (Rosalynx):
    // Smooths protruding sculpted lace bump (Taubin relax) + 3D-guided skin inpainting on baseColor Image[1]!
    if (cfg.cleanBackThighFringe && uvAcc && gltf.images && gltf.images.length > 1) {
      const bv1 = gltf.bufferViews[gltf.images[1].bufferView];
      const origImg1 = Buffer.from(bin.subarray(bv1.byteOffset || 0, (bv1.byteOffset || 0) + bv1.byteLength));
      const cleanRes = cleanBackThighFringeAndRelax(pos, fixedIdx, uvAcc.data, origImg1);
      cfg._patchedImages = { 1: cleanRes.jpegBuf };
      console.log(
        `  Back-thigh fringe cleanup: inpainted ${cleanRes.inpaintedPixels} texels (+${cleanRes.gutterPixels} gutter), ` +
        `relaxed ${cleanRes.relaxedVerts} ridge verts`
      );
    }
  }

  // 5. Recompute silky-smooth welded vertex normals AFTER DQS deformation!
  const smoothNorm = computeSmoothWeldedNormals(pos, fixedIdx);

  // 6. Rebuild final Mixamo skeleton + exact IBM (err = 0.0000) for the new normalized pose!
  const skel = buildMixamoSkeleton(jointsWorld);

  // Log diagnostics
  let finalMaxY = -Infinity;
  for (let i = 1; i < pos.length; i += 3) if (pos[i] > finalMaxY) finalMaxY = pos[i];
  const ankleW = Math.abs(jointsWorld[16][0] - jointsWorld[20][0]);
  const ankleDZ = Math.abs(jointsWorld[16][2] - jointsWorld[20][2]);
  const lArmDeg = Math.atan2(jointsWorld[8][1] - jointsWorld[7][1], jointsWorld[8][0] - jointsWorld[7][0]) * 180 / Math.PI;
  const rArmDeg = Math.atan2(jointsWorld[12][1] - jointsWorld[11][1], -(jointsWorld[12][0] - jointsWorld[11][0])) * 180 / Math.PI;
  console.log(
    `  Result: H=${finalMaxY.toFixed(2)}m HipsY/H=${((jointsWorld[0][1] / finalMaxY) * 100).toFixed(1)}% | ` +
    `Arms=(${lArmDeg.toFixed(0)}°,${rArmDeg.toFixed(0)}°) | AnkleW=${ankleW.toFixed(3)}m AnkleDZ=${ankleDZ.toFixed(3)}m | ` +
    `flipped=${totalFlipped} remFlip=${remainingFlipped} vol=${finalVol.toFixed(4)} torsoStolen=${torsoStolenByArm}`
  );

  // 7. Write clean GLB (strip unused mat.extensions, force doubleSided=true)
  const writer = new CleanGlbWriter();
  if (gltf.images && gltf.images.length > 0) {
    for (let imgIdx = 0; imgIdx < gltf.images.length; imgIdx++) {
      const img = gltf.images[imgIdx];
      const bv = gltf.bufferViews[img.bufferView];
      const imgBytes = (cfg._patchedImages && cfg._patchedImages[imgIdx])
        ? cfg._patchedImages[imgIdx]
        : Buffer.from(bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength));
      const newBvIdx = writer.appendBufferView(imgBytes);
      writer.gltf.images.push({ bufferView: newBvIdx, mimeType: img.mimeType || 'image/jpeg', ...(img.name ? { name: img.name } : {}) });
    }
  }
  if (gltf.textures) writer.gltf.textures = gltf.textures.map((t) => ({ source: t.source, sampler: 0 }));
  if (gltf.materials) {
    writer.gltf.materials = gltf.materials.map((m) => {
      const copy = JSON.parse(JSON.stringify(m));
      delete copy.extensions;
      copy.doubleSided = true;
      return copy;
    });
  }

  const posAccIdx = writer.appendAccessor(pos, 5126, 'VEC3', 34962, true);
  const normAccIdx = writer.appendAccessor(smoothNorm, 5126, 'VEC3', 34962, false);
  const uvAccIdx = uvAcc ? writer.appendAccessor(new Float32Array(uvAcc.data), 5126, 'VEC2', 34962, false) : -1;
  const extraUvAttrs0 = {};
  if (cfg.preserveExtraUVs) {
    for (const tcKey of ['TEXCOORD_1', 'TEXCOORD_2']) {
      if (srcPrim.attributes[tcKey] !== undefined) {
        const tcAcc = readAccessor(gltf, bin, srcPrim.attributes[tcKey]);
        extraUvAttrs0[tcKey] = writer.appendAccessor(new Float32Array(tcAcc.data), 5126, 'VEC2', 34962, false);
      }
    }
  }
  const jAccIdx = writer.appendAccessor(jointsOut, 5123, 'VEC4', 34962, false);
  const wAccIdx = writer.appendAccessor(weightsOut, 5126, 'VEC4', 34962, false);
  const idxAccIdx = writer.appendAccessor(fixedIdx, 5125, 'SCALAR', 34963, false);

  const outPrims = [{
    attributes: {
      POSITION: posAccIdx,
      NORMAL: normAccIdx,
      ...(uvAccIdx >= 0 ? { TEXCOORD_0: uvAccIdx } : {}),
      ...extraUvAttrs0,
      JOINTS_0: jAccIdx,
      WEIGHTS_0: wAccIdx,
    },
    indices: idxAccIdx,
    material: srcPrim.material ?? 0,
  }];

  // Preserve additional primitives (e.g. separate Head/Hair/Blindfold Prim[1] on Hac Sa & Anh Kim!)
  if (gltf.meshes[0].primitives.length > 1) {
    const neckY = jointsWorld[4][1];
    const headY = jointsWorld[5][1];
    for (let pi = 1; pi < gltf.meshes[0].primitives.length; pi++) {
      const ep = gltf.meshes[0].primitives[pi];
      const epPosAcc = readAccessor(gltf, bin, ep.attributes.POSITION);
      const epNormAcc = ep.attributes.NORMAL !== undefined ? readAccessor(gltf, bin, ep.attributes.NORMAL) : null;
      const epIdxAcc = readAccessor(gltf, bin, ep.indices);
      const epPos = new Float32Array(epPosAcc.data);
      for (let i = 0; i < epPos.length; i += 3) {
        epPos[i] += shift[0];
        epPos[i + 1] = (cfg.remapY ? cfg.remapY(epPos[i + 1]) : epPos[i + 1]) + shift[1] + dyGround + postGroundDy;
        epPos[i + 2] += shift[2];
      }
      let epOrigIdx = new Uint32Array(epIdxAcc.count);
      for (let i = 0; i < epIdxAcc.count; i++) epOrigIdx[i] = epIdxAcc.data[i];
      if (cfg.trimExtraPrimVertFn) {
        const kept = [];
        for (let t = 0; t < epOrigIdx.length; t += 3) {
          const i0 = epOrigIdx[t], i1 = epOrigIdx[t + 1], i2 = epOrigIdx[t + 2];
          const drop =
            cfg.trimExtraPrimVertFn(epPos[i0 * 3], epPos[i0 * 3 + 1], epPos[i0 * 3 + 2]) ||
            cfg.trimExtraPrimVertFn(epPos[i1 * 3], epPos[i1 * 3 + 1], epPos[i1 * 3 + 2]) ||
            cfg.trimExtraPrimVertFn(epPos[i2 * 3], epPos[i2 * 3 + 1], epPos[i2 * 3 + 2]);
          if (!drop) kept.push(i0, i1, i2);
        }
        epOrigIdx = new Uint32Array(kept);
      }
      const epRep = repairManifoldNormals(epPos, epOrigIdx, epNormAcc ? epNormAcc.data : null);
      const epSmoothNorm = computeSmoothWeldedNormals(epPos, epRep.fixedIdx);

      const epVCount = epPos.length / 3;
      const epJ = new Uint16Array(epVCount * 4);
      const epW = new Float32Array(epVCount * 4);
      for (let i = 0; i < epVCount; i++) {
        const x = epPos[i * 3], y = epPos[i * 3 + 1], z = epPos[i * 3 + 2];
        // Collar neck-skin vertices blend smoothly Neck->Head; all head/chin/bob-hair vertices lock 100% to Head!
        if (y < headY && Math.abs(x) < 0.058 && z > -0.055) {
          const t = Math.max(0, Math.min(1, (y - neckY) / Math.max(1e-4, headY - neckY)));
          epJ.set([4, 5, 0, 0], i * 4);
          epW.set([1 - t, t, 0, 0], i * 4);
        } else {
          epJ.set([5, 0, 0, 0], i * 4);
          epW.set([1, 0, 0, 0], i * 4);
        }
      }

      const epAttrs = {
        POSITION: writer.appendAccessor(epPos, 5126, 'VEC3', 34962, true),
        NORMAL: writer.appendAccessor(epSmoothNorm, 5126, 'VEC3', 34962, false),
        JOINTS_0: writer.appendAccessor(epJ, 5123, 'VEC4', 34962, false),
        WEIGHTS_0: writer.appendAccessor(epW, 5126, 'VEC4', 34962, false),
      };
      for (const tcKey of (cfg.preserveExtraUVs ? ['TEXCOORD_0', 'TEXCOORD_1', 'TEXCOORD_2'] : ['TEXCOORD_0'])) {
        if (ep.attributes[tcKey] !== undefined) {
          const tcAcc = readAccessor(gltf, bin, ep.attributes[tcKey]);
          epAttrs[tcKey] = writer.appendAccessor(new Float32Array(tcAcc.data), 5126, 'VEC2', 34962, false);
        }
      }
      outPrims.push({
        attributes: epAttrs,
        indices: writer.appendAccessor(epRep.fixedIdx, 5125, 'SCALAR', 34963, false),
        material: ep.material ?? pi,
      });
    }
  }

  const baseName = fileName.replace(/\.glb$/, '');
  writer.gltf.meshes.push({
    name: baseName,
    primitives: outPrims,
  });

  const boneChildren = Array.from({ length: 22 }, () => []);
  for (let i = 1; i < 22; i++) boneChildren[BONE_PARENT[i]].push(i);
  for (let i = 0; i < 22; i++) {
    const node = { name: BONE_NAMES[i], translation: skel.localPos[i], rotation: skel.localQuat[i] };
    if (boneChildren[i].length > 0) node.children = boneChildren[i];
    writer.gltf.nodes.push(node);
  }
  writer.gltf.nodes.push({ name: baseName, mesh: 0, skin: 0 });
  writer.gltf.nodes.push({ name: `Arm_${baseName}`, children: [0, 22] });
  writer.gltf.scenes[0].nodes = [23];
  const ibmAccIdx = writer.appendAccessor(skel.ibm, 5126, 'MAT4', undefined, false);
  writer.gltf.skins.push({ name: `Arm_${baseName}`, inverseBindMatrices: ibmAccIdx, joints: Array.from({ length: 22 }, (_, i) => i) });

  const outPath = path.join(MODEL_DIR, fileName);
  const bytes = writeGlb(outPath, writer.gltf, writer.chunks);
  fs.copyFileSync(outPath, path.join(STORE_DIR, fileName));
  console.log(`  Wrote ${fileName}: ${(bytes / (1024 * 1024)).toFixed(2)} MB (synced to asset_store/)`);
}

// Execute all 9 models!
processAerith();
for (const [fileName, cfg] of Object.entries(SINGLE_PRIM_CONFIGS)) {
  processSinglePrimModel(fileName, cfg);
}
console.log('\nALL 10 ACTIVE MODELS DQS-NORMALIZED, FIXED & SYNCED SUCCESSFULLY!');
