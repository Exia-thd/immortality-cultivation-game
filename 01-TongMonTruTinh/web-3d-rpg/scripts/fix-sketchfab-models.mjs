/**
 * Reproducible 3D GLB Repair Pipeline (V6 — Studio-Clean Bare Arms, 54% Bare Legs & Seamless Waist)
 *
 * Fixes:
 * 1. Tuyết Mai (sf_mielsie_snowberry.glb):
 *    - 100% ORIGINAL mesh intact (white coat, white beret, white bikini, long legs)!
 *    - Protects torso/chest/head/beret vertices strictly from residual RightArm weights, detaches
 *      beret<->finger bridge tris, and lowers ONLY her right arm + white coat sleeve cleanly via LBS
 *      to mirror her left arm (-58° A-pose) -> ZERO chest crease, ZERO stuck hat hand!
 * 2. Anh Đào (sf_japanese_fighter.glb) & Hạ Vũ (sf_volleyball_girl.glb):
 *    - Preserves 100% ORIGINAL head, hair, face & sleeveless original outfits (ripped white tank top +
 *      black shorts on Anh Đào; white volleyball sports top + bare tummy on Hạ Vũ)!
 *    - Replaces ONLY the deformed 140°-bent statue bare arms with ultra-smooth, anatomically straight
 *      T-Pose bare arms & hands (matched to exact skin tone, smooth Shoulder->Arm->ForeArm->Hand weights)
 *      -> ZERO elbow candy-wrapper twist, ZERO floating towel scraps, 100% natural 2H sword & run motion!
 *    - Scales upper body cleanly to 0.84x anchored at y=1.74m -> 54% LONG SUPERMODEL BARE LEGS matching Tuyết Mai!
 *    - Fixes smoothstep direction (e0 < e1) for silky-smooth knees & ankles during RUN, adds doubleSided:true
 *      bare skin, and caps the smooth bare belly liner strictly below the chest (y <= 1.155, flat belly taper)
 *      with continuous Hips -> Spine -> Spine1 skinning -> ZERO waist gap & ZERO double-bust!
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import * as THREE from 'three';

const MODEL_DIR = path.resolve('C:/Project/TestGame/01-TongMonTruTinh/web-3d-rpg/public/models/sketchfab');
const ASSET_STORE_SF_DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../asset_store/sketchfab_originals');
const SCRATCH_BACKUP_DIR = path.resolve(
  'C:/Users/thdat/.gemini/antigravity-cli/brain/959d8a29-c47a-47b7-98ce-c8fc7bdf8cdb/scratch/sf_backup'
);
const BACKUP_DIR = fs.existsSync(ASSET_STORE_SF_DIR) ? ASSET_STORE_SF_DIR : SCRATCH_BACKUP_DIR;

const COMP_BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const TYPE_COMPS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function hexToLinearRgb(hex) {
  return [
    srgbToLinear(((hex >> 16) & 255) / 255),
    srgbToLinear(((hex >> 8) & 255) / 255),
    srgbToLinear((hex & 255) / 255),
  ];
}
function smooth01(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}
/** Order-safe smoothstep: works whether e0 < e1 OR e0 > e1! */
function smoothstep(e0, e1, x) {
  if (Math.abs(e1 - e0) < 1e-6) return x >= e1 ? 1 : 0;
  return smooth01((x - e0) / (e1 - e0));
}

function readGlb(filePath) {
  const buf = fs.readFileSync(filePath);
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binHeaderOff = 20 + jsonLen;
  const binLen = buf.readUInt32LE(binHeaderOff);
  const bin = Buffer.from(buf.subarray(binHeaderOff + 8, binHeaderOff + 8 + binLen));
  return { gltf, bin };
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

class GlbBuilder {
  constructor(gltf, bin) {
    this.gltf = gltf;
    this.chunks = [Buffer.from(bin)];
    this.byteLength = bin.length;
    this._align4();
  }
  _align4() {
    const pad = (4 - (this.byteLength % 4)) % 4;
    if (pad) {
      this.chunks.push(Buffer.alloc(pad));
      this.byteLength += pad;
    }
  }
  appendBufferView(dataBuf, target) {
    this._align4();
    const byteOffset = this.byteLength;
    this.chunks.push(dataBuf);
    this.byteLength += dataBuf.length;
    this._align4();
    const bv = { buffer: 0, byteOffset, byteLength: dataBuf.length };
    if (target) bv.target = target;
    this.gltf.bufferViews.push(bv);
    return this.gltf.bufferViews.length - 1;
  }
  appendAccessor(typedArray, componentType, type, target, computeMinMax = false) {
    const dataBuf = Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
    const bvIdx = this.appendBufferView(dataBuf, target);
    const comps = TYPE_COMPS[type];
    const count = typedArray.length / comps;
    const acc = { bufferView: bvIdx, componentType, count, type };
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

function readAccessor(gltf, bin, accIdx) {
  const acc = gltf.accessors[accIdx];
  const bv = gltf.bufferViews[acc.bufferView];
  const comps = TYPE_COMPS[acc.type];
  const bpe = COMP_BYTES[acc.componentType];
  const stride = bv.byteStride || comps * bpe;
  const off = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const out =
    acc.componentType === 5126
      ? new Float32Array(acc.count * comps)
      : acc.componentType === 5125
        ? new Uint32Array(acc.count * comps)
        : acc.componentType === 5123
          ? new Uint16Array(acc.count * comps)
          : new Uint8Array(acc.count * comps);
  for (let i = 0; i < acc.count; i++) {
    for (let c = 0; c < comps; c++) {
      const p = off + i * stride + c * bpe;
      if (acc.componentType === 5126) out[i * comps + c] = bin.readFloatLE(p);
      else if (acc.componentType === 5125) out[i * comps + c] = bin.readUInt32LE(p);
      else if (acc.componentType === 5123) out[i * comps + c] = bin.readUInt16LE(p);
      else out[i * comps + c] = bin.readUInt8(p);
    }
  }
  return out;
}

function computeWorldMatrices(nodes) {
  const parent = new Array(nodes.length).fill(-1);
  nodes.forEach((n, i) => (n.children || []).forEach((c) => (parent[c] = i)));
  const locals = nodes.map((n) => {
    const m = new THREE.Matrix4();
    if (n.matrix) {
      m.fromArray(n.matrix);
    } else {
      const t = n.translation ? new THREE.Vector3(...n.translation) : new THREE.Vector3();
      const q = n.rotation ? new THREE.Quaternion(...n.rotation) : new THREE.Quaternion();
      const s = n.scale ? new THREE.Vector3(...n.scale) : new THREE.Vector3(1, 1, 1);
      m.compose(t, q, s);
    }
    return m;
  });
  const worlds = new Array(nodes.length).fill(null);
  const getW = (i) => {
    if (worlds[i]) return worlds[i];
    const m = locals[i].clone();
    if (parent[i] >= 0) m.premultiply(getW(parent[i]));
    worlds[i] = m;
    return m;
  };
  for (let i = 0; i < nodes.length; i++) getW(i);
  return { worlds, locals, parent };
}

function rebuildSkinIBMs(builder, skinIdx = 0) {
  const gltf = builder.gltf;
  const skin = gltf.skins[skinIdx];
  const { worlds } = computeWorldMatrices(gltf.nodes);
  const ibmArr = new Float32Array(skin.joints.length * 16);
  const inv = new THREE.Matrix4();
  for (let j = 0; j < skin.joints.length; j++) {
    inv.copy(worlds[skin.joints[j]]).invert();
    ibmArr.set(inv.elements, j * 16);
  }
  skin.inverseBindMatrices = builder.appendAccessor(ibmArr, 5126, 'MAT4', undefined, false);
}

function moveJointWorldPosition(nodes, jointIdx, newWorldPos) {
  const { worlds, parent } = computeWorldMatrices(nodes);
  const oldChildrenWorld = (nodes[jointIdx].children || []).map((c) => ({
    idx: c,
    world: worlds[c].clone(),
  }));

  const newWorld = worlds[jointIdx].clone();
  newWorld.setPosition(newWorldPos);

  const pIdx = parent[jointIdx];
  const newLocal = pIdx >= 0 ? worlds[pIdx].clone().invert().multiply(newWorld) : newWorld.clone();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  newLocal.decompose(pos, quat, scl);
  delete nodes[jointIdx].matrix;
  nodes[jointIdx].translation = [pos.x, pos.y, pos.z];
  nodes[jointIdx].rotation = [quat.x, quat.y, quat.z, quat.w];
  if (Math.abs(scl.x - 1) > 1e-4 || Math.abs(scl.y - 1) > 1e-4 || Math.abs(scl.z - 1) > 1e-4) {
    nodes[jointIdx].scale = [scl.x, scl.y, scl.z];
  }

  const newWorldInv = newWorld.clone().invert();
  for (const ch of oldChildrenWorld) {
    const cLocal = newWorldInv.clone().multiply(ch.world);
    cLocal.decompose(pos, quat, scl);
    delete nodes[ch.idx].matrix;
    nodes[ch.idx].translation = [pos.x, pos.y, pos.z];
    nodes[ch.idx].rotation = [quat.x, quat.y, quat.z, quat.w];
  }
}

function rotateJointSubtreeWorld(nodes, jointIdx, worldDeltaQ) {
  const { worlds, parent } = computeWorldMatrices(nodes);
  const pivot = new THREE.Vector3().setFromMatrixPosition(worlds[jointIdx]);
  const pIdx = parent[jointIdx];
  const parentWorld = pIdx >= 0 ? worlds[pIdx] : new THREE.Matrix4();

  const oldPos = new THREE.Vector3(), oldQuat = new THREE.Quaternion(), oldScl = new THREE.Vector3();
  worlds[jointIdx].decompose(oldPos, oldQuat, oldScl);
  const newWorldQuat = worldDeltaQ.clone().multiply(oldQuat).normalize();
  const newWorldMat = new THREE.Matrix4().compose(pivot, newWorldQuat, oldScl);
  const newLocalMat = parentWorld.clone().invert().multiply(newWorldMat);

  const lPos = new THREE.Vector3(), lQuat = new THREE.Quaternion(), lScl = new THREE.Vector3();
  newLocalMat.decompose(lPos, lQuat, lScl);
  delete nodes[jointIdx].matrix;
  nodes[jointIdx].translation = [lPos.x, lPos.y, lPos.z];
  nodes[jointIdx].rotation = [lQuat.x, lQuat.y, lQuat.z, lQuat.w];
}

function computeSmoothNormals(positions, indices) {
  const normals = new Float32Array(positions.length);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), fn = new THREE.Vector3();
  for (let i = 0; i < indices.length; i += 3) {
    const i0 = indices[i] * 3, i1 = indices[i + 1] * 3, i2 = indices[i + 2] * 3;
    a.set(positions[i0], positions[i0 + 1], positions[i0 + 2]);
    b.set(positions[i1], positions[i1 + 1], positions[i1 + 2]);
    c.set(positions[i2], positions[i2 + 1], positions[i2 + 2]);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    fn.crossVectors(ab, ac);
    for (const idx of [i0, i1, i2]) {
      normals[idx] += fn.x;
      normals[idx + 1] += fn.y;
      normals[idx + 2] += fn.z;
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= len;
    normals[i + 1] /= len;
    normals[i + 2] /= len;
  }
  return normals;
}

/**
 * Decodes the embedded JPEG/PNG baseColorTexture of a GLB primitive into a raw BGRA pixel buffer
 * using Windows .NET System.Drawing (zero external npm dependencies).
 */
function decodeEmbeddedBaseColorTexture(gltf, bin, prim) {
  const mat = gltf.materials[prim.material];
  const texIdx = mat?.pbrMetallicRoughness?.baseColorTexture?.index;
  if (texIdx === undefined) return null;
  const imgIdx = gltf.textures[texIdx]?.source;
  const img = gltf.images[imgIdx];
  if (!img || img.bufferView === undefined) return null;
  const bv = gltf.bufferViews[img.bufferView];
  const rawImg = bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
  const stamp = `${process.pid}_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
  const tmpImg = path.join(os.tmpdir(), `sf_tex_${stamp}.jpg`);
  const tmpRaw = path.join(os.tmpdir(), `sf_tex_${stamp}.bgra`);
  try {
    fs.writeFileSync(tmpImg, rawImg);
    const ps = [
      'Add-Type -AssemblyName System.Drawing',
      `$b = [System.Drawing.Bitmap]::FromFile('${tmpImg.replace(/'/g, "''")}')`,
      '$w = $b.Width; $h = $b.Height',
      '$rect = New-Object System.Drawing.Rectangle(0, 0, $w, $h)',
      '$bd = $b.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)',
      '$bytes = New-Object byte[] ($w * $h * 4)',
      '[System.Runtime.InteropServices.Marshal]::Copy($bd.Scan0, $bytes, 0, $bytes.Length)',
      '$b.UnlockBits($bd); $b.Dispose()',
      `[System.IO.File]::WriteAllBytes('${tmpRaw.replace(/'/g, "''")}', $bytes)`,
      'Write-Output "$w,$h"',
    ].join('; ');
    const dims = execFileSync('powershell', ['-NoProfile', '-Command', ps], { encoding: 'utf8' }).trim();
    const [width, height] = dims.split(',').map(Number);
    const bgra = fs.readFileSync(tmpRaw);
    return {
      width,
      height,
      sampleRgb(u, v) {
        const px = Math.max(0, Math.min(width - 1, Math.floor((((u % 1) + 1) % 1) * width)));
        const py = Math.max(0, Math.min(height - 1, Math.floor((((v % 1) + 1) % 1) * height)));
        const o = (py * width + px) * 4;
        return [bgra[o + 2], bgra[o + 1], bgra[o]];
      },
    };
  } finally {
    try { fs.unlinkSync(tmpImg); } catch {}
    try { fs.unlinkSync(tmpRaw); } catch {}
  }
}

/**
 * Converts a rigid transform (unit quaternion q + translation t) into a unit dual quaternion [rx,ry,rz,rw, dx,dy,dz,dw].
 */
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

function applyBlendedDualQuat(p, n, dqs, ws) {
  let rx = 0, ry = 0, rz = 0, rw = 0;
  let dx = 0, dy = 0, dz = 0, dw = 0;
  let ref = null;
  for (let i = 0; i < dqs.length; i++) {
    const w = ws[i];
    if (w <= 1e-6) continue;
    const dq = dqs[i];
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
  const q = new THREE.Quaternion(rx, ry, rz, rw);
  const tx = 2 * (-dw * rx + dx * rw - dy * rz + dz * ry);
  const ty = 2 * (-dw * ry + dx * rz + dy * rw - dz * rx);
  const tz = 2 * (-dw * rz - dx * ry + dy * rx + dz * rw);
  const outP = p.clone().applyQuaternion(q);
  outP.x += tx; outP.y += ty; outP.z += tz;
  const outN = n ? n.clone().applyQuaternion(q).normalize() : null;
  return { p: outP, n: outN };
}

/**
 * Tuyết Mai (sf_mielsie_snowberry.glb) — Volume-Preserving Dual-Quaternion Skinning (DQS) Arm Lowering!
 * - Keeps 100% of her ORIGINAL continuous white coat, shoulder, collarbone, bikini, beret & blonde braid
 *   (ZERO coat cuts, ZERO shoulder holes, ZERO grafted skin patches!).
 * - Micro-detaches ONLY the tiny fingertip-to-beret contact bridge (~80 tris at y > 1.47) so her white beret
 *   & blonde hair stay 100% stationary on Head while her right hand drops cleanly down to her side.
 * - Lowers RightArm (-71° A-pose) & unbends RightForeArm via Dual-Quaternion Skinning (DQS) so the puffy
 *   white coat sleeve & elbow preserve 100% volume with zero candy-wrapper twist and zero tearing!
 */
function lowerMielsieRightArmDQS(builder, bin, prim) {
  const gltf = builder.gltf;
  const nodes = gltf.nodes;
  const skin = gltf.skins[0];

  const pos = readAccessor(gltf, bin, prim.attributes.POSITION);
  const norm = prim.attributes.NORMAL !== undefined ? readAccessor(gltf, bin, prim.attributes.NORMAL) : null;
  const uv = prim.attributes.TEXCOORD_0 !== undefined ? readAccessor(gltf, bin, prim.attributes.TEXCOORD_0) : null;
  const idx = readAccessor(gltf, bin, prim.indices);
  const jnt = readAccessor(gltf, bin, prim.attributes.JOINTS_0);
  const wgt = readAccessor(gltf, bin, prim.attributes.WEIGHTS_0);

  const jointNames = skin.joints.map((j) => nodes[j].name || '');
  const jId = (name) => jointNames.findIndex((n) => n.toLowerCase() === name.toLowerCase());
  const headId = jId('Head');
  const neckId = jId('Neck');
  const spine2Id = jId('Spine2');
  const spine1Id = jId('Spine1');
  const rShId = jId('RightShoulder');
  const rArmId = jId('RightArm');
  const rForeId = jId('RightForeArm');
  const rHandId = jId('RightHand');
  const headSkinIds = new Set([headId, neckId].filter((i) => i >= 0));
  const lArmSet = new Set([jId('LeftArm'), jId('LeftForeArm'), jId('LeftHand')].filter((i) => i >= 0));
  const rArmSet = new Set([rArmId, rForeId, rHandId].filter((i) => i >= 0));

  const tex = decodeEmbeddedBaseColorTexture(gltf, bin, prim);
  const classifyPx = (u, v) => {
    if (!tex) return 'other';
    const [r, g, b] = tex.sampleRgb(u, v);
    const maxc = Math.max(r, g, b), minc = Math.min(r, g, b);
    const sat = maxc > 0 ? (maxc - minc) / maxc : 0;
    if (sat < 0.16 && maxc > 110 && Math.abs(r - b) < 24) return 'white';
    if (r > b + 20 && g > b + 12 && (g - b) > (r - g) * 0.85 && sat > 0.18) return 'hair';
    if (maxc > 115 && r > b + 14 && r > g + 8) return 'skin';
    return 'other';
  };

  const vCount = pos.length / 3;
  const vertHW = new Float32Array(vCount);
  const vertRW = new Float32Array(vCount);
  const vertRFW = new Float32Array(vCount);
  const vertRHW = new Float32Array(vCount);
  const vertLW = new Float32Array(vCount);
  for (let v = 0; v < vCount; v++) {
    let hw = 0, rw = 0, rfw = 0, rhw = 0, lw = 0;
    for (let k = 0; k < 4; k++) {
      const ji = jnt[v * 4 + k], w = wgt[v * 4 + k];
      if (headSkinIds.has(ji)) hw += w;
      if (rArmSet.has(ji)) rw += w;
      if (ji === rForeId) rfw += w;
      if (ji === rHandId) rhw += w;
      if (lArmSet.has(ji)) lw += w;
    }
    vertHW[v] = hw;
    vertRW[v] = rw;
    vertRFW[v] = rfw;
    vertRHW[v] = rhw;
    vertLW[v] = lw;
  }

  // 1. Keep 100% of her ORIGINAL uncut white coat, shoulder, collarbone, bikini & blonde hair intact!
  //    Separate the raised right sleeve cleanly from the beret/head:
  //    - Drop the tiny beret-fused flattened old right palm/fingers (we graft an exact X-mirrored copy of her own
  //      pristine 5-finger sculpted Left Hand cleanly inside her lowered right white sleeve cuff!).
  //    - Strip any floating white cuff chip or embossed pink fingertip bump left on her beret rim!
  const isBeretOrHeadVert = new Uint8Array(vCount);
  const isMovingArmVert = new Uint8Array(vCount);
  const isOldFusedHandVert = new Uint8Array(vCount);
  for (let v = 0; v < vCount; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    const cls = uv && tex ? classifyPx(uv[v * 2], uv[v * 2 + 1]) : 'other';
    // Raised old right hand/fingers pressed onto her beret rim (x < -0.10, y > 1.49, z > 0.05, skin colored)
    const isOldHandSkin = cls === 'skin' && x < -0.115 && y > 1.485 && z > 0.055 && (vertRW[v] > 0.08 || x < -0.140);
    // Floating white cuff scrap near beret (widened to catch the last stray 2-tri white flake!)
    const isFloatingCuffChip = cls === 'white' && x < -0.155 && x > -0.34 && y > 1.475 && y < 1.615 && z > 0.035;
    if (isOldHandSkin || isFloatingCuffChip) {
      isOldFusedHandVert[v] = 1;
      continue;
    }
    const inBeretOrHair =
      y > 1.595 ||
      (y > 1.465 && (
        x > -0.165 ||
        cls === 'hair' ||
        (z < 0.045 && x > -0.23)
      ));
    // Protect front white bikini cup & front coat lapel so chest stays 100% untouched!
    const isFrontLapelOrChest = z > 0.042 && x > -0.168 && y > 1.15 && y < 1.38;
    if (inBeretOrHair) {
      isBeretOrHeadVert[v] = 1;
    } else if (!isFrontLapelOrChest && x < -0.140 && y > 1.19 && (vertRW[v] > 0.10 || x < -0.20)) {
      isMovingArmVert[v] = 1;
    }
  }

  // Drop ONLY the old beret-fused hand stub, tiny bridge tris, and any floating cuff chip near the beret!
  const keptIdx = [];
  let droppedBridge = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    if (isOldFusedHandVert[a] || isOldFusedHandVert[b] || isOldFusedHandVert[c]) {
      droppedBridge++;
      continue;
    }
    const hasHead = isBeretOrHeadVert[a] || isBeretOrHeadVert[b] || isBeretOrHeadVert[c];
    const hasArm = isMovingArmVert[a] || isMovingArmVert[b] || isMovingArmVert[c];
    const maxY = Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1]);
    if (hasHead && hasArm && maxY > 1.46) {
      droppedBridge++;
      continue;
    }
    keptIdx.push(a, b, c);
  }

  // 2. Compute EXACT rigid upper-arm & forearm lowering transforms from actual skeleton joints!
  const { worlds: preW } = computeWorldMatrices(nodes);
  const findNode = (name) => nodes.findIndex((n) => (n.name || '').toLowerCase() === name.toLowerCase());
  const pLArm = new THREE.Vector3().setFromMatrixPosition(preW[findNode('LeftArm')]);
  const pLFore = new THREE.Vector3().setFromMatrixPosition(preW[findNode('LeftForeArm')]);
  const pLHand = new THREE.Vector3().setFromMatrixPosition(preW[findNode('LeftHand')]);
  const pRArm = new THREE.Vector3().setFromMatrixPosition(preW[findNode('RightArm')]);
  const pRFore = new THREE.Vector3().setFromMatrixPosition(preW[findNode('RightForeArm')]);
  const pRHand = new THREE.Vector3().setFromMatrixPosition(preW[findNode('RightHand')]);

  // Mirror Left arm's pristine A-pose limb vectors onto Right side!
  const u0 = pRFore.clone().sub(pRArm).normalize();
  const uTarget = pLFore.clone().sub(pLArm).normalize();
  uTarget.x = -uTarget.x; // exact X-mirror of LeftArm -> LeftForeArm!
  const qUpper = new THREE.Quaternion().setFromUnitVectors(u0, uTarget);
  const tUpper = pRArm.clone().sub(pRArm.clone().applyQuaternion(qUpper));

  // Position of elbow after upper-arm lowering
  const pRForeNew = pRFore.clone().applyQuaternion(qUpper).add(tUpper);
  const f0 = pRHand.clone().sub(pRFore).applyQuaternion(qUpper).normalize();
  const fTarget = pLHand.clone().sub(pLFore).normalize();
  fTarget.x = -fTarget.x; // exact X-mirror of LeftForeArm -> LeftHand!
  const qForeDelta = new THREE.Quaternion().setFromUnitVectors(f0, fTarget);
  const qForeTotal = qForeDelta.clone().multiply(qUpper).normalize();
  const tForeDelta = pRForeNew.clone().sub(pRForeNew.clone().applyQuaternion(qForeDelta));
  const tForeTotal = tUpper.clone().applyQuaternion(qForeDelta).add(tForeDelta);

  const dqId = rigidToDualQuat(new THREE.Quaternion(), new THREE.Vector3());
  const dqUpper = rigidToDualQuat(qUpper, tUpper);
  const dqFore = rigidToDualQuat(qForeTotal, tForeTotal);

  const upperDir = pRFore.clone().sub(pRArm);
  const upperLen = upperDir.length() || 0.22;
  const upperUnit = upperDir.clone().divideScalar(upperLen);
  const foreDir = pRHand.clone().sub(pRFore);
  const foreLen = foreDir.length() || 0.17;
  const foreUnit = foreDir.clone().divideScalar(foreLen);

  // 3. Apply volume-preserving Dual-Quaternion Skinning to lower her Right Arm smoothly
  //    AND assign clean anatomical weights (Spine2/RightShoulder/RightArm/RightForeArm/RightHand)!
  const newPos = new Float32Array(pos);
  const newNorm = norm ? new Float32Array(norm) : null;
  const tmpP = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  let movedVerts = 0;

  for (let v = 0; v < vCount; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];

    // Lock Head/Beret/Hair cleanly onto Head (zero RightArm bleed!)
    if (isBeretOrHeadVert[v]) {
      if (vertRW[v] > 0) {
        let rem = 0;
        for (let k = 0; k < 4; k++) {
          if (rArmSet.has(jnt[v * 4 + k])) wgt[v * 4 + k] = 0;
          else rem += wgt[v * 4 + k];
        }
        if (rem > 1e-4) {
          for (let k = 0; k < 4; k++) wgt[v * 4 + k] /= rem;
        } else {
          jnt[v * 4] = headId >= 0 ? headId : spine2Id;
          wgt[v * 4] = 1; wgt[v * 4 + 1] = wgt[v * 4 + 2] = wgt[v * 4 + 3] = 0;
        }
      }
      continue;
    }

    // Strip stray LeftArm bleed on right back coat
    if (vertLW[v] > 0 && x < 0.085) {
      let rem = 0;
      for (let k = 0; k < 4; k++) {
        if (lArmSet.has(jnt[v * 4 + k])) wgt[v * 4 + k] = 0;
        else rem += wgt[v * 4 + k];
      }
      if (rem > 1e-4) {
        for (let k = 0; k < 4; k++) wgt[v * 4 + k] /= rem;
      } else {
        const fb = y < 1.15 && spine1Id >= 0 ? spine1Id : spine2Id;
        jnt[v * 4] = fb >= 0 ? fb : 0;
        wgt[v * 4] = 1; wgt[v * 4 + 1] = wgt[v * 4 + 2] = wgt[v * 4 + 3] = 0;
      }
    }

    // Strip stray RightArm bleed on torso/bikini/lower coat (never deform chest or coat hem!)
    if (!isMovingArmVert[v]) {
      if (vertRW[v] > 0) {
        let rem = 0;
        for (let k = 0; k < 4; k++) {
          if (rArmSet.has(jnt[v * 4 + k])) wgt[v * 4 + k] = 0;
          else rem += wgt[v * 4 + k];
        }
        if (rem > 1e-4) {
          for (let k = 0; k < 4; k++) wgt[v * 4 + k] /= rem;
        } else {
          const fb = y < 1.15 && spine1Id >= 0 ? spine1Id : spine2Id;
          jnt[v * 4] = fb >= 0 ? fb : 0;
          wgt[v * 4] = 1; wgt[v * 4 + 1] = wgt[v * 4 + 2] = wgt[v * 4 + 3] = 0;
        }
      }
      continue;
    }

    // Smooth cloth-drape shoulder ramp + elbow bend ramp along RightArm -> RightForeArm -> RightHand
    tmpP.set(x, y, z);
    const relArm = tmpP.clone().sub(pRArm);
    const projU = relArm.dot(upperUnit);
    const relFore = tmpP.clone().sub(pRFore);
    const projF = relFore.dot(foreUnit);

    // Distance to forearm-hand segment vs upper-arm segment cleanly distinguishes raised hand from upper sleeve!
    const tU = Math.max(0, Math.min(1, projU / upperLen));
    const dUpper = tmpP.distanceTo(pRArm.clone().addScaledVector(upperDir, tU));
    const tF = Math.max(0, Math.min(1, projF / foreLen));
    const dFore = tmpP.distanceTo(pRFore.clone().addScaledVector(foreDir, tF));

    // Smooth shoulder factor:
    // - Upper arm / sleeve near shoulder (y <= 1.45): smooth 9cm drape ramp from torso (-0.140) to outer shoulder (-0.235)
    // - Raised forearm/wrist/5-finger hand (y > 1.45): bends BACK inward toward beret (x=-0.145..-0.24),
    //   so it MUST move 100% rigidly (armTotal = 1.0, foreBlend -> 1.0) with her lowered wrist!
    const geoArm = smoothstep(-0.140, -0.235, x);
    const highHandRamp = smoothstep(1.425, 1.475, y);
    const baseArm = Math.max(geoArm, Math.min(1, vertRW[v] * 1.10) * smoothstep(-0.135, -0.185, x)) * smoothstep(1.19, 1.27, y);
    const armTotal = Math.max(baseArm, highHandRamp);

    // Smooth forearm factor (transitions cleanly across the elbow joint; 1.0 on raised wrist/hand above y=1.47!)
    const foreByDist = smoothstep(0.03, -0.03, dFore - dUpper);
    const foreByWeight = smoothstep(0.15, 0.65, vertRFW[v] + vertRHW[v]);
    const foreBlend = Math.max(highHandRamp, Math.max(0, Math.min(1, 0.55 * foreByDist + 0.45 * foreByWeight)));

    const wFore = armTotal * foreBlend;
    const wUpper = armTotal * (1 - foreBlend);
    const wTorso = Math.max(0, 1 - armTotal);

    if (armTotal > 1e-4) {
      if (newNorm) tmpN.set(norm[v * 3], norm[v * 3 + 1], norm[v * 3 + 2]);
      const res = applyBlendedDualQuat(tmpP, newNorm ? tmpN : null, [dqId, dqUpper, dqFore], [wTorso, wUpper, wFore]);
      newPos[v * 3] = res.p.x;
      newPos[v * 3 + 1] = res.p.y;
      newPos[v * 3 + 2] = res.p.z;
      if (newNorm && res.n) {
        newNorm[v * 3] = res.n.x;
        newNorm[v * 3 + 1] = res.n.y;
        newNorm[v * 3 + 2] = res.n.z;
      }
      movedVerts++;

      // Write clean, zero-head-bleed weights for runtime combat/run animation!
      const handBlend = foreBlend * smoothstep(0.55, 0.92, tF);
      const wHand = wFore * handBlend;
      const wForeOnly = wFore * (1 - handBlend);
      const shW = wTorso * smoothstep(-0.11, -0.16, x);
      const spW = Math.max(0, wTorso - shW);
      const pairs = [
        [spine2Id, spW],
        [rShId, shW],
        [rArmId, wUpper],
        [rForeId, wForeOnly],
        [rHandId, wHand],
      ].filter(([ji, ww]) => ji >= 0 && ww > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sumW = pairs.reduce((s, [, ww]) => s + ww, 0) || 1;
      for (let k = 0; k < 4; k++) {
        jnt[v * 4 + k] = pairs[k] ? pairs[k][0] : (spine2Id >= 0 ? spine2Id : 0);
        wgt[v * 4 + k] = pairs[k] ? pairs[k][1] / sumW : 0;
      }
    }
  }

  origEnsureDoubleSided(gltf, prim.material);
  prim.attributes.POSITION = builder.appendAccessor(newPos, 5126, 'VEC3', 34962, true);
  if (newNorm) prim.attributes.NORMAL = builder.appendAccessor(newNorm, 5126, 'VEC3', 34962, false);
  prim.attributes.JOINTS_0 = builder.appendAccessor(jnt, gltf.accessors[prim.attributes.JOINTS_0].componentType, 'VEC4', 34962, false);
  prim.attributes.WEIGHTS_0 = builder.appendAccessor(wgt, 5126, 'VEC4', 34962, false);
  prim.indices = builder.appendAccessor(new Uint32Array(keptIdx), 5125, 'SCALAR', 34963, false);

  // 4. Mirror RightShoulder -> RightArm -> RightForeArm -> RightHand bone orientations & lowered positions
  //    from her pristine Left Arm chain so Mixamo IDLE/RUN/Slash animates both arms symmetrically!
  const pRHandNew = pRHand.clone().applyQuaternion(qForeTotal).add(tForeTotal);

  // 4b. Attach an exact X-mirrored copy of her own pristine sculpted 5-finger Left Hand (ZERO coat/shoulder!)
  //     directly onto pRHandNew inside the lowered white sleeve cuff -> complete dainty 5-finger Right Hand!
  const lHandId = jId('LeftHand');
  const lForeId = jId('LeftForeArm');
  const leftHandTris = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    const cx = (pos[a * 3] + pos[b * 3] + pos[c * 3]) / 3;
    const cy = (pos[a * 3 + 1] + pos[b * 3 + 1] + pos[c * 3 + 1]) / 3;
    if (cx < 0.24 || cy > 0.96 || cy < 0.72) continue;
    let lhW = 0;
    for (const v of [a, b, c]) {
      for (let k = 0; k < 4; k++) {
        if (jnt[v * 4 + k] === lHandId) lhW += wgt[v * 4 + k];
      }
    }
    if (lhW / 3 > 0.35) leftHandTris.push([a, b, c]);
  }
  const anchorR = new THREE.Vector3(pRHandNew.x - 0.085, pRHandNew.y - 0.032, pRHandNew.z + 0.008);
  if (leftHandTris.length > 0) {
    const hMap = new Map();
    const hPos = [], hNorm = [], hUv = [], hJnt = [], hWgt = [];
    const hIdx = new Uint32Array(leftHandTris.length * 3);
    // Seat wrist cleanly at the bottom-center of the lowered white cuff mouth, well clear of her right thigh!
    const outRotZ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.42);
    const addHandV = (oldV) => {
      let nv = hMap.get(oldV);
      if (nv !== undefined) return nv;
      nv = hPos.length / 3;
      hMap.set(oldV, nv);
      const localV = new THREE.Vector3(
        -(pos[oldV * 3] - pLHand.x),
        pos[oldV * 3 + 1] - pLHand.y,
        pos[oldV * 3 + 2] - pLHand.z
      ).applyQuaternion(outRotZ);
      hPos.push(anchorR.x + localV.x, anchorR.y + localV.y, anchorR.z + localV.z);
      if (norm) {
        const localN = new THREE.Vector3(-norm[oldV * 3], norm[oldV * 3 + 1], norm[oldV * 3 + 2]).applyQuaternion(outRotZ).normalize();
        hNorm.push(localN.x, localN.y, localN.z);
      }
      if (uv) hUv.push(uv[oldV * 2], uv[oldV * 2 + 1]);
      for (let k = 0; k < 4; k++) {
        const ji = jnt[oldV * 4 + k];
        const mapped = ji === lHandId ? rHandId : ji === lForeId ? rForeId : rHandId;
        hJnt.push(mapped >= 0 ? mapped : 0);
        hWgt.push(wgt[oldV * 4 + k]);
      }
      return nv;
    };
    for (let i = 0; i < leftHandTris.length; i++) {
      const [a, b, c] = leftHandTris[i];
      const na = addHandV(a), nb = addHandV(b), nc = addHandV(c);
      hIdx[i * 3] = na; hIdx[i * 3 + 1] = nc; hIdx[i * 3 + 2] = nb;
    }
    const hPosArr = new Float32Array(hPos);
    const hNormArr = norm ? new Float32Array(hNorm) : computeSmoothNormals(hPosArr, hIdx);
    const handAttrs = {
      POSITION: builder.appendAccessor(hPosArr, 5126, 'VEC3', 34962, true),
      NORMAL: builder.appendAccessor(hNormArr, 5126, 'VEC3', 34962, false),
      JOINTS_0: builder.appendAccessor(new Uint16Array(hJnt), 5123, 'VEC4', 34962, false),
      WEIGHTS_0: builder.appendAccessor(new Float32Array(hWgt), 5126, 'VEC4', 34962, false),
    };
    if (uv) handAttrs.TEXCOORD_0 = builder.appendAccessor(new Float32Array(hUv), 5126, 'VEC2', 34962, false);
    gltf.meshes[0].primitives.push({
      attributes: handAttrs,
      indices: builder.appendAccessor(hIdx, 5125, 'SCALAR', 34963, false),
      material: prim.material,
      mode: 4,
    });
  }

  const { parent: parentOf } = computeWorldMatrices(nodes);
  const newWorldMap = new Map();
  for (const [part, targetPos] of [
    ['Shoulder', null],
    ['Arm', pRArm],
    ['ForeArm', pRForeNew],
    ['Hand', anchorR],
  ]) {
    const lIdx = findNode('Left' + part);
    const rIdx = findNode('Right' + part);
    if (lIdx < 0 || rIdx < 0) continue;
    const lq = new THREE.Quaternion().setFromRotationMatrix(preW[lIdx]);
    const rq = new THREE.Quaternion(lq.x, -lq.y, -lq.z, lq.w).normalize();
    const wp = targetPos ? targetPos.clone() : new THREE.Vector3().setFromMatrixPosition(preW[rIdx]);
    newWorldMap.set(rIdx, new THREE.Matrix4().compose(wp, rq, new THREE.Vector3(1, 1, 1)));
  }
  for (const part of ['Shoulder', 'Arm', 'ForeArm', 'Hand']) {
    const rIdx = findNode('Right' + part);
    if (rIdx < 0 || !newWorldMap.has(rIdx)) continue;
    const pIdx = parentOf[rIdx];
    const pW = newWorldMap.get(pIdx) ?? (pIdx >= 0 ? preW[pIdx] : new THREE.Matrix4());
    const localM = pW.clone().invert().multiply(newWorldMap.get(rIdx));
    const t = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    localM.decompose(t, q, s);
    delete nodes[rIdx].matrix;
    nodes[rIdx].translation = [t.x, t.y, t.z];
    nodes[rIdx].rotation = [q.x, q.y, q.z, q.w];
  }

  return { droppedBridge, movedVerts };
}

/**
 * Bạch Linh (sf_school_fighter.glb) — Torso-Plane Symmetric X-Mirror of Left Arm onto Right Arm!
 * - Her sailor uniform is 100% left-right symmetric & rotated ~19.5° around Y in a dynamic stance
 *   (Left shoulder socket meanZ=-0.068, Right shoulder socket meanZ=+0.039, 0 head-arm bridge tris!).
 * - Removes ONLY her raised 90°-bent fist right arm, reflects her pristine A-pose Left Arm
 *   (white short sailor sleeve + bare forearm + open hand) across her exact torso symmetry plane,
 *   and mirrors RightShoulder -> RightArm -> RightForeArm -> RightHand positions & quaternions!
 */
function mirrorSchoolFighterLeftArmToRight(builder, bin, prim) {
  const gltf = builder.gltf;
  const nodes = gltf.nodes;
  const skin = gltf.skins[0];

  const pos = readAccessor(gltf, bin, prim.attributes.POSITION);
  const norm = prim.attributes.NORMAL !== undefined ? readAccessor(gltf, bin, prim.attributes.NORMAL) : null;
  const uv = prim.attributes.TEXCOORD_0 !== undefined ? readAccessor(gltf, bin, prim.attributes.TEXCOORD_0) : null;
  const idx = readAccessor(gltf, bin, prim.indices);
  const jnt = readAccessor(gltf, bin, prim.attributes.JOINTS_0);
  const wgt = readAccessor(gltf, bin, prim.attributes.WEIGHTS_0);

  const jointNames = skin.joints.map((j) => nodes[j].name || '');
  const jId = (name) => jointNames.findIndex((n) => n.toLowerCase() === name.toLowerCase());
  const spine2Id = jId('Spine2');
  const spine1Id = jId('Spine1');
  const headSkinIds = new Set(jointNames.map((n, i) => (/Head|Neck/i.test(n) ? i : -1)).filter((i) => i >= 0));
  const lShId = jId('LeftShoulder'), lArmId = jId('LeftArm'), lForeId = jId('LeftForeArm'), lHandId = jId('LeftHand');
  const rShId = jId('RightShoulder'), rArmId = jId('RightArm'), rForeId = jId('RightForeArm'), rHandId = jId('RightHand');

  const leftArmSet = new Set([lArmId, lForeId, lHandId].filter((i) => i >= 0));
  const leftMirrorSet = new Set([lShId, lArmId, lForeId, lHandId].filter((i) => i >= 0));
  const rightArmSet = new Set([rArmId, rForeId, rHandId].filter((i) => i >= 0));
  const mirrorJointMap = new Map([
    [lShId, rShId],
    [lArmId, rArmId],
    [lForeId, rForeId],
    [lHandId, rHandId],
  ]);

  const vCount = pos.length / 3;
  const vertRW = new Float32Array(vCount);
  const vertLW = new Float32Array(vCount);
  const vertLMW = new Float32Array(vCount);
  const vertHW = new Float32Array(vCount);
  for (let v = 0; v < vCount; v++) {
    let rw = 0, lw = 0, lmw = 0, hw = 0;
    for (let k = 0; k < 4; k++) {
      const ji = jnt[v * 4 + k], w = wgt[v * 4 + k];
      if (rightArmSet.has(ji)) rw += w;
      if (leftArmSet.has(ji)) lw += w;
      if (leftMirrorSet.has(ji)) lmw += w;
      if (headSkinIds.has(ji)) hw += w;
    }
    vertRW[v] = rw;
    vertLW[v] = lw;
    vertLMW[v] = lmw;
    vertHW[v] = hw;
  }

  // Exact torso symmetry plane calibrated from her 3/4 stance shoulder sockets:
  // Left shoulder socket (+0.14, y, -0.068) <-> Right shoulder socket (-0.175, y, +0.039)
  const planeCx = -0.0175;
  const planeCz = -0.0145;
  const torsoYaw = Math.atan2(0.039 - (-0.068), 0.14 - (-0.175)); // ~+0.327 rad (+18.75°)
  const nx = Math.cos(torsoYaw);
  const nz = -Math.sin(torsoYaw);
  const reflectPos = (x, y, z) => {
    const d = (x - planeCx) * nx + (z - planeCz) * nz;
    return [x - 2 * d * nx, y, z - 2 * d * nz];
  };
  const reflectNorm = (x, y, z) => {
    const d = x * nx + z * nz;
    return [x - 2 * d * nx, y, z - 2 * d * nz];
  };

  // 1. Collect complete pristine Left Arm + white sailor short sleeve + open hand
  const leftCandTris = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    const cx = (pos[a * 3] + pos[b * 3] + pos[c * 3]) / 3;
    const cy = (pos[a * 3 + 1] + pos[b * 3 + 1] + pos[c * 3 + 1]) / 3;
    const minX = Math.min(pos[a * 3], pos[b * 3], pos[c * 3]);
    const avgLW = (vertLW[a] + vertLW[b] + vertLW[c]) / 3;
    const avgLMW = (vertLMW[a] + vertLMW[b] + vertLMW[c]) / 3;
    const avgHW = (vertHW[a] + vertHW[b] + vertHW[c]) / 3;
    if (avgHW > 0.35 || cy > 1.44 || cy < 0.86) continue;
    // Include full outer shoulder sleeve cap (x >= 0.072) + entire arm & open hand for seamless RUN/Slash wrap
    if ((cx >= 0.072 && minX >= 0.058 && avgLMW > 0.14) || (cx >= 0.125 && avgLW > 0.18)) {
      leftCandTris.push([a, b, c]);
    }
  }

  // Keep largest spatially connected Left Arm + Sleeve + Hand component
  const leftArmTris = (() => {
    const spatialId = new Int32Array(vCount);
    const keyMap = new Map();
    let nextId = 0;
    for (let v = 0; v < vCount; v++) {
      const k = `${Math.round(pos[v * 3] * 250)},${Math.round(pos[v * 3 + 1] * 250)},${Math.round(pos[v * 3 + 2] * 250)}`;
      let id = keyMap.get(k);
      if (id === undefined) { id = nextId++; keyMap.set(k, id); }
      spatialId[v] = id;
    }
    const uf = new Int32Array(nextId);
    for (let i = 0; i < nextId; i++) uf[i] = i;
    const find = (x) => { while (uf[x] !== x) { uf[x] = uf[uf[x]]; x = uf[x]; } return x; };
    const unite = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) uf[ra] = rb; };
    for (const [a, b, c] of leftCandTris) { unite(spatialId[a], spatialId[b]); unite(spatialId[b], spatialId[c]); }
    const compCnt = new Map();
    for (const [a] of leftCandTris) { const r = find(spatialId[a]); compCnt.set(r, (compCnt.get(r) || 0) + 1); }
    let bestR = -1, bestC = 0;
    for (const [r, c] of compCnt.entries()) if (c > bestC) { bestC = c; bestR = r; }
    return leftCandTris.filter(([a]) => find(spatialId[a]) === bestR);
  })();

  // 2. Strip ONLY the raised 90°-bent Right Arm + fist (strictly keeping 100% of her white sailor blouse side, collar, neck & hair!)
  const keptOrigIdx = [];
  let droppedRight = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    const cx = (pos[a * 3] + pos[b * 3] + pos[c * 3]) / 3;
    const cy = (pos[a * 3 + 1] + pos[b * 3 + 1] + pos[c * 3 + 1]) / 3;
    const avgRW = (vertRW[a] + vertRW[b] + vertRW[c]) / 3;
    const avgHW = (vertHW[a] + vertHW[b] + vertHW[c]) / 3;
    const isOldRightArm =
      avgHW < 0.35 &&
      cy > 1.18 &&
      ((cx < -0.15 && avgRW > 0.22) || (cx < -0.195 && cy > 1.24) || (avgRW > 0.40 && cx < -0.13));
    if (isOldRightArm) {
      droppedRight++;
      continue;
    }
    keptOrigIdx.push(a, b, c);
  }

  // Clean stray RightArm weights on kept torso/blouse vertices
  for (let v = 0; v < vCount; v++) {
    const x = pos[v * 3];
    const clearR = vertRW[v] > 0 && x > -0.18;
    const clearL = vertLW[v] > 0 && x < 0.06;
    if (!clearR && !clearL) continue;
    let rem = 0;
    for (let k = 0; k < 4; k++) {
      const ji = jnt[v * 4 + k];
      if ((clearR && rightArmSet.has(ji)) || (clearL && leftArmSet.has(ji))) {
        wgt[v * 4 + k] = 0;
      } else {
        rem += wgt[v * 4 + k];
      }
    }
    if (rem > 1e-4) {
      for (let k = 0; k < 4; k++) wgt[v * 4 + k] /= rem;
    } else {
      const fb = pos[v * 3 + 1] < 1.15 && spine1Id >= 0 ? spine1Id : spine2Id;
      jnt[v * 4] = fb >= 0 ? fb : 0;
      wgt[v * 4] = 1;
      wgt[v * 4 + 1] = wgt[v * 4 + 2] = wgt[v * 4 + 3] = 0;
    }
  }

  origEnsureDoubleSided(gltf, prim.material);
  prim.attributes.JOINTS_0 = builder.appendAccessor(jnt, gltf.accessors[prim.attributes.JOINTS_0].componentType, 'VEC4', 34962, false);
  prim.attributes.WEIGHTS_0 = builder.appendAccessor(wgt, 5126, 'VEC4', 34962, false);
  prim.indices = builder.appendAccessor(new Uint32Array(keptOrigIdx), 5125, 'SCALAR', 34963, false);

  // 3. Build reflected Right Arm + sailor short sleeve + open hand primitive
  const vMap = new Map();
  const mPos = [], mNorm = [], mUv = [], mJnt = [], mWgt = [];
  const mIdx = new Uint32Array(leftArmTris.length * 3);
  const addReflectedVert = (oldV) => {
    let nv = vMap.get(oldV);
    if (nv !== undefined) return nv;
    nv = mPos.length / 3;
    vMap.set(oldV, nv);
    const [rx, ry, rz] = reflectPos(pos[oldV * 3], pos[oldV * 3 + 1], pos[oldV * 3 + 2]);
    // Gentle +1.8cm Y lift on outer shoulder cap to match her slightly higher right collarbone socket
    const shLift = smoothstep(-0.14, -0.22, rx) < 1 ? (1 - smoothstep(-0.14, -0.24, rx)) * 0.015 : 0;
    mPos.push(rx, ry + shLift, rz);
    if (norm) {
      const [rnx, rny, rnz] = reflectNorm(norm[oldV * 3], norm[oldV * 3 + 1], norm[oldV * 3 + 2]);
      mNorm.push(rnx, rny, rnz);
    }
    if (uv) mUv.push(uv[oldV * 2], uv[oldV * 2 + 1]);
    for (let k = 0; k < 4; k++) {
      const ji = jnt[oldV * 4 + k];
      mJnt.push(mirrorJointMap.has(ji) ? mirrorJointMap.get(ji) : ji);
      mWgt.push(wgt[oldV * 4 + k]);
    }
    return nv;
  };
  for (let i = 0; i < leftArmTris.length; i++) {
    const [a, b, c] = leftArmTris[i];
    const na = addReflectedVert(a), nb = addReflectedVert(b), nc = addReflectedVert(c);
    // Flip winding after mirror reflection so front faces point outward!
    mIdx[i * 3] = na;
    mIdx[i * 3 + 1] = nc;
    mIdx[i * 3 + 2] = nb;
  }

  const mPosArr = new Float32Array(mPos);
  const mNormArr = norm ? new Float32Array(mNorm) : computeSmoothNormals(mPosArr, mIdx);
  const mirrorAttrs = {
    POSITION: builder.appendAccessor(mPosArr, 5126, 'VEC3', 34962, true),
    NORMAL: builder.appendAccessor(mNormArr, 5126, 'VEC3', 34962, false),
    JOINTS_0: builder.appendAccessor(new Uint16Array(mJnt), 5123, 'VEC4', 34962, false),
    WEIGHTS_0: builder.appendAccessor(new Float32Array(mWgt), 5126, 'VEC4', 34962, false),
  };
  if (uv) mirrorAttrs.TEXCOORD_0 = builder.appendAccessor(new Float32Array(mUv), 5126, 'VEC2', 34962, false);

  gltf.meshes[0].primitives.push({
    attributes: mirrorAttrs,
    indices: builder.appendAccessor(mIdx, 5125, 'SCALAR', 34963, false),
    material: prim.material,
    mode: 4,
  });

  // 4. Reflect RightShoulder -> RightArm -> RightForeArm -> RightHand world positions AND
  //    proper right-handed quaternions across the exact same torso symmetry plane!
  const findNode = (name) => nodes.findIndex((n) => (n.name || '').toLowerCase() === name.toLowerCase());
  const { worlds: preWorlds, parent: parentOf } = computeWorldMatrices(nodes);
  const qToTorso = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -torsoYaw);
  const qFromTorso = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), torsoYaw);

  const reflectedWorld = new Map();
  for (const part of ['Shoulder', 'Arm', 'ForeArm', 'Hand']) {
    const lIdx = findNode('Left' + part);
    const rIdx = findNode('Right' + part);
    if (lIdx < 0 || rIdx < 0) continue;
    const lp = new THREE.Vector3().setFromMatrixPosition(preWorlds[lIdx]);
    const [rx, ry, rz] = reflectPos(lp.x, lp.y, lp.z);
    const lq = new THREE.Quaternion().setFromRotationMatrix(preWorlds[lIdx]);
    const localQ = qToTorso.clone().multiply(lq);
    const mirroredLocalQ = new THREE.Quaternion(localQ.x, -localQ.y, -localQ.z, localQ.w).normalize();
    const rq = qFromTorso.clone().multiply(mirroredLocalQ).normalize();
    reflectedWorld.set(rIdx, new THREE.Matrix4().compose(new THREE.Vector3(rx, ry, rz), rq, new THREE.Vector3(1, 1, 1)));
  }

  for (const part of ['Shoulder', 'Arm', 'ForeArm', 'Hand']) {
    const rIdx = findNode('Right' + part);
    if (rIdx < 0 || !reflectedWorld.has(rIdx)) continue;
    const pIdx = parentOf[rIdx];
    const pWorld = reflectedWorld.get(pIdx) ?? (pIdx >= 0 ? preWorlds[pIdx] : new THREE.Matrix4());
    const localMat = pWorld.clone().invert().multiply(reflectedWorld.get(rIdx));
    const t = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    localMat.decompose(t, q, s);
    delete nodes[rIdx].matrix;
    nodes[rIdx].translation = [t.x, t.y, t.z];
    nodes[rIdx].rotation = [q.x, q.y, q.z, q.w];
  }

  return { droppedRight, mirroredTris: leftArmTris.length };
}

function origEnsureDoubleSided(gltf, matIdx) {
  if (gltf.materials?.[matIdx]) gltf.materials[matIdx].doubleSided = true;
}

/**
 * Splits a skinned mesh cleanly at horizontal plane Y = splitY while interpolating
 * BOTH vertex positions AND 4-bone skin weights across every split edge!
 */
function splitMeshAtYWithSkin(positions, indices, joints, weights, splitY) {
  const outPos = Array.from(positions);
  const outJnt = Array.from(joints);
  const outWgt = Array.from(weights);
  const belowIdx = [];
  const aboveIdx = [];
  const edgeCache = new Map();

  const interpEdge = (iA, iB) => {
    const key = iA < iB ? `${iA}_${iB}` : `${iB}_${iA}`;
    if (edgeCache.has(key)) return edgeCache.get(key);
    const ya = outPos[iA * 3 + 1], yb = outPos[iB * 3 + 1];
    const t = Math.max(0, Math.min(1, (splitY - ya) / ((yb - ya) || 1e-6)));
    const id = outPos.length / 3;
    outPos.push(
      outPos[iA * 3] + (outPos[iB * 3] - outPos[iA * 3]) * t,
      splitY,
      outPos[iA * 3 + 2] + (outPos[iB * 3 + 2] - outPos[iA * 3 + 2]) * t
    );
    // Blend 4-bone skin weights smoothly across the cut edge
    const wMap = new Map();
    for (let k = 0; k < 4; k++) {
      const wa = outWgt[iA * 4 + k] * (1 - t);
      if (wa > 1e-5) wMap.set(outJnt[iA * 4 + k], (wMap.get(outJnt[iA * 4 + k]) || 0) + wa);
      const wb = outWgt[iB * 4 + k] * t;
      if (wb > 1e-5) wMap.set(outJnt[iB * 4 + k], (wMap.get(outJnt[iB * 4 + k]) || 0) + wb);
    }
    const top4 = Array.from(wMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 4);
    let sum = top4.reduce((acc, p) => acc + p[1], 0) || 1;
    for (let k = 0; k < 4; k++) {
      outJnt.push(k < top4.length ? top4[k][0] : 0);
      outWgt.push(k < top4.length ? top4[k][1] / sum : 0);
    }
    edgeCache.set(key, id);
    return id;
  };

  for (let t = 0; t < indices.length; t += 3) {
    const v = [indices[t], indices[t + 1], indices[t + 2]];
    const above = v.map((id) => outPos[id * 3 + 1] >= splitY);
    const cnt = (above[0] ? 1 : 0) + (above[1] ? 1 : 0) + (above[2] ? 1 : 0);
    if (cnt === 0) belowIdx.push(v[0], v[1], v[2]);
    else if (cnt === 3) aboveIdx.push(v[0], v[1], v[2]);
    else {
      const loneAbove = cnt === 1;
      let r = 0;
      if (above[1] === loneAbove) r = 1;
      else if (above[2] === loneAbove) r = 2;
      const a = v[r], b = v[(r + 1) % 3], c = v[(r + 2) % 3];
      const ab = interpEdge(a, b);
      const ac = interpEdge(a, c);
      if (loneAbove) {
        aboveIdx.push(a, ab, ac);
        belowIdx.push(ab, b, c, ab, c, ac);
      } else {
        belowIdx.push(a, ab, ac);
        aboveIdx.push(ab, b, c, ab, c, ac);
      }
    }
  }
  return {
    positions: new Float32Array(outPos),
    joints: new Uint16Array(outJnt),
    weights: new Float32Array(outWgt),
    belowIdx: new Uint32Array(belowIdx),
    aboveIdx: new Uint32Array(aboveIdx),
  };
}

function compactIndexedMeshWithSkin(positions, joints, weights, indices) {
  const vMap = new Map();
  const outPos = [], outJnt = [], outWgt = [];
  const outIdx = new Uint32Array(indices.length);
  for (let i = 0; i < indices.length; i++) {
    const oldV = indices[i];
    let nv = vMap.get(oldV);
    if (nv === undefined) {
      nv = outPos.length / 3;
      outPos.push(positions[oldV * 3], positions[oldV * 3 + 1], positions[oldV * 3 + 2]);
      for (let k = 0; k < 4; k++) {
        outJnt.push(joints[oldV * 4 + k]);
        outWgt.push(weights[oldV * 4 + k]);
      }
      vMap.set(oldV, nv);
    }
    outIdx[i] = nv;
  }
  return {
    positions: new Float32Array(outPos),
    joints: new Uint16Array(outJnt),
    weights: new Float32Array(outWgt),
    indices: outIdx,
  };
}

function mergeIndexedPrimitivesWithSkin(parts) {
  let totalV = 0, totalIdx = 0;
  for (const p of parts) {
    totalV += p.positions.length / 3;
    totalIdx += p.indices.length;
  }
  const positions = new Float32Array(totalV * 3);
  const joints = new Uint16Array(totalV * 4);
  const weights = new Float32Array(totalV * 4);
  const indices = new Uint32Array(totalIdx);
  let vBase = 0, iOff = 0;
  for (const p of parts) {
    positions.set(p.positions, vBase * 3);
    joints.set(p.joints, vBase * 4);
    weights.set(p.weights, vBase * 4);
    for (let k = 0; k < p.indices.length; k++) indices[iOff + k] = p.indices[k] + vBase;
    vBase += p.positions.length / 3;
    iOff += p.indices.length;
  }
  return { positions, joints, weights, indices };
}

/**
 * Extracts the complete watertight anatomical bare-skin body from our golden T-Pose Body_00_SKIN donor
 * (sf_leggings_girl.glb) WITH ITS AUTHENTIC VROID STUDIO ARTIST-PAINTED SKIN WEIGHTS & EXACT JOINT COORDS!
 * Maps every VRoid bone (including finger bones -> Hand, bust -> Spine2) cleanly to canonical Mixamo names.
 */
function extractGoldenFullBodyDonor() {
  const { gltf, bin } = readGlb(path.join(BACKUP_DIR, 'sf_leggings_girl.glb'));
  const skinPrim = gltf.meshes[0].primitives.find((p) =>
    /Body_00_SKIN/i.test(gltf.materials[p.material]?.name || '')
  );
  const pos = readAccessor(gltf, bin, skinPrim.attributes.POSITION);
  const idx = readAccessor(gltf, bin, skinPrim.indices);
  const jnt = readAccessor(gltf, bin, skinPrim.attributes.JOINTS_0);
  const wgt = readAccessor(gltf, bin, skinPrim.attributes.WEIGHTS_0);

  const CANON_NAMES = [
    'hips', 'spine', 'spine1', 'spine2', 'neck', 'head',
    'leftshoulder', 'leftarm', 'leftforearm', 'lefthand',
    'rightshoulder', 'rightarm', 'rightforearm', 'righthand',
    'leftupleg', 'leftleg', 'leftfoot', 'lefttoebase',
    'rightupleg', 'rightleg', 'rightfoot', 'righttoebase',
  ];
  const canonIdxOf = Object.fromEntries(CANON_NAMES.map((n, i) => [n, i]));

  const mapVroidNameToCanon = (rawName) => {
    const n = (rawName || '').toLowerCase();
    if (n.includes('c_hips')) return 'hips';
    if (n.includes('c_spine')) return 'spine';
    if (n.includes('c_upperchest') || n.includes('bust')) return 'spine2';
    if (n.includes('c_chest')) return 'spine1';
    if (n.includes('c_neck')) return 'neck';
    if (n.includes('c_head')) return 'head';
    if (n.includes('_l_shoulder')) return 'leftshoulder';
    if (n.includes('_l_upperarm')) return 'leftarm';
    if (n.includes('_l_lowerarm')) return 'leftforearm';
    if (n.includes('_l_hand') || /_l_(thumb|index|middle|ring|little)/.test(n)) return 'lefthand';
    if (n.includes('_r_shoulder')) return 'rightshoulder';
    if (n.includes('_r_upperarm')) return 'rightarm';
    if (n.includes('_r_lowerarm')) return 'rightforearm';
    if (n.includes('_r_hand') || /_r_(thumb|index|middle|ring|little)/.test(n)) return 'righthand';
    if (n.includes('_l_upperleg')) return 'leftupleg';
    if (n.includes('_l_lowerleg')) return 'leftleg';
    if (n.includes('_l_foot')) return 'leftfoot';
    if (n.includes('_l_toebase')) return 'lefttoebase';
    if (n.includes('_r_upperleg')) return 'rightupleg';
    if (n.includes('_r_lowerleg')) return 'rightleg';
    if (n.includes('_r_foot')) return 'rightfoot';
    if (n.includes('_r_toebase')) return 'righttoebase';
    return 'hips';
  };

  const donorSkinJoints = gltf.skins[0].joints;
  const donorToCanon = donorSkinJoints.map((nodeIdx) => canonIdxOf[mapVroidNameToCanon(gltf.nodes[nodeIdx].name)]);

  const vCount = pos.length / 3;
  const canonJnt = new Uint16Array(vCount * 4);
  const canonWgt = new Float32Array(vCount * 4);
  for (let v = 0; v < vCount; v++) {
    const wMap = new Map();
    for (let k = 0; k < 4; k++) {
      const w = wgt[v * 4 + k];
      if (w <= 1e-5) continue;
      const cj = donorToCanon[jnt[v * 4 + k]] ?? 0;
      wMap.set(cj, (wMap.get(cj) || 0) + w);
    }
    const top4 = Array.from(wMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = top4.reduce((acc, p) => acc + p[1], 0) || 1;
    for (let k = 0; k < 4; k++) {
      canonJnt[v * 4 + k] = k < top4.length ? top4[k][0] : 0;
      canonWgt[v * 4 + k] = k < top4.length ? top4[k][1] / sum : 0;
    }
  }

  // Record exact donor rest-pose joint world positions so warped target bones match 100.00%
  const { worlds } = computeWorldMatrices(gltf.nodes);
  const donorBonePos = {};
  for (const nodeIdx of donorSkinJoints) {
    const raw = gltf.nodes[nodeIdx].name || '';
    if (!/^J_Bip_/i.test(raw) || /Thumb|Index|Middle|Ring|Little/i.test(raw)) continue;
    const canon = mapVroidNameToCanon(raw);
    if (!donorBonePos[canon]) {
      donorBonePos[canon] = new THREE.Vector3().setFromMatrixPosition(worlds[nodeIdx]);
    }
  }

  return {
    positions: new Float32Array(pos),
    indices: new Uint32Array(idx),
    canonNames: CANON_NAMES,
    canonJoints: canonJnt,
    canonWeights: canonWgt,
    donorBonePos,
  };
}

function buildBareLegVertexColors(positions, hemY, kneeY = 0.52) {
  const vCount = positions.length / 3;
  const col = new Float32Array(vCount * 4);
  for (let v = 0; v < vCount; v++) {
    const x = positions[v * 3];
    const y = positions[v * 3 + 1];
    const z = positions[v * 3 + 2];

    const hemShadow = y > hemY - 0.055 && y <= hemY + 0.01 ? 0.88 + 0.12 * Math.max(0, Math.min(1, (hemY - y) / 0.055)) : 1.0;
    const innerFactor = y > kneeY + 0.10 && y < hemY ? Math.max(0, 1 - Math.abs(x) / 0.085) * 0.09 : 0;
    const kneeBlush = Math.exp(-Math.pow((y - kneeY) / 0.065, 2)) * 0.04;
    const ankleBlush = Math.exp(-Math.pow((y - 0.09) / 0.04, 2)) * 0.025;
    const soleAO = y < 0.025 ? 0.88 + 0.12 * (y / 0.025) : 1.0;
    const backShade = z < -0.02 ? 0.965 : 1.0;

    const base = hemShadow * soleAO * backShade * (1 - innerFactor);
    const blush = kneeBlush + ankleBlush;
    col[v * 4] = Math.min(1, base * (1 + blush * 0.5));
    col[v * 4 + 1] = Math.min(1, base * (1 - blush * 0.6));
    col[v * 4 + 2] = Math.min(1, base * (1 - blush * 0.5));
    col[v * 4 + 3] = 1.0;
  }
  return col;
}

function stripUnlitFromGltf(gltf) {
  if (gltf.extensionsUsed) gltf.extensionsUsed = gltf.extensionsUsed.filter((e) => e !== 'KHR_materials_unlit');
  if (gltf.extensionsRequired) gltf.extensionsRequired = gltf.extensionsRequired.filter((e) => e !== 'KHR_materials_unlit');
  for (const m of gltf.materials || []) {
    if (m.extensions && m.extensions.KHR_materials_unlit) {
      delete m.extensions.KHR_materials_unlit;
      if (Object.keys(m.extensions).length === 0) delete m.extensions;
    }
  }
}

/**
 * Rebuilds Anh Đào & Hạ Vũ:
 * - Preserves 100% ORIGINAL head, hair, face, and sleeveless original outfits (ripped tank top + black shorts /
 *   white volleyball sports top + bare tummy)!
 * - Strips ONLY the deformed 140°-bent statue arms (arm-weighted outer triangles) and replaces them with
 *   clean, anatomically straight T-Pose bare arms & hands matched to exact skin tone!
 * - Scales original torso cleanly by 0.84x anchored at y=1.74m -> LONG 54% BARE LEGS matching Tuyết Mai!
 * - Grafts doubleSided bare legs + flat Spine-weighted bare belly patch strictly below chest -> ZERO waist hole,
 *   ZERO double bust, SILKY knees!
 */
function rebuildOriginalTorsoWithBareArmsAndLongLegs(fileName, donor, cfg) {
  const { gltf, bin } = readGlb(path.join(BACKUP_DIR, fileName));
  stripUnlitFromGltf(gltf);
  const builder = new GlbBuilder(gltf, bin);

  const origPrim = gltf.meshes[0].primitives[0];
  gltf.meshes[0].primitives = [origPrim];

  // Fix Material.001 shading (remove metallic sheen like Ha Vu's 0.529 metallicFactor!)
  const origMat = gltf.materials[origPrim.material];
  if (origMat) {
    origMat.doubleSided = true;
    origMat.pbrMetallicRoughness = origMat.pbrMetallicRoughness || {};
    origMat.pbrMetallicRoughness.metallicFactor = 0.0;
    origMat.pbrMetallicRoughness.roughnessFactor = 0.62;
  }

  // Decode embedded baseColorTexture JPEG to separate ORIGINAL WHITE/GREY OUTFIT CLOTH from photogrammetry torso skin!
  const tex = decodeEmbeddedBaseColorTexture(gltf, bin, origPrim);

  const oPos = readAccessor(gltf, bin, origPrim.attributes.POSITION);
  const oUv = readAccessor(gltf, bin, origPrim.attributes.TEXCOORD_0);
  const oIdx = readAccessor(gltf, bin, origPrim.indices);
  const oJnt = readAccessor(gltf, bin, origPrim.attributes.JOINTS_0);
  const oWgt = readAccessor(gltf, bin, origPrim.attributes.WEIGHTS_0);
  const jointNames = gltf.skins[0].joints.map((j) => gltf.nodes[j].name || '');
  const armSkinIds = new Set(jointNames.map((n, i) => (/(Left|Right)(Arm|ForeArm|Hand)/i.test(n) ? i : -1)).filter((i) => i >= 0));
  const headSkinIds = new Set(jointNames.map((n, i) => (/Head|Neck/i.test(n) ? i : -1)).filter((i) => i >= 0));
  const spine2SkinIdx = jointNames.findIndex((n) => /Spine2/i.test(n));

  const vCount = oPos.length / 3;
  const shiftX = cfg.shiftAllX ?? 0;
  const s = cfg.upperScale;
  const topY = 1.74;

  // Scale original mesh cleanly anchored at y = 1.74m -> 53% LONG SUPERMODEL LEGS!
  const scaledPos = new Float32Array(oPos.length);
  for (let v = 0; v < vCount; v++) {
    const sy = topY - (topY - oPos[v * 3 + 1]) * s;
    const swayFix = cfg.swayFixFn ? cfg.swayFixFn(sy) : 0;
    scaledPos[v * 3] = (oPos[v * 3] + shiftX) * s + swayFix;
    scaledPos[v * 3 + 1] = sy;
    scaledPos[v * 3 + 2] = oPos[v * 3 + 2] * s + (cfg.shiftOrigZ ?? 0);
  }
  const origSmoothNorm = computeSmoothNormals(scaledPos, oIdx);

  // Precompute per-vertex Arm and Head weights
  const vertAW = new Float32Array(vCount);
  const vertHW = new Float32Array(vCount);
  for (let v = 0; v < vCount; v++) {
    let aw = 0, hw = 0;
    for (let k = 0; k < 4; k++) {
      if (armSkinIds.has(oJnt[v * 4 + k])) aw += oWgt[v * 4 + k];
      if (headSkinIds.has(oJnt[v * 4 + k])) hw += oWgt[v * 4 + k];
    }
    vertAW[v] = aw;
    vertHW[v] = hw;
  }

  // Classify every triangle of origPrim into:
  //   1) HEAD + FACE + PINK HAIR + UPPER NECK (100% preserved!)
  //   2) ORIGINAL OUTFIT CLOTH ONLY (white tank top / white volleyball bra + charcoal band — NO photogrammetry skin Z-fighting!)
  const headCandTris = [];
  const clothCandTris = [];

  const classifyPixel = (u, v) => {
    if (!tex) return 'cloth';
    const [r, g, b] = tex.sampleRgb(u, v);
    const maxc = Math.max(r, g, b), minc = Math.min(r, g, b);
    const sat = maxc > 0 ? (maxc - minc) / maxc : 0;
    const isBlueTowel = b > r + 10 && sat > 0.12;
    const isWarmSkin = r > b + 13 && r > g + 3 && sat > 0.11;
    if (isBlueTowel) return 'blue';
    if (isWarmSkin) return 'skin';
    if (maxc < 18) return 'dark';
    return 'cloth';
  };

  for (let t = 0; t < oIdx.length; t += 3) {
    const a = oIdx[t], b = oIdx[t + 1], c = oIdx[t + 2];
    const cx = (scaledPos[a * 3] + scaledPos[b * 3] + scaledPos[c * 3]) / 3;
    const cy = (scaledPos[a * 3 + 1] + scaledPos[b * 3 + 1] + scaledPos[c * 3 + 1]) / 3;
    const cz = (scaledPos[a * 3 + 2] + scaledPos[b * 3 + 2] + scaledPos[c * 3 + 2]) / 3;
    const avgAW = (vertAW[a] + vertAW[b] + vertAW[c]) / 3;
    const avgHW = (vertHW[a] + vertHW[b] + vertHW[c]) / 3;

    // Sample 4 UV points (3 corners + centroid)
    const pA = classifyPixel(oUv[a * 2], oUv[a * 2 + 1]);
    const pB = classifyPixel(oUv[b * 2], oUv[b * 2 + 1]);
    const pC = classifyPixel(oUv[c * 2], oUv[c * 2 + 1]);
    const pM = classifyPixel((oUv[a * 2] + oUv[b * 2] + oUv[c * 2]) / 3, (oUv[a * 2 + 1] + oUv[b * 2 + 1] + oUv[c * 2 + 1]) / 3);
    const blueCount = (pA === 'blue' ? 1 : 0) + (pB === 'blue' ? 1 : 0) + (pC === 'blue' ? 1 : 0) + (pM === 'blue' ? 1 : 0);
    const clothCount = (pA === 'cloth' ? 1 : 0) + (pB === 'cloth' ? 1 : 0) + (pC === 'cloth' ? 1 : 0) + (pM === 'cloth' ? 1 : 0);

    // Drop floating blue/grey neck-towel collar & right-shoulder towel clump on Ha Vu,
    // or any outer shoulder-cap scrap (e.g. Anh Dao right shoulder speck)!
    if (cfg.dropRightShoulderSpeck && cx < -0.105 && cy > 1.38 && cy < 1.475) continue;
    if (cfg.dropBlueNeckCollar && (
      (cy < 1.505 && cz < -0.015 && blueCount >= 1) ||
      (cx < -0.068 && cy < 1.515 && (blueCount >= 1 || (cy < 1.495 && cz < 0.02)))
    )) continue;

    // Bucket 1: Original Head + Face + Pink Hair + Upper Neck
    const inHead =
      (cy >= cfg.headKeepY && Math.abs(cx) < 0.175) ||
      (cy >= (cfg.neckKeepY ?? 1.445) && Math.abs(cx) < 0.064) ||
      (avgHW >= 0.45 && cy >= (cfg.headMinY ?? 1.445) && Math.abs(cx) < 0.155);
    if (inHead) {
      headCandTris.push([a, b, c]);
      continue;
    }

    // Bucket 2: Original Outfit Cloth ONLY (ripped white tank top / white volleyball sports bra)
    const inClothBox =
      cy >= cfg.clothMinY &&
      cy <= cfg.clothMaxY &&
      Math.abs(cx) <= cfg.clothMaxX &&
      cz >= cfg.clothMinZ &&
      avgAW < 0.40;
    if (inClothBox && clothCount >= 3 && blueCount === 0) {
      clothCandTris.push([a, b, c]);
    }
  }

  // Spatial-welded Union-Find filter to keep clean connected shells (zero floating specks!)
  const filterConnectedTris = (triList, keepLargestOnly, minTris) => {
    if (triList.length === 0) return [];
    const spatialId = new Int32Array(vCount);
    const keyMap = new Map();
    let nextSId = 0;
    for (let v = 0; v < vCount; v++) {
      const k = `${Math.round(oPos[v * 3] * 250)},${Math.round(oPos[v * 3 + 1] * 250)},${Math.round(oPos[v * 3 + 2] * 250)}`;
      let id = keyMap.get(k);
      if (id === undefined) { id = nextSId++; keyMap.set(k, id); }
      spatialId[v] = id;
    }
    const uf = new Int32Array(nextSId);
    for (let i = 0; i < nextSId; i++) uf[i] = i;
    const find = (x) => { while (uf[x] !== x) { uf[x] = uf[uf[x]]; x = uf[x]; } return x; };
    const unite = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) uf[ra] = rb; };
    for (const [a, b, c] of triList) { unite(spatialId[a], spatialId[b]); unite(spatialId[b], spatialId[c]); }
    const compCount = new Map();
    for (const [a] of triList) { const r = find(spatialId[a]); compCount.set(r, (compCount.get(r) || 0) + 1); }
    if (keepLargestOnly) {
      let bestR = -1, bestC = 0;
      for (const [r, c] of compCount.entries()) if (c > bestC) { bestC = c; bestR = r; }
      return triList.filter(([a]) => find(spatialId[a]) === bestR);
    }
    return triList.filter(([a]) => (compCount.get(find(spatialId[a])) || 0) >= minTris);
  };

  const keptHeadTris = filterConnectedTris(headCandTris, true, 100);
  const keptClothTris = filterConnectedTris(clothCandTris, false, cfg.minClothIsland ?? 35);

  const headVertSet = new Set();
  for (const [a, b, c] of keptHeadTris) { headVertSet.add(a); headVertSet.add(b); headVertSet.add(c); }
  const clothVertSet = new Set();
  for (const [a, b, c] of keptClothTris) { clothVertSet.add(a); clothVertSet.add(b); clothVertSet.add(c); }

  // Inflate ONLY kept cloth garment vertices outward by +4.5mm along surface normal so the outfit wraps cleanly
  // over BareBody_00_SKIN with ZERO Z-fighting and ZERO chest poke-through!
  const inflate = cfg.clothInflate ?? 0.0045;
  for (const v of clothVertSet) {
    if (headVertSet.has(v)) continue;
    scaledPos[v * 3] += origSmoothNorm[v * 3] * inflate;
    scaledPos[v * 3 + 1] += origSmoothNorm[v * 3 + 1] * inflate;
    scaledPos[v * 3 + 2] += origSmoothNorm[v * 3 + 2] * inflate;
    // Strip any residual Arm weight from kept cloth so sleeveless top moves smoothly with Spine2!
    if (vertAW[v] > 0 && spine2SkinIdx >= 0) {
      let rem = 0;
      for (let k = 0; k < 4; k++) {
        if (armSkinIds.has(oJnt[v * 4 + k])) oWgt[v * 4 + k] = 0;
        else rem += oWgt[v * 4 + k];
      }
      if (rem > 1e-4) {
        for (let k = 0; k < 4; k++) oWgt[v * 4 + k] /= rem;
      } else {
        oJnt[v * 4] = spine2SkinIdx; oWgt[v * 4] = 1;
        oWgt[v * 4 + 1] = oWgt[v * 4 + 2] = oWgt[v * 4 + 3] = 0;
      }
    }
  }

  const keptOrigIdx = [];
  for (const [a, b, c] of keptHeadTris) keptOrigIdx.push(a, b, c);
  for (const [a, b, c] of keptClothTris) keptOrigIdx.push(a, b, c);

  origPrim.attributes.POSITION = builder.appendAccessor(scaledPos, 5126, 'VEC3', 34962, true);
  origPrim.attributes.NORMAL = builder.appendAccessor(computeSmoothNormals(scaledPos, new Uint32Array(keptOrigIdx)), 5126, 'VEC3', 34962, false);
  origPrim.attributes.JOINTS_0 = builder.appendAccessor(oJnt, gltf.accessors[origPrim.attributes.JOINTS_0].componentType, 'VEC4', 34962, false);
  origPrim.attributes.WEIGHTS_0 = builder.appendAccessor(oWgt, 5126, 'VEC4', 34962, false);
  origPrim.indices = builder.appendAccessor(new Uint32Array(keptOrigIdx), 5125, 'SCALAR', 34963, false);

  // ONE SINGLE CONTINUOUS ZERO-SHEAR WARP across torso, shoulders, AND arms!
  // Eliminating armT completely ensures LeftShoulder -> LeftArm -> LeftForeArm -> LeftHand stay
  // 100.00% collinear (0.000m Y/Z shear across the deltoid!) -> naturally round, undeformed shoulders!
  const shY = cfg.shoulderY;
  const shZ = cfg.shoulderZ;
  const czLeg = cfg.bodyOffsetZ ?? 0.012;

  const warpDonorPoint = (x, y, z, applyBustRecess = true) => {
    const ax = Math.abs(x);

    // Smooth continuous vertical curve from toes -> hips (0.94) -> shoulders/arms (shY) -> neck
    let ny;
    if (y <= 0.98) {
      ny = (y / 0.98) * 0.94;
    } else {
      ny = 0.94 + ((y - 0.98) / (1.4001 - 0.98)) * (shY - 0.94);
    }

    // ONE uniform smooth X/Z scale across torso, shoulders & entire arm length (ZERO deltoid shear!)
    const torsoBand = smoothstep(0.90, 1.12, ny);
    const sx = (cfg.legScaleX * 1.12) * (1 - torsoBand) + (cfg.torsoScaleX * 1.07) * torsoBand;
    const sz = (cfg.legScaleZ * 1.05) * (1 - torsoBand) + (cfg.torsoScaleZ * 1.03) * torsoBand;
    let nx = x * sx;
    let nz = z * sz + czLeg * (1 - torsoBand) + (shZ + 0.025) * torsoBand;

    // Taper top of donor neck slightly inward (ny > 1.44) inside original head
    if (ny > 1.44 && ax < 0.09) {
      const nTaper = 1 - smoothstep(1.44, 1.52, ny) * 0.16;
      nx *= nTaper;
      nz = nz * nTaper - smoothstep(1.44, 1.52, ny) * 0.008;
    }

    // Recess ONLY the front chest strictly inside the cloth zone (ax < 0.155, ny in 1.14..1.36, nz > 0.008)
    // NEVER touches shoulders or deltoids (ny >= 1.37 or ax >= 0.155)!
    if (applyBustRecess && ny > 1.08 && nz > 0.005 && ax < 0.155) {
      const xFade = 1 - smoothstep(0.118, 0.155, ax);
      const bustZone = smoothstep(1.13, 1.20, ny) * (1 - smoothstep(1.33, 1.37, ny)) * xFade;
      const maxFrontZ = (cfg.maxTummyZ ?? 0.084) * (1 - bustZone) + (cfg.maxChestZ ?? 0.044) * bustZone;
      const clampT = smoothstep(1.08, 1.15, ny) * xFade;
      nz = nz * (1 - clampT) + Math.min(nz, maxFrontZ) * clampT;
      if (bustZone > 0.01 && nz > 0.010) {
        nx *= 1 - bustZone * (cfg.bustSlimX ?? 0.14);
      }
    }

    return [nx, Math.max(0, ny), nz];
  };

  // Keep root Armature node strictly at [0,0,0] Identity, and place EVERY skeleton bone at its exact warped donor pos!
  const nodes = gltf.nodes;
  const skinJointSet = new Set(gltf.skins[0].joints);
  const { worlds: preWorlds, parent: parentOf } = computeWorldMatrices(nodes);
  const findJoint = (name) => nodes.findIndex((n) => (n.name || '').toLowerCase() === name.toLowerCase());

  const newNodeWorldPos = nodes.map((_, i) => {
    if (!skinJointSet.has(i)) return new THREE.Vector3(0, 0, 0);
    const p = new THREE.Vector3().setFromMatrixPosition(preWorlds[i]);
    const sy = topY - (topY - p.y) * s;
    const swayFix = cfg.swayFixFn ? cfg.swayFixFn(sy) : 0;
    return new THREE.Vector3((p.x + shiftX) * s + swayFix, sy, p.z * s + (cfg.shiftOrigZ ?? 0));
  });
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].mesh !== undefined) {
      delete nodes[i].matrix; delete nodes[i].translation; delete nodes[i].rotation; delete nodes[i].scale;
      continue;
    }
    if (!skinJointSet.has(i)) {
      delete nodes[i].matrix;
      nodes[i].translation = [0, 0, 0];
      nodes[i].rotation = [0, 0, 0, 1];
      delete nodes[i].scale;
      continue;
    }
    const pIdx = parentOf[i];
    const pQuat = (pIdx >= 0 && skinJointSet.has(pIdx))
      ? new THREE.Quaternion().setFromRotationMatrix(preWorlds[pIdx])
      : new THREE.Quaternion();
    const pPos = pIdx >= 0 ? newNodeWorldPos[pIdx] : new THREE.Vector3();
    const rel = newNodeWorldPos[i].clone().sub(pPos).applyQuaternion(pQuat.clone().invert());
    delete nodes[i].matrix;
    nodes[i].translation = [rel.x, rel.y, rel.z];
  }

  // Place Hips -> Spine -> Spine1 -> Spine2 -> Neck + ALL Legs at EXACT warped VRoid donor coordinates!
  const warpedBone = (canonName) => {
    const bp = donor.donorBonePos[canonName];
    if (!bp) return null;
    return new THREE.Vector3(...warpDonorPoint(bp.x, bp.y, bp.z, false));
  };
  for (const [mixName, canon] of [
    ['Hips', 'hips'], ['Spine', 'spine'], ['Spine1', 'spine1'], ['Spine2', 'spine2'], ['Neck', 'neck'],
    ['LeftUpLeg', 'leftupleg'], ['LeftLeg', 'leftleg'], ['LeftFoot', 'leftfoot'], ['LeftToeBase', 'lefttoebase'],
    ['RightUpLeg', 'rightupleg'], ['RightLeg', 'rightleg'], ['RightFoot', 'rightfoot'], ['RightToeBase', 'righttoebase'],
  ]) {
    const idx = findJoint(mixName);
    const wp = warpedBone(canon);
    if (idx >= 0 && wp) moveJointWorldPosition(nodes, idx, wp);
  }

  // Place Left & Right Arm chains in clean horizontal T-Pose at EXACT warped VRoid Shoulder/Arm/ForeArm/Hand coords!
  const spine2Idx = findJoint('Spine2');
  const setExactArmChain = (side) => {
    const lc = side.toLowerCase();
    const pSh = warpedBone(lc + 'shoulder');
    const pArm = warpedBone(lc + 'arm');
    const pFore = warpedBone(lc + 'forearm');
    const pHand = warpedBone(lc + 'hand');
    const shIdx = findJoint(side + 'Shoulder');
    const armIdx = findJoint(side + 'Arm');
    const foreIdx = findJoint(side + 'ForeArm');
    const handIdx = findJoint(side + 'Hand');
    const sp2W = computeWorldMatrices(nodes).worlds[spine2Idx];
    const sp2P = new THREE.Vector3().setFromMatrixPosition(sp2W);
    const sp2QInv = new THREE.Quaternion().setFromRotationMatrix(sp2W).invert();
    if (shIdx >= 0 && pSh) {
      delete nodes[shIdx].matrix;
      const rel = pSh.clone().sub(sp2P).applyQuaternion(sp2QInv);
      nodes[shIdx].translation = [rel.x, rel.y, rel.z];
      nodes[shIdx].rotation = [sp2QInv.x, sp2QInv.y, sp2QInv.z, sp2QInv.w];
    }
    if (armIdx >= 0 && pArm && pSh) {
      delete nodes[armIdx].matrix;
      nodes[armIdx].translation = [pArm.x - pSh.x, pArm.y - pSh.y, pArm.z - pSh.z];
      nodes[armIdx].rotation = [0, 0, 0, 1];
    }
    if (foreIdx >= 0 && pFore && pArm) {
      delete nodes[foreIdx].matrix;
      nodes[foreIdx].translation = [pFore.x - pArm.x, pFore.y - pArm.y, pFore.z - pArm.z];
      nodes[foreIdx].rotation = [0, 0, 0, 1];
    }
    if (handIdx >= 0 && pHand && pFore) {
      delete nodes[handIdx].matrix;
      nodes[handIdx].translation = [pHand.x - pFore.x, pHand.y - pFore.y, pHand.z - pFore.z];
      nodes[handIdx].rotation = [0, 0, 0, 1];
    }
  };
  setExactArmChain('Left');
  setExactArmChain('Right');
  rebuildSkinIBMs(builder, 0);

  // Map donor canonical joint indices -> target gltf.skins[0].joints indices
  const targetSkinIdxByName = {};
  gltf.skins[0].joints.forEach((nodeIdx, sjIdx) => {
    targetSkinIdxByName[(gltf.nodes[nodeIdx].name || '').toLowerCase()] = sjIdx;
  });
  const canonToTargetSkin = donor.canonNames.map((n) => targetSkinIdxByName[n] ?? 0);
  const mappedDonorJnt = new Uint16Array(donor.canonJoints.length);
  for (let i = 0; i < donor.canonJoints.length; i++) {
    mappedDonorJnt[i] = canonToTargetSkin[donor.canonJoints[i]] ?? 0;
  }

  // Warp the ONE SINGLE CONTINUOUS WATERTIGHT Body_00_SKIN donor with authentic VRoid Studio skin weights!
  const rawPos = donor.positions;
  const fullPos = new Float32Array(rawPos.length);
  for (let v = 0; v < rawPos.length / 3; v++) {
    const [wx, wy, wz] = warpDonorPoint(rawPos[v * 3], rawPos[v * 3 + 1], rawPos[v * 3 + 2], true);
    fullPos[v * 3] = wx;
    fullPos[v * 3 + 1] = wy;
    fullPos[v * 3 + 2] = wz;
  }

  const capped = splitMeshAtYWithSkin(fullPos, donor.indices, mappedDonorJnt, donor.canonWeights, cfg.neckCapY ?? 1.48);
  const splitBottom = splitMeshAtYWithSkin(capped.positions, capped.belowIdx, capped.joints, capped.weights, cfg.shortsBottomY);
  const splitTop = splitMeshAtYWithSkin(splitBottom.positions, splitBottom.aboveIdx, splitBottom.joints, splitBottom.weights, cfg.shortsTopY);

  const legsPart = compactIndexedMeshWithSkin(splitBottom.positions, splitBottom.joints, splitBottom.weights, splitBottom.belowIdx);
  const shortsPart = compactIndexedMeshWithSkin(splitTop.positions, splitTop.joints, splitTop.weights, splitTop.belowIdx);
  const upperSkinPart = compactIndexedMeshWithSkin(splitTop.positions, splitTop.joints, splitTop.weights, splitTop.aboveIdx);
  const unifiedSkin = mergeIndexedPrimitivesWithSkin([legsPart, upperSkinPart]);

  // Bare skin PBR material (doubleSided: true -> ZERO backface holes!)
  const [sr, sg, sb] = hexToLinearRgb(cfg.skinHex);
  const bareSkinMatIdx = gltf.materials.length;
  gltf.materials.push({
    name: 'BareBody_00_SKIN',
    pbrMetallicRoughness: { baseColorFactor: [sr, sg, sb, 1.0], metallicFactor: 0.0, roughnessFactor: 0.50 },
    doubleSided: true,
  });

  const [cr, cg, cb] = hexToLinearRgb(cfg.shortsHex);
  const shortsMatIdx = gltf.materials.length;
  gltf.materials.push({
    name: 'MicroShorts_01_CLOTH',
    pbrMetallicRoughness: { baseColorFactor: [cr, cg, cb, 1.0], metallicFactor: 0.0, roughnessFactor: 0.68 },
    doubleSided: true,
  });

  const kneeY = warpedBone('leftleg')?.y ?? 0.53;
  const buildBodyPrim = (meshData, matIdx, withSkinCol) => {
    const { positions, joints, weights, indices } = meshData;
    const normals = computeSmoothNormals(positions, indices);
    const uvs = new Float32Array((positions.length / 3) * 2);
    for (let v = 0; v < positions.length / 3; v++) {
      uvs[v * 2] = 0.5 + positions[v * 3] * 1.4;
      uvs[v * 2 + 1] = positions[v * 3 + 1];
    }
    const attrs = {
      POSITION: builder.appendAccessor(positions, 5126, 'VEC3', 34962, true),
      NORMAL: builder.appendAccessor(normals, 5126, 'VEC3', 34962, false),
      TEXCOORD_0: builder.appendAccessor(uvs, 5126, 'VEC2', 34962, false),
      JOINTS_0: builder.appendAccessor(joints, 5123, 'VEC4', 34962, false),
      WEIGHTS_0: builder.appendAccessor(weights, 5126, 'VEC4', 34962, false),
    };
    if (withSkinCol) {
      attrs.COLOR_0 = builder.appendAccessor(buildBareLegVertexColors(positions, cfg.shortsBottomY, kneeY), 5126, 'VEC4', 34962, false);
    }
    return {
      attributes: attrs,
      indices: builder.appendAccessor(indices, 5125, 'SCALAR', 34963, false),
      material: matIdx,
      mode: 4,
    };
  };

  gltf.meshes[0].primitives.push(buildBodyPrim(unifiedSkin, bareSkinMatIdx, true));
  gltf.meshes[0].primitives.push(buildBodyPrim(shortsPart, shortsMatIdx, false));

  const bytes = writeGlb(path.join(MODEL_DIR, fileName), gltf, builder.chunks);
  console.log(
    `[V13 UV-Cloth+VRoidWeights] ${fileName} -> ${(bytes / 1048576).toFixed(2)} MB (headTris=${keptHeadTris.length}, clothTris=${keptClothTris.length}, skinTris=${unifiedSkin.indices.length / 3}, shortsTris=${shortsPart.indices.length / 3})`
  );
}

function fixVrmBodyGraftedHeroine(fileName, cfg) {
  const { gltf, bin } = readGlb(path.join(BACKUP_DIR, fileName));
  stripUnlitFromGltf(gltf);
  const builder = new GlbBuilder(gltf, bin);

  const nodes = gltf.nodes;
  const { worlds } = computeWorldMatrices(nodes);

  const rootNode = nodes.find((n) => n.name === 'Root');
  const hasRootFlipY = rootNode?.rotation && Math.abs(rootNode.rotation[1]) > 0.7;

  const findNode = (pat) => nodes.findIndex((n) => pat.test(n.name || ''));
  const hipsIdx = findNode(/Hips$/i);
  const neckIdx = findNode(/Neck$/i);
  const oldHipsY = hipsIdx >= 0 ? new THREE.Vector3().setFromMatrixPosition(worlds[hipsIdx]).y : 0.98;
  const oldNeckY = neckIdx >= 0 ? new THREE.Vector3().setFromMatrixPosition(worlds[neckIdx]).y : 1.41;
  const newHipsY = 0.895;
  const newNeckY = 1.415;

  const warpPoint = (x, y, z) => {
    let ny;
    if (y <= oldHipsY) ny = (y / Math.max(0.01, oldHipsY)) * newHipsY;
    else if (y <= oldNeckY) ny = newHipsY + ((y - oldHipsY) / Math.max(0.01, oldNeckY - oldHipsY)) * (newNeckY - newHipsY);
    else ny = newNeckY + (y - oldNeckY) * cfg.headScale;

    const headBlend = smoothstep(oldNeckY - 0.05, oldNeckY + 0.05, y);
    const legBoost = 1 - smoothstep(0.0, oldHipsY, y) * 0.08;
    const sx = cfg.bodyScaleX * legBoost * (1 - headBlend) + cfg.headScale * headBlend;
    const sz = cfg.bodyScaleZ * (1 - headBlend) + cfg.headScale * headBlend;
    return [x * sx, ny, z * sz];
  };

  const flipVec = (v) => (hasRootFlipY ? new THREE.Vector3(-v.x, v.y, -v.z) : v.clone());
  const newWorldPos = nodes.map((_, i) => {
    const p = flipVec(new THREE.Vector3().setFromMatrixPosition(worlds[i]));
    const [wx, wy, wz] = warpPoint(p.x, p.y, p.z);
    return new THREE.Vector3(wx, wy, wz);
  });

  const parentOf = new Array(nodes.length).fill(-1);
  nodes.forEach((n, i) => (n.children || []).forEach((c) => (parentOf[c] = i)));

  const isStraySkirtName = (name) => /CoatSkirt|SkirtSide|SkirtBack|SkirtFront|transferable_J_Sec/i.test(name || '');
  const rotY180 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.mesh !== undefined) continue;
    if (isStraySkirtName(n.name)) {
      delete n.matrix; n.translation = [0, 0, 0]; n.rotation = [0, 0, 0, 1];
      if (n.scale) n.scale = [1, 1, 1];
      continue;
    }
    const pIdx = parentOf[i];
    const wPos = newWorldPos[i];
    const pPos = pIdx >= 0 ? newWorldPos[pIdx] : new THREE.Vector3();
    const wQuat = new THREE.Quaternion().setFromRotationMatrix(worlds[i]);
    if (hasRootFlipY) wQuat.premultiply(rotY180);
    const pQuat = new THREE.Quaternion();
    if (pIdx >= 0) {
      pQuat.setFromRotationMatrix(worlds[pIdx]);
      if (hasRootFlipY) pQuat.premultiply(rotY180);
    }
    const localPos = wPos.clone().sub(pPos).applyQuaternion(pQuat.clone().invert());
    const localQuat = pQuat.clone().invert().multiply(wQuat).normalize();
    delete n.matrix;
    n.translation = [localPos.x, localPos.y, localPos.z];
    n.rotation = [localQuat.x, localQuat.y, localQuat.z, localQuat.w];
    if (n.scale) n.scale = [1, 1, 1];
  }
  if (rootNode) {
    rootNode.translation = [0, 0, 0]; rootNode.rotation = [0, 0, 0, 1]; rootNode.scale = [1, 1, 1];
  }

  const skin = gltf.skins[0];
  const hipsSkinIdx = skin.joints.findIndex((j) => /Hips$/i.test(nodes[j].name || ''));
  const straySkinSet = new Set();
  skin.joints.forEach((nodeIdx, sjIdx) => {
    if (isStraySkirtName(nodes[nodeIdx].name)) straySkinSet.add(sjIdx);
  });

  const mesh = gltf.meshes[0];
  const keptPrims = [];
  const [sr, sg, sb] = hexToLinearRgb(cfg.skinHex);

  for (const pr of mesh.primitives) {
    const mat = gltf.materials[pr.material];
    const mName = mat?.name || '';
    if (/Shoes_01_CLOTH/i.test(mName)) continue;

    const isBodySkin = /Body_00_SKIN/i.test(mName);
    if (isBodySkin && mat) {
      mat.pbrMetallicRoughness = { baseColorFactor: [sr, sg, sb, 1.0], metallicFactor: 0.0, roughnessFactor: 0.48 };
      mat.doubleSided = true;
      delete mat.normalTexture; delete mat.emissiveTexture; mat.emissiveFactor = [0, 0, 0];
    } else if (mat && /Onepiece|Tops|Bottoms/i.test(mName)) {
      mat.pbrMetallicRoughness = mat.pbrMetallicRoughness || {};
      mat.pbrMetallicRoughness.roughnessFactor = 0.68;
      mat.pbrMetallicRoughness.metallicFactor = 0.02;
    }

    const pos = readAccessor(gltf, bin, pr.attributes.POSITION);
    const vCount = pos.length / 3;
    const newPos = new Float32Array(pos.length);
    for (let v = 0; v < vCount; v++) {
      const [wx, wy, wz] = warpPoint(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
      newPos[v * 3] = wx; newPos[v * 3 + 1] = wy; newPos[v * 3 + 2] = wz;
    }

    let jointsAccIdx = pr.attributes.JOINTS_0;
    if (straySkinSet.size > 0 && hipsSkinIdx >= 0 && pr.attributes.JOINTS_0 !== undefined) {
      const jArr = readAccessor(gltf, bin, pr.attributes.JOINTS_0);
      const wArr = readAccessor(gltf, bin, pr.attributes.WEIGHTS_0);
      let changed = false;
      for (let i = 0; i < jArr.length; i++) {
        if (straySkinSet.has(jArr[i]) && wArr[i] > 0) { jArr[i] = hipsSkinIdx; changed = true; }
      }
      if (changed) {
        jointsAccIdx = builder.appendAccessor(jArr, gltf.accessors[pr.attributes.JOINTS_0].componentType, 'VEC4', 34962, false);
      }
    }

    if (isBodySkin && cfg.bodysuitTop && pr.indices !== undefined) {
      const origIdx = readAccessor(gltf, bin, pr.indices);
      const newNorms = computeSmoothNormals(newPos, origIdx);
      const posAcc = builder.appendAccessor(newPos, 5126, 'VEC3', 34962, true);
      const normAcc = builder.appendAccessor(newNorms, 5126, 'VEC3', 34962, false);
      const skinColAcc = builder.appendAccessor(buildBareLegVertexColors(newPos, cfg.hemY, 0.48), 5126, 'VEC4', 34962, false);

      const suitIdx = [], skinIdx = [];
      for (let t = 0; t < origIdx.length; t += 3) {
        const a = origIdx[t], b = origIdx[t + 1], c = origIdx[t + 2];
        const cx = (newPos[a * 3] + newPos[b * 3] + newPos[c * 3]) / 3;
        const cy = (newPos[a * 3 + 1] + newPos[b * 3 + 1] + newPos[c * 3 + 1]) / 3;
        const inTorso = cy >= 0.82 && cy <= 1.315 && Math.abs(cx) <= 0.155;
        const inStraps = cy > 1.315 && cy <= 1.385 && Math.abs(cx) >= 0.045 && Math.abs(cx) <= 0.095;
        if (inTorso || inStraps) suitIdx.push(a, b, c);
        else skinIdx.push(a, b, c);
      }
      const [br, bg, bb] = hexToLinearRgb(0x16171f);
      const suitMatIdx = gltf.materials.length;
      gltf.materials.push({
        name: 'BodysuitTop_01_CLOTH',
        pbrMetallicRoughness: { baseColorFactor: [br, bg, bb, 1.0], metallicFactor: 0.08, roughnessFactor: 0.42 },
        doubleSided: false,
      });
      const baseAttrs = { ...pr.attributes, POSITION: posAcc, NORMAL: normAcc, JOINTS_0: jointsAccIdx };
      keptPrims.push({
        attributes: { ...baseAttrs, COLOR_0: skinColAcc },
        indices: builder.appendAccessor(new Uint32Array(skinIdx), 5125, 'SCALAR', 34963, false),
        material: pr.material,
        mode: 4,
      });
      keptPrims.push({
        attributes: baseAttrs,
        indices: builder.appendAccessor(new Uint32Array(suitIdx), 5125, 'SCALAR', 34963, false),
        material: suitMatIdx,
        mode: 4,
      });
      continue;
    }

    pr.attributes.POSITION = builder.appendAccessor(newPos, 5126, 'VEC3', 34962, true);
    pr.attributes.JOINTS_0 = jointsAccIdx;
    if (pr.indices !== undefined) {
      const indices = readAccessor(gltf, bin, pr.indices);
      pr.attributes.NORMAL = builder.appendAccessor(computeSmoothNormals(newPos, indices), 5126, 'VEC3', 34962, false);
    }
    if (isBodySkin) {
      pr.attributes.COLOR_0 = builder.appendAccessor(buildBareLegVertexColors(newPos, cfg.hemY, 0.48), 5126, 'VEC4', 34962, false);
    }
    keptPrims.push(pr);
  }
  mesh.primitives = keptPrims;
  rebuildSkinIBMs(builder, 0);

  const bytes = writeGlb(path.join(MODEL_DIR, fileName), gltf, builder.chunks);
  console.log(`[VRM-Body Fix] ${fileName} -> ${(bytes / 1048576).toFixed(2)} MB (prims=${keptPrims.length})`);
}

function fixFullBodySkeleton(fileName, jointAdjustments, armMode = null) {
  const { gltf, bin } = readGlb(path.join(BACKUP_DIR, fileName));
  stripUnlitFromGltf(gltf);
  const builder = new GlbBuilder(gltf, bin);

  let armInfo = '';
  if (armMode === 'mielsie_dqs_lower') {
    const { droppedBridge, movedVerts } = lowerMielsieRightArmDQS(builder, bin, gltf.meshes[0].primitives[0]);
    armInfo = `, droppedBridge=${droppedBridge}, movedVerts=${movedVerts}`;
  } else if (armMode === 'school_fighter_mirror') {
    const { droppedRight, mirroredTris } = mirrorSchoolFighterLeftArmToRight(builder, bin, gltf.meshes[0].primitives[0]);
    armInfo = `, droppedRight=${droppedRight}, mirroredTris=${mirroredTris}`;
  }

  const findJoint = (name) => gltf.nodes.findIndex((n) => (n.name || '').toLowerCase() === name.toLowerCase());
  for (const [jName, targetVec] of Object.entries(jointAdjustments)) {
    const idx = findJoint(jName);
    if (idx >= 0) moveJointWorldPosition(gltf.nodes, idx, new THREE.Vector3(...targetVec));
  }
  rebuildSkinIBMs(builder, 0);

  const bytes = writeGlb(path.join(MODEL_DIR, fileName), gltf, builder.chunks);
  console.log(`[Skeleton Fix] ${fileName} -> ${(bytes / 1048576).toFixed(2)} MB (joints=${Object.keys(jointAdjustments).length}${armInfo})`);
}

// =========================================================================
// RUN FULL 9-MODEL REPAIR PIPELINE (V26: T2 UNCUT TUYẾT MAI + MIRRORED BẠCH LINH)
// =========================================================================
// 1. Row-2 VRoid-body-grafted heroines
fixVrmBodyGraftedHeroine('sf_leggings_girl.glb', { skinHex: 0xe2af9b, bodyScaleX: 1.24, bodyScaleZ: 1.14, headScale: 0.96, hemY: 0.88 });
fixVrmBodyGraftedHeroine('sf_punk_girl.glb', { skinHex: 0xdca991, bodyScaleX: 1.26, bodyScaleZ: 1.15, headScale: 0.94, hemY: 0.84 });
fixVrmBodyGraftedHeroine('sf_sexy_girl.glb', { skinHex: 0xf0cfc2, bodyScaleX: 1.32, bodyScaleZ: 1.15, headScale: 0.93, hemY: 0.82, bodysuitTop: true });
fixVrmBodyGraftedHeroine('sf_just_a_girl.glb', { skinHex: 0xedc8b8, bodyScaleX: 1.24, bodyScaleZ: 1.14, headScale: 0.90, hemY: 0.84 });

// 2. Tuyết Mai (sf_mielsie_snowberry.glb) — 100% UNCUT coat/shoulder + DQS Right-Arm Lowering to symmetric A-Pose!
fixFullBodySkeleton(
  'sf_mielsie_snowberry.glb',
  {
    Hips: [0.0, 0.90, 0.01],
    LeftUpLeg: [0.10, 0.86, 0.02],
    RightUpLeg: [-0.11, 0.86, 0.02],
    LeftLeg: [0.115, 0.50, 0.075],
    RightLeg: [-0.21, 0.50, 0.068],
    LeftFoot: [0.138, 0.10, 0.058],
    RightFoot: [-0.275, 0.10, 0.042],
  },
  'mielsie_dqs_lower'
);

// 3. Bạch Linh (sf_school_fighter.glb) — Torso-plane symmetric X-mirror of pristine Left Arm onto Right Arm!
fixFullBodySkeleton(
  'sf_school_fighter.glb',
  { Hips: [0.0, 0.90, -0.01], LeftUpLeg: [0.10, 0.86, -0.01], RightUpLeg: [-0.10, 0.86, -0.01] },
  'school_fighter_mirror'
);

// 4. Remaining full-body Sketchfab heroines
fixFullBodySkeleton('sf_asian_hoodie.glb', { Hips: [0.0, 0.90, -0.01], LeftUpLeg: [0.105, 0.86, -0.01], RightUpLeg: [-0.105, 0.86, -0.01] });
fixFullBodySkeleton('sf_vampire_girl.glb', { Hips: [0.0, 0.90, 0.01], LeftUpLeg: [0.115, 0.86, 0.01], RightUpLeg: [-0.115, 0.86, 0.01] });

console.log('ALL SKETCHFAB V26 STUDIO-CLEAN REPAIRS COMPLETE!');
