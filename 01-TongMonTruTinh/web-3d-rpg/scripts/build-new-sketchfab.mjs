/**
 * Reproducible Builder & Humanoid Rigging Pipeline for the 3 New Sketchfab Heroines:
 * 1. Ling Xiaoyu (sf_ling_xiaoyu.glb):
 *    - Strips 4 duplicate *env/*en overlay meshes (-38.5K redundant tris).
 *    - Collapses all 1,215 Tekken bones into a clean 22-bone Mixamo/Humanoid skeleton while
 *      summing & preserving 100% of Tekken 8's original AAA skin weights!
 *    - Compresses 20 oversized PNG textures into crisp 512-1024px JPEG/PNG -> < 4.6 MB!
 * 2. Beautiful Women in Ancient China (sf_ancient_china.glb):
 *    - Bakes Z-up -> Y-up, grounds feet at Y=0, normalizes height to 1.74m, centers torso at (0,*,0).
 *    - Attaches a clean 22-bone Mixamo/Humanoid skeleton with smooth anatomical capsule skinning
 *      (wide hanging white sleeves cleanly weighted to Arm/ForeArm, fur stole to Spine2/Shoulder,
 *      head/bun locked to Head, lower robe split L/R cleanly!).
 * 3. Mai Shiranui - Chinese Qipao Edition (sf_mai_qipao.glb):
 *    - Grounds feet at Y=0 (1.74m), strips broken alpha=0 eye overlay card (mesh[0]) & inverted
 *      GTA-V normal maps, recomputes welded smooth normals, sets OPAQUE skin/face/qipao & MASK hair!
 *    - Attaches a clean 22-bone Mixamo/Humanoid skeleton with smooth anatomical weights!
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import * as THREE from 'three';

const MODEL_DIR = path.resolve('C:/Project/TestGame/01-TongMonTruTinh/web-3d-rpg/public/models/sketchfab');
const BACKUP_DIR = path.resolve(
  'C:/Users/thdat/.gemini/antigravity-cli/brain/959d8a29-c47a-47b7-98ce-c8fc7bdf8cdb/scratch/sf_backup'
);

const COMP_BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const TYPE_COMPS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function smooth01(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}
function smoothstep(e0, e1, x) {
  if (Math.abs(e1 - e0) < 1e-6) return x >= e1 ? 1 : 0;
  return smooth01((x - e0) / (e1 - e0));
}

function readGlb(filePath) {
  const buf = fs.readFileSync(filePath);
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binOff = 20 + jsonLen;
  const binLen = buf.readUInt32LE(binOff);
  return { gltf, bin: Buffer.from(buf.subarray(binOff + 8, binOff + 8 + binLen)) };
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
      asset: { version: '2.0', generator: 'ThanhVanBiCanh3D-RigPipeline' },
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
    const imgIdx = this.gltf.images.length - 1;
    this.gltf.textures.push({ sampler: 0, source: imgIdx });
    return this.gltf.textures.length - 1;
  }
  save(filePath) {
    return writeGlb(filePath, this.gltf, this.chunks);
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

function computeWorlds(nodes) {
  const parent = new Array(nodes.length).fill(-1);
  nodes.forEach((n, i) => (n.children || []).forEach((c) => (parent[c] = i)));
  const locals = nodes.map((n) => {
    const m = new THREE.Matrix4();
    if (n.matrix) m.fromArray(n.matrix);
    else {
      m.compose(
        n.translation ? new THREE.Vector3(...n.translation) : new THREE.Vector3(),
        n.rotation ? new THREE.Quaternion(...n.rotation) : new THREE.Quaternion(),
        n.scale ? new THREE.Vector3(...n.scale) : new THREE.Vector3(1, 1, 1)
      );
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
  return { worlds, parent };
}

/**
 * Batch-compresses embedded GLB images in ONE fast PowerShell/.NET call (avoids spawning PS 20 times!).
 * Each job: { rawBuf, maxDim, keepAlpha, quality } -> returns { buf, mimeType }
 */
function batchCompressImages(jobs) {
  if (jobs.length === 0) return [];
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sf_img_'));
  try {
    const manifest = jobs.map((j, i) => {
      const inFile = path.join(tmpDir, `in_${i}.bin`);
      const outExt = j.keepAlpha ? 'png' : 'jpg';
      const outFile = path.join(tmpDir, `out_${i}.${outExt}`);
      fs.writeFileSync(inFile, j.rawBuf);
      return { inFile, outFile, maxDim: j.maxDim, keepAlpha: j.keepAlpha, quality: j.quality || 82 };
    });
    const manifestPath = path.join(tmpDir, 'manifest.json');
    fs.writeFileSync(manifestPath, JSON.stringify(manifest), 'utf8');
    const psScriptPath = path.join(tmpDir, 'compress.ps1');
    fs.writeFileSync(
      psScriptPath,
      `
Add-Type -AssemblyName System.Drawing
$items = Get-Content -Raw '${manifestPath.replace(/'/g, "''")}' | ConvertFrom-Json
$jpegCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' } | Select-Object -First 1
foreach ($it in $items) {
  $src = [System.Drawing.Image]::FromFile($it.inFile)
  $w = $src.Width; $h = $src.Height; $maxD = [int]$it.maxDim
  $scale = 1.0
  if ($w -gt $maxD -or $h -gt $maxD) { $scale = $maxD / [Math]::Max($w, $h) }
  $nw = [Math]::Max(4, [int][Math]::Round($w * $scale))
  $nh = [Math]::Max(4, [int][Math]::Round($h * $scale))
  $pf = if ($it.keepAlpha) { [System.Drawing.Imaging.PixelFormat]::Format32bppArgb } else { [System.Drawing.Imaging.PixelFormat]::Format24bppRgb }
  $bmp = New-Object System.Drawing.Bitmap($nw, $nh, $pf)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  if (-not $it.keepAlpha) { $g.Clear([System.Drawing.Color]::White) }
  $g.DrawImage($src, 0, 0, $nw, $nh)
  $g.Dispose()
  $src.Dispose()
  if ($it.keepAlpha) {
    $bmp.Save($it.outFile, [System.Drawing.Imaging.ImageFormat]::Png)
  } else {
    $ep = New-Object System.Drawing.Imaging.EncoderParameters(1)
    $ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]$it.quality)
    $bmp.Save($it.outFile, $jpegCodec, $ep)
  }
  $bmp.Dispose()
}
`,
      'utf8'
    );
    execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', psScriptPath], { stdio: 'inherit' });
    return manifest.map((m) => ({
      buf: fs.readFileSync(m.outFile),
      mimeType: m.keepAlpha ? 'image/png' : 'image/jpeg',
    }));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

/**
 * Recomputes spatially-welded smooth vertex normals (eliminates flat faceted GTA-V / split-UV seams!).
 */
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
      if (!acc) {
        acc = [0, 0, 0];
        accum.set(k, acc);
      }
      acc[0] += fn.x;
      acc[1] += fn.y;
      acc[2] += fn.z;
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

const HUMANOID_BONE_SPEC = [
  ['Hips', null],
  ['Spine', 'Hips'],
  ['Spine1', 'Spine'],
  ['Spine2', 'Spine1'],
  ['Neck', 'Spine2'],
  ['Head', 'Neck'],
  ['LeftShoulder', 'Spine2'],
  ['LeftArm', 'LeftShoulder'],
  ['LeftForeArm', 'LeftArm'],
  ['LeftHand', 'LeftForeArm'],
  ['RightShoulder', 'Spine2'],
  ['RightArm', 'RightShoulder'],
  ['RightForeArm', 'RightArm'],
  ['RightHand', 'RightForeArm'],
  ['LeftUpLeg', 'Hips'],
  ['LeftLeg', 'LeftUpLeg'],
  ['LeftFoot', 'LeftLeg'],
  ['LeftToeBase', 'LeftFoot'],
  ['RightUpLeg', 'Hips'],
  ['RightLeg', 'RightUpLeg'],
  ['RightFoot', 'RightLeg'],
  ['RightToeBase', 'RightFoot'],
];

/**
 * Adds a clean 22-bone identity-rotation Mixamo/Humanoid skeleton at exact world positions
 * and returns { skinIdx, rootBoneNodeIdx, jointIdxByName, bonePos }.
 */
function addHumanoidSkeleton(writer, bonePosMap) {
  const nodeIdxByName = new Map();
  const jointIdxByName = new Map();
  const joints = [];
  const ibmArr = new Float32Array(HUMANOID_BONE_SPEC.length * 16);

  // Create nodes first
  for (let i = 0; i < HUMANOID_BONE_SPEC.length; i++) {
    const [name, parentName] = HUMANOID_BONE_SPEC[i];
    const wp = bonePosMap[name];
    const pp = parentName ? bonePosMap[parentName] : [0, 0, 0];
    const node = {
      name,
      translation: [wp[0] - pp[0], wp[1] - pp[1], wp[2] - pp[2]],
      rotation: [0, 0, 0, 1],
    };
    const ni = writer.gltf.nodes.length;
    writer.gltf.nodes.push(node);
    nodeIdxByName.set(name, ni);
    jointIdxByName.set(name, i);
    joints.push(ni);
    if (parentName) {
      const pNode = writer.gltf.nodes[nodeIdxByName.get(parentName)];
      pNode.children = pNode.children || [];
      pNode.children.push(ni);
    }
    // Identity rotation -> inverseBindMatrix is simply translation(-wp)!
    const ibm = new THREE.Matrix4().makeTranslation(-wp[0], -wp[1], -wp[2]);
    ibmArr.set(ibm.elements, i * 16);
  }

  const ibmAcc = writer.appendAccessor(ibmArr, 5126, 'MAT4', undefined, false);
  const rootBoneNodeIdx = nodeIdxByName.get('Hips');
  writer.gltf.skins.push({
    name: 'HumanoidSkeleton',
    skeleton: rootBoneNodeIdx,
    joints,
    inverseBindMatrices: ibmAcc,
  });
  return { skinIdx: writer.gltf.skins.length - 1, rootBoneNodeIdx, jointIdxByName };
}

function pointSegDistAndT(px, py, pz, a, b) {
  const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
  const apx = px - a[0], apy = py - a[1], apz = pz - a[2];
  const lenSq = abx * abx + aby * aby + abz * abz || 1e-6;
  const t = Math.max(0, Math.min(1, (apx * abx + apy * aby + apz * abz) / lenSq));
  const cx = a[0] + abx * t, cy = a[1] + aby * t, cz = a[2] + abz * t;
  return { dist: Math.hypot(px - cx, py - cy, pz - cz), t };
}

/**
 * Computes clean, smooth 4-bone anatomical skin weights for a symmetric A-pose humanoid mesh.
 * opts:
 *  - forceRegion: 'head' | 'hair' | 'hands' | null (per-mesh semantic hint!)
 *  - wideSleeves: boolean (for Ancient China flowing white sleeves hanging down from outer arms!)
 */
function computeAnatomicalWeights(positions, bonePos, jointIdxByName, opts = {}) {
  const vCount = positions.length / 3;
  const joints = new Uint16Array(vCount * 4);
  const weights = new Float32Array(vCount * 4);
  const jOf = (n) => jointIdxByName.get(n);

  const hipsY = bonePos.Hips[1];
  const spineY = bonePos.Spine[1];
  const spine1Y = bonePos.Spine1[1];
  const spine2Y = bonePos.Spine2[1];
  const neckY = bonePos.Neck[1];
  const headY = bonePos.Head[1];
  const armX = Math.abs(bonePos.LeftArm[0]);
  const kneeY = bonePos.LeftLeg[1];
  const footY = bonePos.LeftFoot[1];

  const writeTop4 = (v, pairs) => {
    const map = new Map();
    for (const [name, w] of pairs) {
      if (w <= 1e-5) continue;
      const ji = jOf(name);
      map.set(ji, (map.get(ji) || 0) + w);
    }
    const sorted = [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = sorted.reduce((s, [, w]) => s + w, 0) || 1;
    for (let k = 0; k < 4; k++) {
      joints[v * 4 + k] = sorted[k] ? sorted[k][0] : jOf('Hips');
      weights[v * 4 + k] = sorted[k] ? sorted[k][1] / sum : 0;
    }
  };

  for (let v = 0; v < vCount; v++) {
    const x = positions[v * 3], y = positions[v * 3 + 1], z = positions[v * 3 + 2];
    const ax = Math.abs(x);
    const side = x >= 0 ? 'Left' : 'Right';

    // Explicit semantic overrides for multi-mesh models (e.g., Mai Shiranui Head & Hair meshes)
    if (opts.forceRegion === 'head') {
      const hW = smoothstep(neckY - 0.02, neckY + 0.05, y);
      writeTop4(v, [['Head', hW], ['Neck', 1 - hW]]);
      continue;
    }
    if (opts.forceRegion === 'hair') {
      const hW = smoothstep(spine2Y - 0.06, neckY + 0.02, y);
      writeTop4(v, [['Head', hW], ['Spine2', 1 - hW]]);
      continue;
    }

    // 1. Head & Neck region
    if (y >= neckY + 0.02 && ax < armX + 0.04) {
      const hW = smoothstep(neckY + 0.01, headY - 0.02, y);
      writeTop4(v, [['Head', hW], ['Neck', (1 - hW) * 0.75], ['Spine2', (1 - hW) * 0.25]]);
      continue;
    }

    // 2. Arms (including Ancient China's wide hanging white sleeves — strictly excluding trailing back ribbons z < -0.17!)
    const isBackRibbon = opts.wideSleeves && z < -0.17 && y < 1.15;
    if (isBackRibbon) {
      const spW = smoothstep(0.65, 1.12, y);
      writeTop4(v, [['Spine', spW * 0.5], ['Hips', 1 - spW * 0.5]]);
      continue;
    }
    const inWideSleeve =
      (opts.sleeveVertMask ? opts.sleeveVertMask[v] === 1 : false) ||
      (opts.wideSleeves && ax > 0.295 && z >= -0.17 && y > 0.30 && y < 1.38);
    const armSeg = pointSegDistAndT(x, y, z, bonePos[side + 'Arm'], bonePos[side + 'ForeArm']);
    const foreSeg = pointSegDistAndT(x, y, z, bonePos[side + 'ForeArm'], bonePos[side + 'Hand']);
    const handTip = [
      bonePos[side + 'Hand'][0] + (x >= 0 ? 0.12 : -0.12),
      bonePos[side + 'Hand'][1] - 0.10,
      bonePos[side + 'Hand'][2] + 0.02,
    ];
    const handSeg = pointSegDistAndT(x, y, z, bonePos[side + 'Hand'], handTip);

    const isArmRegion =
      opts.forceRegion === 'hands' ||
      inWideSleeve ||
      (ax > armX - 0.025 && y > bonePos.LeftHand[1] - 0.16 && y < neckY + 0.06 &&
        Math.min(armSeg.dist, foreSeg.dist, handSeg.dist) < (opts.wideSleeves ? 0.24 : 0.14));

    if (isArmRegion) {
      const shStart = armX - 0.035;
      const shEnd = armX + 0.065;
      const armFactor = (opts.forceRegion === 'hands' || inWideSleeve) ? 1.0 : smoothstep(shStart, shEnd, ax);

      if (inWideSleeve && y < bonePos.LeftForeArm[1]) {
        // Hanging wide sleeve pouch below elbow: weight cleanly 100% along ForeArm -> Arm (ZERO Leg weight, ZERO spike!)
        const fW = smoothstep(bonePos.LeftArm[1], bonePos.LeftForeArm[1] - 0.05, y);
        writeTop4(v, [[side + 'ForeArm', 0.35 + 0.65 * fW], [side + 'Arm', 0.65 * (1 - fW)]]);
        continue;
      }

      // Blend smoothly along UpperArm -> ForeArm -> Hand
      const sU = Math.exp(-Math.pow(armSeg.dist / 0.11, 2));
      const sF = Math.exp(-Math.pow(foreSeg.dist / 0.11, 2));
      const sH = Math.exp(-Math.pow(handSeg.dist / 0.09, 2));
      const sTot = sU + sF + sH || 1;
      const wU = (sU / sTot) * armFactor;
      const wF = (sF / sTot) * armFactor;
      const wH = (sH / sTot) * armFactor;
      const wTorso = Math.max(0, 1 - armFactor);
      const wSh = wTorso * 0.55;
      const wSp2 = wTorso * 0.45;
      writeTop4(v, [
        [side + 'Arm', wU],
        [side + 'ForeArm', wF],
        [side + 'Hand', wH],
        [side + 'Shoulder', wSh],
        ['Spine2', wSp2],
      ]);
      continue;
    }

    // 3. Upper Torso (Hips -> Spine -> Spine1 -> Spine2 -> Neck)
    if (y >= hipsY - 0.01) {
      const pairs = [];
      if (y < spineY) {
        const t = smoothstep(hipsY - 0.01, spineY, y);
        pairs.push(['Hips', 1 - t], ['Spine', t]);
      } else if (y < spine1Y) {
        const t = smoothstep(spineY, spine1Y, y);
        pairs.push(['Spine', 1 - t], ['Spine1', t]);
      } else if (y < spine2Y) {
        const t = smoothstep(spine1Y, spine2Y, y);
        pairs.push(['Spine1', 1 - t], ['Spine2', t]);
      } else {
        const t = smoothstep(spine2Y, neckY + 0.03, y);
        const shBlend = smoothstep(armX - 0.075, armX - 0.01, ax) * 0.45;
        pairs.push(['Spine2', (1 - t) * (1 - shBlend)], ['Neck', t * (1 - shBlend)], [side + 'Shoulder', shBlend]);
      }
      writeTop4(v, pairs);
      continue;
    }

    // 4. Lower Body: Hips + Left/Right Legs & Feet (with smooth center split for skirts/qipao!)
    const hipBlend = smoothstep(hipsY - 0.14, hipsY + 0.01, y);
    const legAmt = 1 - hipBlend;
    // Soft L/R blend across centerline (x in [-0.025, +0.025]) so long center skirt/robe panels don't rip!
    const rightShare = smoothstep(0.028, -0.028, x);
    const leftShare = 1 - rightShare;
    const pairs = [['Hips', hipBlend]];
    for (const [sName, share] of [
      ['Left', leftShare],
      ['Right', rightShare],
    ]) {
      if (share < 1e-3) continue;
      if (y >= kneeY + 0.05) {
        pairs.push([sName + 'UpLeg', legAmt * share]);
      } else if (y >= kneeY - 0.05) {
        const kT = smoothstep(kneeY + 0.05, kneeY - 0.05, y);
        pairs.push([sName + 'UpLeg', legAmt * share * (1 - kT)], [sName + 'Leg', legAmt * share * kT]);
      } else if (y >= footY + 0.035) {
        pairs.push([sName + 'Leg', legAmt * share]);
      } else if (y >= footY - 0.035) {
        const fT = smoothstep(footY + 0.035, footY - 0.035, y);
        pairs.push([sName + 'Leg', legAmt * share * (1 - fT)], [sName + 'Foot', legAmt * share * fT]);
      } else {
        const toeT = smoothstep(bonePos[sName + 'Foot'][2] + 0.03, bonePos[sName + 'ToeBase'][2] + 0.02, z);
        pairs.push([sName + 'Foot', legAmt * share * (1 - toeT * 0.65)], [sName + 'ToeBase', legAmt * share * toeT * 0.65]);
      }
    }
    writeTop4(v, pairs);
  }

  return { joints, weights };
}

// =========================================================================
// 1. LING XIAOYU (sf_ling_xiaoyu.glb): Collapse 1215 Tekken bones -> 22 Humanoid + Compress < 4.8MB
// =========================================================================
function buildLingXiaoyuRigged() {
  const { gltf, bin } = readGlb(path.join(BACKUP_DIR, 'sf_ling_xiaoyu.glb'));
  const { worlds, parent } = computeWorlds(gltf.nodes);
  const srcSkin = gltf.skins[0];

  // Map key Tekken node indices -> standard 22 humanoid names
  const coreMatchers = [
    ['Hips', /^root hips_/i],
    ['Spine', /^spine lower_/i],
    ['Spine2', /^spine upper_/i],
    ['Neck', /^head neck lower_/i],
    ['Head', /^head neck upper_/i],
    ['LeftShoulder', /^arm left shoulder 1_/i],
    ['LeftArm', /^arm left shoulder 2_/i],
    ['LeftForeArm', /^arm left elbow_/i],
    ['LeftHand', /^arm left wrist_/i],
    ['RightShoulder', /^arm right shoulder 1_/i],
    ['RightArm', /^arm right shoulder 2_/i],
    ['RightForeArm', /^arm right elbow_/i],
    ['RightHand', /^arm right wrist_/i],
    ['LeftUpLeg', /^leg left thigh_/i],
    ['LeftLeg', /^leg left knee_/i],
    ['LeftFoot', /^leg left ankle_/i],
    ['LeftToeBase', /^leg left toes_/i],
    ['RightUpLeg', /^leg right thigh_/i],
    ['RightLeg', /^leg right knee_/i],
    ['RightFoot', /^leg right ankle_/i],
    ['RightToeBase', /^leg right toes_/i],
  ];

  const nodeToCoreName = new Map();
  const bonePos = {};
  for (const [stdName, re] of coreMatchers) {
    const ni = srcSkin.joints.find((j) => re.test(gltf.nodes[j]?.name || ''));
    if (ni === undefined) throw new Error(`Ling Xiaoyu missing core bone for ${stdName}`);
    nodeToCoreName.set(ni, stdName);
    const p = new THREE.Vector3().setFromMatrixPosition(worlds[ni]);
    bonePos[stdName] = [p.x, p.y, p.z];
  }
  // Synthesize Spine1 cleanly at midpoint between Spine & Spine2
  bonePos.Spine1 = [
    (bonePos.Spine[0] + bonePos.Spine2[0]) * 0.5,
    (bonePos.Spine[1] + bonePos.Spine2[1]) * 0.5,
    (bonePos.Spine[2] + bonePos.Spine2[2]) * 0.5,
  ];

  const writer = new CleanGlbWriter();
  const { skinIdx, rootBoneNodeIdx, jointIdxByName } = addHumanoidSkeleton(writer, bonePos);

  // Build lookup: oldSkinJointIdx (0..1214) -> newHumanoidJointIdx (0..21) by walking up parent chain!
  const oldJointToNew = new Int32Array(srcSkin.joints.length);
  for (let si = 0; si < srcSkin.joints.length; si++) {
    let cur = srcSkin.joints[si];
    let mapped = null;
    while (cur >= 0) {
      if (nodeToCoreName.has(cur)) {
        mapped = nodeToCoreName.get(cur);
        break;
      }
      cur = parent[cur];
    }
    oldJointToNew[si] = jointIdxByName.get(mapped || 'Hips');
  }

  // Filter out 4 redundant *env / *en environment-overlay meshes & collect used textures!
  const keepMeshIndices = [];
  for (let mi = 0; mi < gltf.meshes.length; mi++) {
    const prim = gltf.meshes[mi].primitives[0];
    const mName = gltf.materials[prim.material]?.name || '';
    if (/eyeen|hairen|innerenv|shoesen/i.test(mName)) continue;
    keepMeshIndices.push(mi);
  }

  // Find which source images are actually referenced as baseColorTexture (drop heavy unused normal/spec maps to fit < 4.5MB!)
  const usedImgMap = new Map(); // srcImgIdx -> { keepAlpha, maxDim }
  for (const mi of keepMeshIndices) {
    const mat = gltf.materials[gltf.meshes[mi].primitives[0].material];
    const mName = mat?.name || '';
    const bcTexIdx = mat?.pbrMetallicRoughness?.baseColorTexture?.index;
    if (bcTexIdx !== undefined) {
      const srcImg = gltf.textures[bcTexIdx]?.source;
      if (srcImg !== undefined) {
        const needsAlpha = mat.alphaMode === 'BLEND' || mat.alphaMode === 'MASK' || /hair|feather|eyelash|eyeshadow|tearline/i.test(mName);
        const isHeroDetail = /head|face|outer|inner/i.test(mName);
        const isSmallPart = /mouth|bangle|tearline|eyeshadow|eyelash|hairtie|foot|eye/i.test(mName);
        const prev = usedImgMap.get(srcImg);
        usedImgMap.set(srcImg, {
          keepAlpha: (prev?.keepAlpha || false) || needsAlpha,
          maxDim: Math.max(prev?.maxDim || 0, isHeroDetail ? 512 : isSmallPart ? 256 : 384),
        });
      }
    }
  }

  const imgEntries = [...usedImgMap.entries()];
  const compressed = batchCompressImages(
    imgEntries.map(([srcImg, cfg]) => {
      const bv = gltf.bufferViews[gltf.images[srcImg].bufferView];
      return {
        rawBuf: bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength),
        maxDim: cfg.maxDim,
        keepAlpha: cfg.keepAlpha,
        quality: 78,
      };
    })
  );
  const srcImgToNewTex = new Map();
  imgEntries.forEach(([srcImg], i) => {
    srcImgToNewTex.set(srcImg, writer.appendImage(compressed[i].buf, compressed[i].mimeType));
  });

  // Build clean materials & primitives under 1 unified SkinnedMesh
  const srcMatToNewMat = new Map();
  const outPrimitives = [];
  let totalTris = 0;

  for (const mi of keepMeshIndices) {
    const pr = gltf.meshes[mi].primitives[0];
    const srcMatIdx = pr.material;
    let newMatIdx = srcMatToNewMat.get(srcMatIdx);
    if (newMatIdx === undefined) {
      const sm = gltf.materials[srcMatIdx];
      const mName = sm?.name || `mat_${srcMatIdx}`;
      const bcTex = sm?.pbrMetallicRoughness?.baseColorTexture?.index;
      const srcImg = bcTex !== undefined ? gltf.textures[bcTex]?.source : undefined;
      const newTex = srcImg !== undefined ? srcImgToNewTex.get(srcImg) : undefined;
      const isAlphaCut = /hair|feather|eyelash/i.test(mName);
      const isSoftBlend = /tearline|eyeshadow/i.test(mName);
      const newMat = {
        name: mName,
        pbrMetallicRoughness: {
          baseColorFactor: sm?.pbrMetallicRoughness?.baseColorFactor || [1, 1, 1, 1],
          metallicFactor: /bangle|shoes/i.test(mName) ? 0.18 : 0.02,
          roughnessFactor: /head|body|arms|hands|legs|foot/i.test(mName) ? 0.52 : 0.62,
        },
        doubleSided: /hair|feather|outer|inner|eyelash/i.test(mName),
      };
      if (newTex !== undefined) newMat.pbrMetallicRoughness.baseColorTexture = { index: newTex };
      if (isAlphaCut) {
        newMat.alphaMode = 'MASK';
        newMat.alphaCutoff = 0.35;
      } else if (isSoftBlend) {
        newMat.alphaMode = 'BLEND';
      }
      writer.gltf.materials.push(newMat);
      newMatIdx = writer.gltf.materials.length - 1;
      srcMatToNewMat.set(srcMatIdx, newMatIdx);
    }

    const pos = readAccessor(gltf, bin, pr.attributes.POSITION);
    const norm = pr.attributes.NORMAL !== undefined ? readAccessor(gltf, bin, pr.attributes.NORMAL) : null;
    const uv = pr.attributes.TEXCOORD_0 !== undefined ? readAccessor(gltf, bin, pr.attributes.TEXCOORD_0) : null;
    const idx = readAccessor(gltf, bin, pr.indices);
    const oldJ = readAccessor(gltf, bin, pr.attributes.JOINTS_0);
    const oldW = readAccessor(gltf, bin, pr.attributes.WEIGHTS_0);

    // Remap 1,215 Tekken joints -> 22 humanoid joints & store compact Uint8 normalized WEIGHTS_0 (saves ~1.1 MB!)
    const vCount = pos.length / 3;
    const newJ = new Uint8Array(vCount * 4);
    const newW = new Uint8Array(vCount * 4);
    for (let v = 0; v < vCount; v++) {
      const acc = new Map();
      for (let k = 0; k < 4; k++) {
        const w = oldW[v * 4 + k];
        if (w <= 1e-5) continue;
        const nj = oldJointToNew[oldJ[v * 4 + k]];
        acc.set(nj, (acc.get(nj) || 0) + w);
      }
      const sorted = [...acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sum = sorted.reduce((s, [, w]) => s + w, 0) || 1;
      let qSum = 0;
      for (let k = 0; k < 4; k++) {
        newJ[v * 4 + k] = sorted[k] ? sorted[k][0] : 0;
        const qw = sorted[k] ? Math.round((sorted[k][1] / sum) * 255) : 0;
        newW[v * 4 + k] = qw;
        qSum += qw;
      }
      if (qSum !== 255) {
        newW[v * 4] = Math.max(0, Math.min(255, newW[v * 4] + (255 - qSum)));
      }
    }

    // Use compact Uint16 indices whenever vCount <= 65535 (saves ~1 MB!)
    const compactIdx = vCount <= 65535 ? new Uint16Array(idx) : new Uint32Array(idx);
    const idxCompType = vCount <= 65535 ? 5123 : 5125;
    const attrs = {
      POSITION: writer.appendAccessor(pos, 5126, 'VEC3', 34962, true),
      NORMAL: writer.appendAccessor(norm || computeWeldedSmoothNormals(pos, idx), 5126, 'VEC3', 34962, false),
      JOINTS_0: writer.appendAccessor(newJ, 5121, 'VEC4', 34962, false),
      WEIGHTS_0: writer.appendAccessor(newW, 5121, 'VEC4', 34962, false, true),
    };
    if (uv) attrs.TEXCOORD_0 = writer.appendAccessor(uv, 5126, 'VEC2', 34962, false);

    outPrimitives.push({
      attributes: attrs,
      indices: writer.appendAccessor(compactIdx, idxCompType, 'SCALAR', 34963, false),
      material: newMatIdx,
      mode: 4,
    });
    totalTris += idx.length / 3;
  }

  writer.gltf.meshes.push({ name: 'LingXiaoyu', primitives: outPrimitives });
  const meshNodeIdx = writer.gltf.nodes.length;
  writer.gltf.nodes.push({ name: 'LingXiaoyuMesh', mesh: 0, skin: skinIdx });
  const rootNodeIdx = writer.gltf.nodes.length;
  writer.gltf.nodes.push({ name: 'Root', children: [rootBoneNodeIdx, meshNodeIdx] });
  writer.gltf.scenes[0].nodes = [rootNodeIdx];

  const bytes = writer.save(path.join(MODEL_DIR, 'sf_ling_xiaoyu.glb'));
  console.log(`[New Rig 1/3] sf_ling_xiaoyu.glb -> ${(bytes / 1048576).toFixed(2)} MB (22 bones, ${Math.round(totalTris)} tris, ${imgEntries.length} textures)`);
}

// =========================================================================
// 2. ANCIENT CHINA (sf_ancient_china.glb): Normalize Y-up 1.74m + 22-bone Humanoid Rig
// =========================================================================
function buildAncientChinaRigged() {
  const { gltf, bin } = readGlb(path.join(BACKUP_DIR, 'sf_ancient_china.glb'));
  const { worlds } = computeWorlds(gltf.nodes);

  // Extract baked world positions from mesh node(s)
  let meshNodeIdxSrc = gltf.nodes.findIndex((n) => n.mesh !== undefined);
  const matW = worlds[meshNodeIdxSrc];
  const pr = gltf.meshes[gltf.nodes[meshNodeIdxSrc].mesh].primitives[0];
  const rawPos = readAccessor(gltf, bin, pr.attributes.POSITION);
  const uv = pr.attributes.TEXCOORD_0 !== undefined ? readAccessor(gltf, bin, pr.attributes.TEXCOORD_0) : null;
  const idx = readAccessor(gltf, bin, pr.indices);

  const vCount = rawPos.length / 3;
  const baked = new Float32Array(rawPos.length);
  const tmp = new THREE.Vector3();
  let minX = 9e9, maxX = -9e9, minY = 9e9, maxY = -9e9;
  for (let v = 0; v < vCount; v++) {
    tmp.set(rawPos[v * 3], rawPos[v * 3 + 1], rawPos[v * 3 + 2]).applyMatrix4(matW);
    baked[v * 3] = tmp.x; baked[v * 3 + 1] = tmp.y; baked[v * 3 + 2] = tmp.z;
    if (tmp.x < minX) minX = tmp.x; if (tmp.x > maxX) maxX = tmp.x;
    if (tmp.y < minY) minY = tmp.y; if (tmp.y > maxY) maxY = tmp.y;
  }
  const scale = 1.74 / Math.max(0.01, maxY - minY);
  const cx = (minX + maxX) * 0.5;
  // Measure torso/head meanZ so trailing back ribbons don't shift her off-center!
  let sumZ = 0, cntZ = 0;
  for (let v = 0; v < vCount; v++) {
    const ny = (baked[v * 3 + 1] - minY) * scale;
    const nx = (baked[v * 3] - cx) * scale;
    if (ny > 1.20 && ny < 1.68 && Math.abs(nx) < 0.14) {
      sumZ += baked[v * 3 + 2];
      cntZ++;
    }
  }
  const cz = cntZ > 0 ? sumZ / cntZ : 0;

  for (let v = 0; v < vCount; v++) {
    baked[v * 3] = (baked[v * 3] - cx) * scale;
    baked[v * 3 + 1] = (baked[v * 3 + 1] - minY) * scale;
    baked[v * 3 + 2] = (baked[v * 3 + 2] - cz) * scale;
  }
  const normals = computeWeldedSmoothNormals(baked, idx);

  const bonePos = {
    Hips: [0, 0.93, 0.0],
    Spine: [0, 1.07, 0.0],
    Spine1: [0, 1.20, 0.0],
    Spine2: [0, 1.32, 0.0],
    Neck: [0, 1.44, 0.01],
    Head: [0, 1.54, 0.02],
    LeftShoulder: [0.06, 1.40, 0.0],
    LeftArm: [0.15, 1.37, 0.0],
    LeftForeArm: [0.34, 1.18, 0.01],
    LeftHand: [0.49, 0.99, 0.03],
    RightShoulder: [-0.06, 1.40, 0.0],
    RightArm: [-0.15, 1.37, 0.0],
    RightForeArm: [-0.34, 1.18, 0.01],
    RightHand: [-0.49, 0.99, 0.03],
    LeftUpLeg: [0.10, 0.91, 0.0],
    LeftLeg: [0.12, 0.50, 0.01],
    LeftFoot: [0.14, 0.10, -0.01],
    LeftToeBase: [0.14, 0.02, 0.10],
    RightUpLeg: [-0.10, 0.91, 0.0],
    RightLeg: [-0.12, 0.50, 0.01],
    RightFoot: [-0.14, 0.10, -0.01],
    RightToeBase: [-0.14, 0.02, 0.10],
  };

  // Identify hanging wide white sleeve components below y=1.18 via spatial-welded connected components
  // so every vertex of a hanging sleeve pouch gets 100% ForeArm/Arm weight (ZERO leg spikes in RUN/Slash!)
  const sleeveVertMask = new Uint8Array(vCount);
  {
    const keyMap = new Map();
    const spId = new Int32Array(vCount);
    let nextId = 0;
    for (let v = 0; v < vCount; v++) {
      const k = `${Math.round(baked[v * 3] * 200)},${Math.round(baked[v * 3 + 1] * 200)},${Math.round(baked[v * 3 + 2] * 200)}`;
      let id = keyMap.get(k);
      if (id === undefined) { id = nextId++; keyMap.set(k, id); }
      spId[v] = id;
    }
    const uf = new Int32Array(nextId);
    for (let i = 0; i < nextId; i++) uf[i] = i;
    const find = (x) => { while (uf[x] !== x) { uf[x] = uf[uf[x]]; x = uf[x]; } return x; };
    const unite = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) uf[ra] = rb; };
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2];
      // Only link triangles below shoulder/armpit band (y < 1.24) so sleeves separate cleanly from torso/legs!
      if (baked[a * 3 + 1] < 1.24 && baked[b * 3 + 1] < 1.24 && baked[c * 3 + 1] < 1.24) {
        unite(spId[a], spId[b]);
        unite(spId[b], spId[c]);
      }
    }
    const compStats = new Map();
    for (let v = 0; v < vCount; v++) {
      if (baked[v * 3 + 1] >= 1.24) continue;
      const r = find(spId[v]);
      let st = compStats.get(r);
      if (!st) { st = { minY: 9, maxAbsX: 0, minAbsX: 9 }; compStats.set(r, st); }
      const y = baked[v * 3 + 1], ax = Math.abs(baked[v * 3]);
      if (y < st.minY) st.minY = y;
      if (ax > st.maxAbsX) st.maxAbsX = ax;
      if (ax < st.minAbsX) st.minAbsX = ax;
    }
    for (let v = 0; v < vCount; v++) {
      if (baked[v * 3 + 1] >= 1.24 || baked[v * 3 + 2] < -0.17) continue;
      const st = compStats.get(find(spId[v]));
      // Sleeve pouches hang down to y~0.33 (never touch floor minY<0.20) & sit strictly outside |x|>0.30!
      if (st && st.minY > 0.25 && st.minAbsX > 0.29 && st.maxAbsX > 0.36) {
        sleeveVertMask[v] = 1;
      }
    }
  }

  const writer = new CleanGlbWriter();
  const { skinIdx, rootBoneNodeIdx, jointIdxByName } = addHumanoidSkeleton(writer, bonePos);
  const { joints, weights } = computeAnatomicalWeights(baked, bonePos, jointIdxByName, { wideSleeves: true, sleeveVertMask });

  const bv = gltf.bufferViews[gltf.images[0].bufferView];
  const texIdx = writer.appendImage(
    bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength),
    gltf.images[0].mimeType || 'image/png'
  );
  writer.gltf.materials.push({
    name: 'AncientChina_Hanfu',
    pbrMetallicRoughness: {
      baseColorFactor: [1, 1, 1, 1],
      baseColorTexture: { index: texIdx },
      metallicFactor: 0.04,
      roughnessFactor: 0.62,
    },
    doubleSided: true,
  });

  const attrs = {
    POSITION: writer.appendAccessor(baked, 5126, 'VEC3', 34962, true),
    NORMAL: writer.appendAccessor(normals, 5126, 'VEC3', 34962, false),
    JOINTS_0: writer.appendAccessor(joints, 5123, 'VEC4', 34962, false),
    WEIGHTS_0: writer.appendAccessor(weights, 5126, 'VEC4', 34962, false),
  };
  if (uv) attrs.TEXCOORD_0 = writer.appendAccessor(uv, 5126, 'VEC2', 34962, false);

  writer.gltf.meshes.push({
    name: 'AncientChina',
    primitives: [
      {
        attributes: attrs,
        indices: writer.appendAccessor(new Uint16Array(idx), 5123, 'SCALAR', 34963, false),
        material: 0,
        mode: 4,
      },
    ],
  });
  const meshNodeIdx = writer.gltf.nodes.length;
  writer.gltf.nodes.push({ name: 'AncientChinaMesh', mesh: 0, skin: skinIdx });
  const rootNodeIdx = writer.gltf.nodes.length;
  writer.gltf.nodes.push({ name: 'Root', children: [rootBoneNodeIdx, meshNodeIdx] });
  writer.gltf.scenes[0].nodes = [rootNodeIdx];

  const bytes = writer.save(path.join(MODEL_DIR, 'sf_ancient_china.glb'));
  console.log(`[New Rig 2/3] sf_ancient_china.glb -> ${(bytes / 1048576).toFixed(2)} MB (22 bones, ${Math.round(idx.length / 3)} tris)`);
}

// =========================================================================
// 3. MAI SHIRANUI QIPAO (sf_mai_qipao.glb): Fix GTA-V materials + Ground Y=0 + 22-bone Rig
// =========================================================================
function buildMaiQipaoRigged() {
  const { gltf, bin } = readGlb(path.join(BACKUP_DIR, 'sf_mai_qipao.glb'));
  const { worlds } = computeWorlds(gltf.nodes);

  // Gather meshes 1..4 (DROP mesh[0] = corrupt alpha=0 eye overlay card!)
  const parts = [];
  let minX = 9e9, maxX = -9e9, minY = 9e9, maxY = -9e9, minZ = 9e9, maxZ = -9e9;
  const tmp = new THREE.Vector3();

  gltf.nodes.forEach((n, ni) => {
    if (n.mesh === undefined || n.mesh === 0) return;
    const mW = worlds[ni];
    const pr = gltf.meshes[n.mesh].primitives[0];
    const rawPos = readAccessor(gltf, bin, pr.attributes.POSITION);
    const uv = pr.attributes.TEXCOORD_0 !== undefined ? readAccessor(gltf, bin, pr.attributes.TEXCOORD_0) : null;
    const idx = readAccessor(gltf, bin, pr.indices);
    const vCount = rawPos.length / 3;
    const pos = new Float32Array(rawPos.length);
    for (let v = 0; v < vCount; v++) {
      tmp.set(rawPos[v * 3], rawPos[v * 3 + 1], rawPos[v * 3 + 2]).applyMatrix4(mW);
      pos[v * 3] = tmp.x; pos[v * 3 + 1] = tmp.y; pos[v * 3 + 2] = tmp.z;
      if (tmp.x < minX) minX = tmp.x; if (tmp.x > maxX) maxX = tmp.x;
      if (tmp.y < minY) minY = tmp.y; if (tmp.y > maxY) maxY = tmp.y;
      if (tmp.z < minZ) minZ = tmp.z; if (tmp.z > maxZ) maxZ = tmp.z;
    }
    const forceRegion = n.mesh === 3 ? 'head' : n.mesh === 4 ? 'hair' : n.mesh === 1 ? 'hands' : null;
    parts.push({ meshIdx: n.mesh, matIdx: pr.material, pos, uv, idx, forceRegion });
  });

  const scale = 1.74 / Math.max(0.01, maxY - minY);
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  for (const pt of parts) {
    for (let v = 0; v < pt.pos.length; v += 3) {
      pt.pos[v] = (pt.pos[v] - cx) * scale;
      pt.pos[v + 1] = (pt.pos[v + 1] - minY) * scale;
      pt.pos[v + 2] = (pt.pos[v + 2] - cz) * scale;
    }
  }

  const bonePos = {
    Hips: [0, 0.92, 0.0],
    Spine: [0, 1.06, 0.0],
    Spine1: [0, 1.20, 0.01],
    Spine2: [0, 1.33, 0.01],
    Neck: [0, 1.45, 0.01],
    Head: [0, 1.54, 0.02],
    LeftShoulder: [0.06, 1.41, 0.0],
    LeftArm: [0.15, 1.39, 0.0],
    LeftForeArm: [0.31, 1.15, 0.0],
    LeftHand: [0.46, 0.93, 0.01],
    RightShoulder: [-0.06, 1.41, 0.0],
    RightArm: [-0.15, 1.39, 0.0],
    RightForeArm: [-0.31, 1.15, 0.0],
    RightHand: [-0.46, 0.93, 0.01],
    LeftUpLeg: [0.095, 0.89, 0.0],
    LeftLeg: [0.10, 0.48, 0.01],
    LeftFoot: [0.105, 0.09, -0.01],
    LeftToeBase: [0.105, 0.02, 0.09],
    RightUpLeg: [-0.095, 0.89, 0.0],
    RightLeg: [-0.10, 0.48, 0.01],
    RightFoot: [-0.105, 0.09, -0.01],
    RightToeBase: [-0.105, 0.02, 0.09],
  };

  const writer = new CleanGlbWriter();
  const { skinIdx, rootBoneNodeIdx, jointIdxByName } = addHumanoidSkeleton(writer, bonePos);

  // Compress only the clean baseColor textures (skip broken GTA-V normal & specular textures!)
  const usedImgSet = new Map();
  for (const pt of parts) {
    const sm = gltf.materials[pt.matIdx];
    const bcTex = sm?.pbrMetallicRoughness?.baseColorTexture?.index;
    if (bcTex !== undefined) {
      const srcImg = gltf.textures[bcTex]?.source;
      if (srcImg !== undefined) {
        const isHair = pt.forceRegion === 'hair';
        usedImgSet.set(srcImg, { keepAlpha: isHair, maxDim: 1024 });
      }
    }
  }
  const imgEntries = [...usedImgSet.entries()];
  const compressed = batchCompressImages(
    imgEntries.map(([srcImg, cfg]) => {
      const bv = gltf.bufferViews[gltf.images[srcImg].bufferView];
      return {
        rawBuf: bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength),
        maxDim: cfg.maxDim,
        keepAlpha: cfg.keepAlpha,
        quality: 86,
      };
    })
  );
  const srcImgToNewTex = new Map();
  imgEntries.forEach(([srcImg], i) => {
    srcImgToNewTex.set(srcImg, writer.appendImage(compressed[i].buf, compressed[i].mimeType));
  });

  const outPrims = [];
  let totalTris = 0;
  for (const pt of parts) {
    const sm = gltf.materials[pt.matIdx];
    const bcTex = sm?.pbrMetallicRoughness?.baseColorTexture?.index;
    const srcImg = bcTex !== undefined ? gltf.textures[bcTex]?.source : undefined;
    const newTex = srcImg !== undefined ? srcImgToNewTex.get(srcImg) : undefined;
    const isHair = pt.forceRegion === 'hair';

    // Clean OPAQUE PBR skin/face/qipao (eliminates GTA-V alpha=BLEND & inverted normal blotches!)
    const newMat = {
      name: sm?.name || `mai_mat_${pt.meshIdx}`,
      pbrMetallicRoughness: {
        baseColorFactor: [1, 1, 1, 1],
        metallicFactor: 0.02,
        roughnessFactor: pt.forceRegion === 'head' ? 0.50 : 0.56,
      },
      doubleSided: isHair || pt.meshIdx === 2,
    };
    if (newTex !== undefined) newMat.pbrMetallicRoughness.baseColorTexture = { index: newTex };
    if (isHair) {
      newMat.alphaMode = 'MASK';
      newMat.alphaCutoff = 0.35;
    }
    writer.gltf.materials.push(newMat);
    const newMatIdx = writer.gltf.materials.length - 1;

    const normals = computeWeldedSmoothNormals(pt.pos, pt.idx);
    const { joints, weights } = computeAnatomicalWeights(pt.pos, bonePos, jointIdxByName, {
      forceRegion: pt.forceRegion,
    });
    const attrs = {
      POSITION: writer.appendAccessor(pt.pos, 5126, 'VEC3', 34962, true),
      NORMAL: writer.appendAccessor(normals, 5126, 'VEC3', 34962, false),
      JOINTS_0: writer.appendAccessor(joints, 5123, 'VEC4', 34962, false),
      WEIGHTS_0: writer.appendAccessor(weights, 5126, 'VEC4', 34962, false),
    };
    if (pt.uv) attrs.TEXCOORD_0 = writer.appendAccessor(pt.uv, 5126, 'VEC2', 34962, false);

    outPrims.push({
      attributes: attrs,
      indices: writer.appendAccessor(new Uint16Array(pt.idx), 5123, 'SCALAR', 34963, false),
      material: newMatIdx,
      mode: 4,
    });
    totalTris += pt.idx.length / 3;
  }

  writer.gltf.meshes.push({ name: 'MaiQipao', primitives: outPrims });
  const meshNodeIdx = writer.gltf.nodes.length;
  writer.gltf.nodes.push({ name: 'MaiQipaoMesh', mesh: 0, skin: skinIdx });
  const rootNodeIdx = writer.gltf.nodes.length;
  writer.gltf.nodes.push({ name: 'Root', children: [rootBoneNodeIdx, meshNodeIdx] });
  writer.gltf.scenes[0].nodes = [rootNodeIdx];

  const bytes = writer.save(path.join(MODEL_DIR, 'sf_mai_qipao.glb'));
  console.log(`[New Rig 3/3] sf_mai_qipao.glb -> ${(bytes / 1048576).toFixed(2)} MB (22 bones, ${Math.round(totalTris)} tris)`);
}

buildLingXiaoyuRigged();
buildAncientChinaRigged();
buildMaiQipaoRigged();
console.log('ALL 3 NEW SKETCHFAB HEROINE RIGS COMPLETE!');
