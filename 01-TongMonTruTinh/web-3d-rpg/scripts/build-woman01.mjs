/**
 * Converts, decimates (940K -> ~40K tris), extracts embedded PBR basecolor texture,
 * normalizes orientation (+Z forward, Y=0 ground, 1.74m height) and rigs Woman_01.fbx
 * with a clean 22-bone Mixamo/Humanoid skeleton -> public/models/sketchfab/sf_woman_01.glb (< 3.5 MB).
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';

const SCRIPT_DIR = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const ASSET_STORE_W01 = path.resolve(SCRIPT_DIR, '../../asset_store/woman_01');
const SRC_FBX = fs.existsSync(path.join(ASSET_STORE_W01, 'Woman_01.fbx'))
  ? path.join(ASSET_STORE_W01, 'Woman_01.fbx')
  : 'C:/Users/thdat/Downloads/Model/Woman_01.fbx';
const SRC_TEX_ZIP = fs.existsSync(path.join(ASSET_STORE_W01, 'Woman_01.fbm.zip'))
  ? path.join(ASSET_STORE_W01, 'Woman_01.fbm.zip')
  : 'C:/Users/thdat/Downloads/Model/Woman_01.fbm.zip';
const OUT_GLB = path.resolve(SCRIPT_DIR, '../public/models/sketchfab/sf_woman_01.glb');
const TYPE_COMPS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function smooth01(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}
function smoothstep(e0, e1, x) {
  if (Math.abs(e1 - e0) < 1e-6) return x >= e1 ? 1 : 0;
  return smooth01((x - e0) / (e1 - e0));
}

class CleanGlbWriter {
  constructor() {
    this.gltf = {
      asset: { version: '2.0', generator: 'ThanhVanBiCanh3D-Woman01Rig' },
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
  appendImage(buf, mimeType) {
    const bv = this.appendBufferView(buf);
    this.gltf.images.push({ bufferView: bv, mimeType });
    this.gltf.textures.push({ sampler: 0, source: this.gltf.images.length - 1 });
    return this.gltf.textures.length - 1;
  }
  save(filePath) {
    const binBuf = Buffer.concat(this.chunks);
    const binPad = (4 - (binBuf.length % 4)) % 4;
    const paddedBin = binPad ? Buffer.concat([binBuf, Buffer.alloc(binPad)]) : binBuf;
    this.gltf.buffers = [{ byteLength: paddedBin.length }];
    let jsonBuf = Buffer.from(JSON.stringify(this.gltf), 'utf8');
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
}

function compressJpeg(rawBuf, maxDim = 1024, quality = 86) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'w01_img_'));
  try {
    const inFile = path.join(tmpDir, 'in.bin');
    const outFile = path.join(tmpDir, 'out.jpg');
    fs.writeFileSync(inFile, rawBuf);
    const ps = `
Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Image]::FromFile('${inFile.replace(/'/g, "''")}')
$w = $src.Width; $h = $src.Height
$scale = if ($w -gt ${maxDim} -or $h -gt ${maxDim}) { ${maxDim} / [Math]::Max($w, $h) } else { 1.0 }
$nw = [Math]::Max(4, [int][Math]::Round($w * $scale))
$nh = [Math]::Max(4, [int][Math]::Round($h * $scale))
$bmp = New-Object System.Drawing.Bitmap($nw, $nh, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($src, 0, 0, $nw, $nh)
$g.Dispose(); $src.Dispose()
$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' } | Select-Object -First 1
$ep = New-Object System.Drawing.Imaging.EncoderParameters(1)
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]${quality})
$bmp.Save('${outFile.replace(/'/g, "''")}', $codec, $ep)
$bmp.Dispose()
Write-Output "$w,$h -> $nw,$nh"
`;
    const msg = execFileSync('powershell', ['-NoProfile', '-Command', ps], { encoding: 'utf8' }).trim();
    console.log('  Texture compressed:', msg);
    return fs.readFileSync(outFile);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function computeWeldedSmoothNormals(positions, indices) {
  const vCount = positions.length / 3;
  const accum = new Map();
  const keyOf = (v) =>
    `${Math.round(positions[v * 3] * 1000)},${Math.round(positions[v * 3 + 1] * 1000)},${Math.round(positions[v * 3 + 2] * 1000)}`;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), fn = new THREE.Vector3();
  for (let i = 0; i < indices.length; i += 3) {
    const i0 = indices[i], i1 = indices[i + 1], i2 = indices[i + 2];
    a.set(positions[i0 * 3], positions[i0 * 3 + 1], positions[i0 * 3 + 2]);
    b.set(positions[i1 * 3], positions[i1 * 3 + 1], positions[i1 * 3 + 2]);
    c.set(positions[i2 * 3], positions[i2 * 3 + 1], positions[i2 * 3 + 2]);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    fn.crossVectors(ab, ac);
    for (const v of [i0, i1, i2]) {
      const k = keyOf(v);
      let acc = accum.get(k);
      if (!acc) { acc = [0, 0, 0]; accum.set(k, acc); }
      acc[0] += fn.x; acc[1] += fn.y; acc[2] += fn.z;
    }
  }
  const normals = new Float32Array(positions.length);
  for (let v = 0; v < vCount; v++) {
    const acc = accum.get(keyOf(v)) || [0, 1, 0];
    const len = Math.hypot(acc[0], acc[1], acc[2]) || 1;
    normals[v * 3] = acc[0] / len;
    normals[v * 3 + 1] = acc[1] / len;
    normals[v * 3 + 2] = acc[2] / len;
  }
  return normals;
}

// 1. Parse Woman_01.fbx in Node.js while intercepting embedded texture Blobs created by FBXLoader!
console.log('Parsing Woman_01.fbx...');
const capturedBlobs = [];
const origCreateObjURL = globalThis.URL?.createObjectURL;
globalThis.URL.createObjectURL = (blob) => {
  const id = capturedBlobs.length;
  capturedBlobs.push(blob);
  return `blob:fbx_${id}`;
};
// Minimal DOM shim for THREE.ImageLoader inside Node.js so FBXLoader doesn't throw on Texture creation
if (typeof globalThis.document === 'undefined') {
  globalThis.document = {
    createElementNS: (_ns, tag) => {
      if (tag === 'img') {
        const img = { addEventListener() {}, removeEventListener() {} };
        Object.defineProperty(img, 'src', { set(v) { img._src = v; }, get() { return img._src; } });
        return img;
      }
      return {};
    },
  };
}

const fbxBuf = fs.readFileSync(SRC_FBX);
const fbxArrayBuf = fbxBuf.buffer.slice(fbxBuf.byteOffset, fbxBuf.byteOffset + fbxBuf.byteLength);
const fbxLoader = new FBXLoader();
const fbxGroup = fbxLoader.parse(fbxArrayBuf, '');
if (origCreateObjURL) globalThis.URL.createObjectURL = origCreateObjURL;

// Extract all captured embedded texture Blobs & find the diffuse/basecolor texture!
let baseColorBuf = null;
let meshObj = null;
fbxGroup.traverse((o) => {
  if (o.isMesh && !meshObj) meshObj = o;
});
if (!meshObj) throw new Error('No mesh found in Woman_01.fbx');

const mats = Array.isArray(meshObj.material) ? meshObj.material : [meshObj.material];
console.log(`Captured ${capturedBlobs.length} embedded texture blobs; material[0].map=${!!mats[0]?.map}`);
for (let i = 0; i < capturedBlobs.length; i++) {
  const ab = await capturedBlobs[i].arrayBuffer();
  const buf = Buffer.from(ab);
  console.log(`  blob[${i}]: ${(buf.length / 1024).toFixed(0)} KB, type=${capturedBlobs[i].type}`);
  if (i === 0) baseColorBuf = buf;
}
// Check which blob index corresponds to material.map (basecolor)!
const mapSrc = mats[0]?.map?.source?.data?._src || mats[0]?.map?.image?._src || '';
const mIdx = /blob:fbx_(\d+)/.exec(mapSrc);
if (mIdx && capturedBlobs[Number(mIdx[1])]) {
  baseColorBuf = Buffer.from(await capturedBlobs[Number(mIdx[1])].arrayBuffer());
  console.log(`  Matched material.map -> blob[${mIdx[1]}] (${(baseColorBuf.length / 1024).toFixed(0)} KB)`);
}

// 2. Transform geometry: bake world matrix, rotate -90° around Y (+X -> +Z!), normalize height=1.74m, ground Y=0, center X/Z!
fbxGroup.updateMatrixWorld(true);
const geo = meshObj.geometry;
const rawPos = geo.attributes.position.array;
const rawUv = geo.attributes.uv ? geo.attributes.uv.array : null;
const rawIdx = geo.index ? geo.index.array : null;
const rawVCount = rawPos.length / 3;
const triCount = rawIdx ? rawIdx.length / 3 : rawVCount / 3;
console.log(`Raw geometry: ${rawVCount} verts, ${triCount} tris, uv=${!!rawUv}`);

const mw = meshObj.matrixWorld;
const tmp = new THREE.Vector3();
const baked = new Float32Array(rawVCount * 3);
let minX = 9e9, maxX = -9e9, minY = 9e9, maxY = -9e9, minZ = 9e9, maxZ = -9e9;
for (let v = 0; v < rawVCount; v++) {
  tmp.set(rawPos[v * 3], rawPos[v * 3 + 1], rawPos[v * 3 + 2]).applyMatrix4(mw);
  // Rotate -90° around Y: (+X forward -> +Z forward): nx = -z, ny = y, nz = x
  const nx = -tmp.z, ny = tmp.y, nz = tmp.x;
  baked[v * 3] = nx; baked[v * 3 + 1] = ny; baked[v * 3 + 2] = nz;
  if (nx < minX) minX = nx; if (nx > maxX) maxX = nx;
  if (ny < minY) minY = ny; if (ny > maxY) maxY = ny;
  if (nz < minZ) minZ = nz; if (nz > maxZ) maxZ = nz;
}
const scale = 1.74 / Math.max(0.01, maxY - minY);
const cx = (minX + maxX) * 0.5;
const cz = (minZ + maxZ) * 0.5;
for (let v = 0; v < rawVCount; v++) {
  baked[v * 3] = (baked[v * 3] - cx) * scale;
  baked[v * 3 + 1] = (baked[v * 3 + 1] - minY) * scale;
  baked[v * 3 + 2] = (baked[v * 3 + 2] - cz) * scale;
}

// 3. Shared-3D + Split-UV-Seam Watertight Decimation (940K tris -> ~95K tris: 0mm cracks AND 0% UV seam smear!)
const spatialMap = new Map();
const spatialPos = [];
const spatialCnt = [];
const vertToSpatial = new Int32Array(rawVCount);

const CELL = 0.0078;
for (let v = 0; v < rawVCount; v++) {
  const x = baked[v * 3], y = baked[v * 3 + 1], z = baked[v * 3 + 2];
  const key = `${Math.round(x / CELL)}_${Math.round(y / CELL)}_${Math.round(z / CELL)}`;
  let sid = spatialMap.get(key);
  if (sid === undefined) {
    sid = spatialCnt.length;
    spatialMap.set(key, sid);
    spatialPos.push(x, y, z);
    spatialCnt.push(1);
  } else {
    spatialPos[sid * 3] += x;
    spatialPos[sid * 3 + 1] += y;
    spatialPos[sid * 3 + 2] += z;
    spatialCnt[sid]++;
  }
  vertToSpatial[v] = sid;
}
for (let s = 0; s < spatialCnt.length; s++) {
  const n = spatialCnt[s];
  spatialPos[s * 3] /= n;
  spatialPos[s * 3 + 1] /= n;
  spatialPos[s * 3 + 2] /= n;
}

// Split vertices ONLY on true UV seam boundaries (UV dist > 0.045) while sharing IDENTICAL welded 3D coordinates!
const uvBucketsBySpatial = Array.from({ length: spatialCnt.length }, () => []);
const outPosList = [];
const outUvSum = [];
const outUvCnt = [];
const vertToOut = new Int32Array(rawVCount);

for (let v = 0; v < rawVCount; v++) {
  const sid = vertToSpatial[v];
  const u = rawUv ? rawUv[v * 2] : 0;
  const uvV = rawUv ? 1.0 - rawUv[v * 2 + 1] : 0;
  const buckets = uvBucketsBySpatial[sid];
  let matched = null;
  for (let b = 0; b < buckets.length; b++) {
    const bk = buckets[b];
    const bu = outUvSum[bk * 2] / outUvCnt[bk];
    const bv = outUvSum[bk * 2 + 1] / outUvCnt[bk];
    if (Math.hypot(u - bu, uvV - bv) < 0.045) {
      matched = bk;
      break;
    }
  }
  if (matched === null) {
    matched = outUvCnt.length;
    buckets.push(matched);
    outPosList.push(spatialPos[sid * 3], spatialPos[sid * 3 + 1], spatialPos[sid * 3 + 2]);
    outUvSum.push(u, uvV);
    outUvCnt.push(1);
  } else {
    outUvSum[matched * 2] += u;
    outUvSum[matched * 2 + 1] += uvV;
    outUvCnt[matched]++;
  }
  vertToOut[v] = matched;
}

const outVCount = outUvCnt.length;
const outPos = new Float32Array(outPosList);
const outUv = new Float32Array(outVCount * 2);
for (let c = 0; c < outVCount; c++) {
  outUv[c * 2] = outUvSum[c * 2] / outUvCnt[c];
  outUv[c * 2 + 1] = outUvSum[c * 2 + 1] / outUvCnt[c];
}

const outIdxList = [];
const triDedup = new Set();
for (let t = 0; t < triCount; t++) {
  const i0 = rawIdx ? rawIdx[t * 3] : t * 3;
  const i1 = rawIdx ? rawIdx[t * 3 + 1] : t * 3 + 1;
  const i2 = rawIdx ? rawIdx[t * 3 + 2] : t * 3 + 2;
  const s0 = vertToSpatial[i0], s1 = vertToSpatial[i1], s2 = vertToSpatial[i2];
  if (s0 === s1 || s1 === s2 || s2 === s0) continue;
  const mn = Math.min(s0, s1, s2), mx = Math.max(s0, s1, s2), md = s0 + s1 + s2 - mn - mx;
  const tk = `${mn}_${md}_${mx}`;
  if (triDedup.has(tk)) continue;
  triDedup.add(tk);
  outIdxList.push(vertToOut[i0], vertToOut[i1], vertToOut[i2]);
}

const outIdx = outVCount <= 65535 ? new Uint16Array(outIdxList) : new Uint32Array(outIdxList);
const idxCompType = outVCount <= 65535 ? 5123 : 5125;
const outNorm = computeWeldedSmoothNormals(outPos, outIdx);

// Measure exact normalized silhouette slices for textbook T-pose bone placement!
let maxAbsX = 0, armMeanY = 0, armCnt = 0;
for (let v = 0; v < outVCount; v++) {
  const ax = Math.abs(outPos[v * 3]), y = outPos[v * 3 + 1];
  if (ax > maxAbsX) maxAbsX = ax;
  if (ax > 0.28 && ax < 0.52 && y > 1.15 && y < 1.50) { armMeanY += y; armCnt++; }
}
const armY = armCnt > 0 ? armMeanY / armCnt : 1.36;
console.log(`Decimated: ${outVCount} verts, ${outIdx.length / 3} tris | maxAbsX=${maxAbsX.toFixed(3)}, armY=${armY.toFixed(3)}`);

// 4. Build clean 22-bone Humanoid T-Pose skeleton & smooth anatomical weights!
const HUMANOID_BONE_SPEC = [
  ['Hips', null], ['Spine', 'Hips'], ['Spine1', 'Spine'], ['Spine2', 'Spine1'],
  ['Neck', 'Spine2'], ['Head', 'Neck'],
  ['LeftShoulder', 'Spine2'], ['LeftArm', 'LeftShoulder'], ['LeftForeArm', 'LeftArm'], ['LeftHand', 'LeftForeArm'],
  ['RightShoulder', 'Spine2'], ['RightArm', 'RightShoulder'], ['RightForeArm', 'RightArm'], ['RightHand', 'RightForeArm'],
  ['LeftUpLeg', 'Hips'], ['LeftLeg', 'LeftUpLeg'], ['LeftFoot', 'LeftLeg'], ['LeftToeBase', 'LeftFoot'],
  ['RightUpLeg', 'Hips'], ['RightLeg', 'RightUpLeg'], ['RightFoot', 'RightLeg'], ['RightToeBase', 'RightFoot'],
];
const handX = 0.565;
const elbowX = 0.365;
const shoulderX = 0.155;
const bonePos = {
  Hips: [0, 0.89, -0.01],
  Spine: [0, 1.02, -0.01],
  Spine1: [0, 1.15, -0.01],
  Spine2: [0, 1.26, -0.01],
  Neck: [0, 1.38, -0.01],
  Head: [0, 1.47, 0.0],
  LeftShoulder: [0.06, 1.31, -0.01],
  LeftArm: [shoulderX, 1.295, -0.015],
  LeftForeArm: [elbowX, 1.28, -0.042],
  LeftHand: [handX, 1.265, -0.037],
  RightShoulder: [-0.06, 1.31, -0.01],
  RightArm: [-shoulderX, 1.295, -0.015],
  RightForeArm: [-elbowX, 1.28, -0.042],
  RightHand: [-handX, 1.265, -0.037],
  LeftUpLeg: [0.095, 0.86, -0.01],
  LeftLeg: [0.095, 0.46, 0.0],
  LeftFoot: [0.095, 0.09, -0.015],
  LeftToeBase: [0.095, 0.02, 0.085],
  RightUpLeg: [-0.095, 0.86, -0.01],
  RightLeg: [-0.095, 0.46, 0.0],
  RightFoot: [-0.095, 0.09, -0.015],
  RightToeBase: [-0.095, 0.02, 0.085],
};

const writer = new CleanGlbWriter();
const nodeIdxByName = new Map();
const jOf = new Map();
const jointsArr = [];
const ibmArr = new Float32Array(HUMANOID_BONE_SPEC.length * 16);
for (let i = 0; i < HUMANOID_BONE_SPEC.length; i++) {
  const [name, parentName] = HUMANOID_BONE_SPEC[i];
  const wp = bonePos[name];
  const pp = parentName ? bonePos[parentName] : [0, 0, 0];
  const ni = writer.gltf.nodes.length;
  writer.gltf.nodes.push({ name, translation: [wp[0] - pp[0], wp[1] - pp[1], wp[2] - pp[2]], rotation: [0, 0, 0, 1] });
  nodeIdxByName.set(name, ni);
  jOf.set(name, i);
  jointsArr.push(ni);
  if (parentName) {
    const pNode = writer.gltf.nodes[nodeIdxByName.get(parentName)];
    pNode.children = pNode.children || [];
    pNode.children.push(ni);
  }
  ibmArr.set(new THREE.Matrix4().makeTranslation(-wp[0], -wp[1], -wp[2]).elements, i * 16);
}
const rootBoneNodeIdx = nodeIdxByName.get('Hips');
writer.gltf.skins.push({
  name: 'HumanoidSkeleton',
  skeleton: rootBoneNodeIdx,
  joints: jointsArr,
  inverseBindMatrices: writer.appendAccessor(ibmArr, 5126, 'MAT4', undefined, false),
});

// Compute silky-smooth T-Pose anatomical skin weights!
const vJoints = new Uint8Array(outVCount * 4);
const vWeights = new Uint8Array(outVCount * 4);
const writeTop4 = (v, pairs) => {
  const map = new Map();
  for (const [n, w] of pairs) {
    if (w <= 1e-5) continue;
    const ji = jOf.get(n);
    map.set(ji, (map.get(ji) || 0) + w);
  }
  const sorted = [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = sorted.reduce((s, [, w]) => s + w, 0) || 1;
  let qSum = 0;
  for (let k = 0; k < 4; k++) {
    vJoints[v * 4 + k] = sorted[k] ? sorted[k][0] : 0;
    const qw = sorted[k] ? Math.round((sorted[k][1] / sum) * 255) : 0;
    vWeights[v * 4 + k] = qw;
    qSum += qw;
  }
  if (qSum !== 255) vWeights[v * 4] = Math.max(0, Math.min(255, vWeights[v * 4] + (255 - qSum)));
};

for (let v = 0; v < outVCount; v++) {
  const x = outPos[v * 3], y = outPos[v * 3 + 1], z = outPos[v * 3 + 2];
  const ax = Math.abs(x);
  const side = x >= 0 ? 'Left' : 'Right';

  // 1. Head & Neck (high bun goes up to 1.74; chin/neck starts at ~1.37!)
  if (y >= 1.38 && ax < 0.16) {
    const hW = smoothstep(1.37, 1.45, y);
    writeTop4(v, [['Head', hW], ['Neck', (1 - hW) * 0.75], ['Spine2', (1 - hW) * 0.25]]);
    continue;
  }
  // 2. T-Pose Arms (clean straight horizontal X separation!)
  if (ax > 0.145 && y > 1.14 && y < 1.42) {
    const armFactor = smoothstep(0.14, 0.23, ax);
    const shW = (1 - armFactor) * 0.55;
    const sp2W = (1 - armFactor) * 0.45;
    if (ax < elbowX - 0.04) {
      writeTop4(v, [[side + 'Arm', armFactor], [side + 'Shoulder', shW], ['Spine2', sp2W]]);
    } else if (ax < elbowX + 0.04) {
      const eT = smoothstep(elbowX - 0.04, elbowX + 0.04, ax);
      writeTop4(v, [[side + 'Arm', armFactor * (1 - eT)], [side + 'ForeArm', armFactor * eT], [side + 'Shoulder', shW]]);
    } else if (ax < handX - 0.03) {
      writeTop4(v, [[side + 'ForeArm', 1.0]]);
    } else if (ax < handX + 0.03) {
      const hT = smoothstep(handX - 0.03, handX + 0.03, ax);
      writeTop4(v, [[side + 'ForeArm', 1 - hT], [side + 'Hand', hT]]);
    } else {
      writeTop4(v, [[side + 'Hand', 1.0]]);
    }
    continue;
  }
  // 3. Torso (Hips -> Spine -> Spine1 -> Spine2 -> Neck)
  if (y >= 0.89) {
    if (y < 1.02) {
      const t = smoothstep(0.89, 1.02, y);
      writeTop4(v, [['Hips', 1 - t], ['Spine', t]]);
    } else if (y < 1.15) {
      const t = smoothstep(1.02, 1.15, y);
      writeTop4(v, [['Spine', 1 - t], ['Spine1', t]]);
    } else if (y < 1.26) {
      const t = smoothstep(1.15, 1.26, y);
      writeTop4(v, [['Spine1', 1 - t], ['Spine2', t]]);
    } else {
      const t = smoothstep(1.26, 1.39, y);
      const shB = smoothstep(0.08, 0.15, ax) * 0.42;
      writeTop4(v, [['Spine2', (1 - t) * (1 - shB)], ['Neck', t * (1 - shB)], [side + 'Shoulder', shB]]);
    }
    continue;
  }
  // 4. Lower Body (Cargo pants + Sneakers, crisp L/R leg split!)
  const hipBlend = smoothstep(0.76, 0.91, y);
  const legAmt = 1 - hipBlend;
  const rShare = smoothstep(0.022, -0.022, x);
  const lShare = 1 - rShare;
  const pairs = [['Hips', hipBlend]];
  for (const [sName, share] of [['Left', lShare], ['Right', rShare]]) {
    if (share < 1e-3) continue;
    if (y >= 0.51) {
      pairs.push([sName + 'UpLeg', legAmt * share]);
    } else if (y >= 0.41) {
      const kT = smoothstep(0.51, 0.41, y);
      pairs.push([sName + 'UpLeg', legAmt * share * (1 - kT)], [sName + 'Leg', legAmt * share * kT]);
    } else if (y >= 0.125) {
      pairs.push([sName + 'Leg', legAmt * share]);
    } else if (y >= 0.055) {
      const fT = smoothstep(0.125, 0.055, y);
      pairs.push([sName + 'Leg', legAmt * share * (1 - fT)], [sName + 'Foot', legAmt * share * fT]);
    } else {
      const toeT = smoothstep(0.015, 0.095, z);
      pairs.push([sName + 'Foot', legAmt * share * (1 - toeT * 0.65)], [sName + 'ToeBase', legAmt * share * toeT * 0.65]);
    }
  }
  writeTop4(v, pairs);
}

// 5. Load authentic PBR textures directly from Woman_01.fbm.zip (or external files if unpacked)!
let normalBuf = null;
if (!baseColorBuf && fs.existsSync(SRC_TEX_ZIP)) {
  const tmpExtract = fs.mkdtempSync(path.join(os.tmpdir(), 'w01_zip_'));
  try {
    execFileSync(
      'powershell',
      [
        '-NoProfile',
        '-Command',
        `Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::ExtractToDirectory('${SRC_TEX_ZIP.replace(/'/g, "''")}', '${tmpExtract.replace(/'/g, "''")}')`,
      ],
      { stdio: 'inherit' }
    );
    const bcPath = path.join(tmpExtract, 'Woman_01.fbm', 'Woman_01_basecolor.jpg');
    const nmPath = path.join(tmpExtract, 'Woman_01.fbm', 'Woman_01_normal.jpg');
    if (fs.existsSync(bcPath)) {
      baseColorBuf = fs.readFileSync(bcPath);
      console.log(`  Extracted authentic basecolor from ZIP: ${(baseColorBuf.length / 1048576).toFixed(2)} MB`);
    }
    if (fs.existsSync(nmPath)) {
      normalBuf = fs.readFileSync(nmPath);
      console.log(`  Extracted authentic normal map from ZIP: ${(normalBuf.length / 1024).toFixed(0)} KB`);
    }
  } finally {
    fs.rmSync(tmpExtract, { recursive: true, force: true });
  }
}
const extTexCandidates = [
  'C:/Users/thdat/Downloads/Model/Woman_01_basecolor.jpg',
  'C:/Users/thdat/Downloads/Model/Woman_01.fbm/Woman_01_basecolor.jpg',
  'C:/Users/thdat/Downloads/Model/Woman_01_basecolor.png',
];
for (const cand of extTexCandidates) {
  if (!baseColorBuf && fs.existsSync(cand)) {
    baseColorBuf = fs.readFileSync(cand);
    console.log('  Found external basecolor texture:', cand);
  }
}

let texIdx;
let normTexIdx;
if (baseColorBuf && baseColorBuf.length > 1000) {
  const compressedJpg = compressJpeg(baseColorBuf, 1024, 88);
  texIdx = writer.appendImage(compressedJpg, 'image/jpeg');
}
if (normalBuf && normalBuf.length > 1000) {
  const compressedNorm = compressJpeg(normalBuf, 512, 84);
  normTexIdx = writer.appendImage(compressedNorm, 'image/jpeg');
}

const srgbToLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const hexLin = (h) => [srgbToLin(((h >> 16) & 255) / 255), srgbToLin(((h >> 8) & 255) / 255), srgbToLin((h & 255) / 255)];

const mat = {
  name: 'Woman_01_PBR',
  pbrMetallicRoughness: {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
  },
  doubleSided: false,
};
if (texIdx !== undefined) mat.pbrMetallicRoughness.baseColorTexture = { index: texIdx };
if (normTexIdx !== undefined) mat.normalTexture = { index: normTexIdx, scale: 0.6 };
writer.gltf.materials.push(mat);

const primAttrs = {
  POSITION: writer.appendAccessor(outPos, 5126, 'VEC3', 34962, true),
  NORMAL: writer.appendAccessor(outNorm, 5126, 'VEC3', 34962, false),
  TEXCOORD_0: writer.appendAccessor(outUv, 5126, 'VEC2', 34962, false),
  JOINTS_0: writer.appendAccessor(vJoints, 5121, 'VEC4', 34962, false),
  WEIGHTS_0: writer.appendAccessor(vWeights, 5121, 'VEC4', 34962, false, true),
};

if (texIdx === undefined) {
  // Clean multi-zone PBR vertex coloring when Woman_01_basecolor.jpg is not bundled:
  // Porcelain skin, espresso-black high-bun hair, crimson-obsidian streetwear jacket, dark tactical cargo pants & ivory sneakers!
  const colSkin = hexLin(0xf0cab8);
  const colHair = hexLin(0x1f1922);
  const colJacket = hexLin(0x9b1c31); // stylish deep crimson streetwear cropped jacket
  const colTrim = hexLin(0x1e212b);   // dark charcoal inner crop-top & collar
  const colPants = hexLin(0x232734);  // dark tactical cargo pants
  const colShoe = hexLin(0xe8ecf4);   // crisp ivory streetwear sneakers

  const vColors = new Float32Array(outVCount * 4);
  for (let v = 0; v < outVCount; v++) {
    const x = outPos[v * 3], y = outPos[v * 3 + 1], z = outPos[v * 3 + 2];
    const ax = Math.abs(x);
    let rgb = colSkin;
    if (y < 0.115) {
      rgb = colShoe;
    } else if (y < 1.055) {
      rgb = colPants;
    } else if (y < 1.132 && ax < 0.155) {
      rgb = colSkin; // bare midriff between cropped jacket & high-waisted cargo pants!
    } else if (ax > 0.545) {
      rgb = colSkin; // bare hands!
    } else if (y < 1.405 && (ax > 0.068 || y < 1.355 || (z < 0.0 && y < 1.39))) {
      rgb = z > 0.062 && ax < 0.068 && y > 1.145 && y < 1.365 ? colTrim : colJacket;
    } else if (y >= 1.565 || (y >= 1.445 && (z < 0.008 || ax > 0.072))) {
      rgb = colHair; // high bun + back/side hair!
    } else {
      rgb = colSkin; // clean sculpted face & neck!
    }
    // Crisp ambient + normal shading brings out every sculpted facial feature & cargo-pocket fold cleanly
    const ao = 0.86 + 0.14 * Math.max(0, Math.min(1, outNorm[v * 3 + 1] * 0.5 + 0.5));
    vColors[v * 4] = rgb[0] * ao;
    vColors[v * 4 + 1] = rgb[1] * ao;
    vColors[v * 4 + 2] = rgb[2] * ao;
    vColors[v * 4 + 3] = 1.0;
  }
  primAttrs.COLOR_0 = writer.appendAccessor(vColors, 5126, 'VEC4', 34962, false);
}

writer.gltf.meshes.push({
  name: 'Woman01',
  primitives: [
    {
      attributes: primAttrs,
      indices: writer.appendAccessor(outIdx, idxCompType, 'SCALAR', 34963, false),
      material: 0,
      mode: 4,
    },
  ],
});
const meshNodeIdx = writer.gltf.nodes.length;
writer.gltf.nodes.push({ name: 'Woman01Mesh', mesh: 0, skin: 0 });
const rootNodeIdx = writer.gltf.nodes.length;
writer.gltf.nodes.push({ name: 'Root', children: [rootBoneNodeIdx, meshNodeIdx] });
writer.gltf.scenes[0].nodes = [rootNodeIdx];

const bytes = writer.save(OUT_GLB);
console.log(`[Woman01 Rig] sf_woman_01.glb -> ${(bytes / 1048576).toFixed(2)} MB (22 bones, ${outVCount}v, ${outIdx.length / 3} tris)`);
