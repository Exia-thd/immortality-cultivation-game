/**
 * Reproducible CC0 Photogrammetry Nature & Terrain Downloader + Meshopt Optimizer.
 * Source: Poly Haven API (100% CC0 Public Domain — https://polyhaven.com/)
 *
 * Downloads:
 *  - 21 Photogrammetry 3D Models (Rocks, Mossy Boulders, Cliffs, Mountainside,
 *    Fir/Forest/Quiver Trees, Dead Trunks, Stumps, Ferns, Shrubs, Moss, Stone Fire Pit)
 *    -> Optimized with @gltf-transform/cli (prune + dedup + simplify + meshopt)
 *    -> Saved as lean single-file GLBs in public/models/realistic_nature/ph_*.glb
 *  - 6 Photogrammetry 2K PBR Terrain Texture Sets (Diffuse + Normal_GL + Roughness)
 *    -> Saved in public/textures/terrain/
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');
const MODELS_OUT = path.join(PUBLIC_DIR, 'models', 'realistic_nature');
const TEX_OUT = path.join(PUBLIC_DIR, 'textures', 'terrain');
const TMP_ROOT = path.join(os.tmpdir(), 'thanhvan-polyhaven-build');

fs.mkdirSync(MODELS_OUT, { recursive: true });
fs.mkdirSync(TEX_OUT, { recursive: true });
fs.mkdirSync(TMP_ROOT, { recursive: true });

const MODELS = [
  // Rocks, Mossy Boulders, Cliffs & Horizon Mountain
  { id: 'rock_moss_set_01', out: 'ph_rock_moss_01.glb', simplify: 0.45, error: 0.008 },
  { id: 'rock_moss_set_02', out: 'ph_rock_moss_02.glb', simplify: 0.45, error: 0.008 },
  { id: 'boulder_01', out: 'ph_boulder_01.glb', simplify: 0.22, error: 0.01 },
  { id: 'rock_07', out: 'ph_rock_07.glb', simplify: 0.40, error: 0.008 },
  { id: 'rock_09', out: 'ph_rock_09.glb', simplify: 0.40, error: 0.008 },
  { id: 'rock_face_01', out: 'ph_rock_face_01.glb', simplify: 0.55, error: 0.008 },
  { id: 'rock_face_02', out: 'ph_rock_face_02.glb', simplify: 0.55, error: 0.008 },
  { id: 'namaqualand_cliff_01', out: 'ph_cliff_01.glb', simplify: 0.30, error: 0.01 },
  { id: 'mountainside', out: 'ph_mountainside.glb', simplify: 0.18, error: 0.012 },

  // Photogrammetry Trees, Deadwood & Stumps
  { id: 'fir_sapling', out: 'ph_fir_tree.glb', simplify: 0.08, error: 0.025 },
  { id: 'tree_small_02', out: 'ph_forest_tree.glb', simplify: 0.05, error: 0.03 },
  { id: 'quiver_tree_02', out: 'ph_quiver_tree.glb', simplify: 0.30, error: 0.012 },
  { id: 'dead_tree_trunk_02', out: 'ph_dead_trunk.glb', simplify: 0.25, error: 0.01 },
  { id: 'tree_stump_01', out: 'ph_stump.glb', simplify: 0.30, error: 0.01 },

  // Photogrammetry Ferns, Shrubs, Moss & Stone Camp Prop
  { id: 'fern_02', out: 'ph_fern.glb', simplify: 0.70, error: 0.008 },
  { id: 'shrub_02', out: 'ph_shrub_02.glb', simplify: 0.45, error: 0.012 },
  { id: 'shrub_03', out: 'ph_shrub_03.glb', simplify: 0.45, error: 0.012 },
  { id: 'shrub_04', out: 'ph_shrub_04.glb', simplify: 0.45, error: 0.012 },
  { id: 'shrub_sorrel_01', out: 'ph_shrub_sorrel.glb', simplify: 0.50, error: 0.012 },
  { id: 'moss_01', out: 'ph_moss.glb', simplify: 0.65, error: 0.008 },
  { id: 'stone_fire_pit', out: 'ph_fire_pit.glb', simplify: 0.35, error: 0.01 },
];

const TERRAIN_TEXTURES = [
  'forest_ground_04',
  'brown_mud_leaves_01',
  'rock_face_03',
  'mossy_rock',
  'stone_tiles_02',
  'ganges_river_pebbles',
];

async function downloadFile(url, destPath) {
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  const res = await fetch(url, { headers: { 'User-Agent': 'ThanhVanBiCanh3D-AssetBuilder/1.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(destPath, buf);
  return buf.length;
}

function runGltfTransform(args) {
  const isWin = process.platform === 'win32';
  const cmd = isWin ? 'npx.cmd' : 'npx';
  execFileSync(cmd, ['--yes', '@gltf-transform/cli', ...args], {
    stdio: 'pipe',
    shell: isWin,
  });
}

async function processModel(spec) {
  const outGlb = path.join(MODELS_OUT, spec.out);
  if (fs.existsSync(outGlb) && fs.statSync(outGlb).size > 20_000) {
    console.log(`[SKIP] ${spec.out} (${(fs.statSync(outGlb).size / 1024).toFixed(0)} KB)`);
    return;
  }

  console.log(`\n[FETCH] ${spec.id} -> ${spec.out}`);
  const metaRes = await fetch(`https://api.polyhaven.com/files/${spec.id}`);
  if (!metaRes.ok) throw new Error(`PolyHaven API ${metaRes.status} for ${spec.id}`);
  const meta = await metaRes.json();
  const g1 = meta?.gltf?.['1k']?.gltf || meta?.gltf?.['2k']?.gltf;
  if (!g1 || !g1.url) throw new Error(`No 1k/2k GLTF found for ${spec.id}`);

  const workDir = path.join(TMP_ROOT, spec.id);
  fs.rmSync(workDir, { recursive: true, force: true });
  fs.mkdirSync(workDir, { recursive: true });

  const gltfName = path.basename(new URL(g1.url).pathname);
  const gltfLocal = path.join(workDir, gltfName);
  await downloadFile(g1.url, gltfLocal);

  if (g1.include) {
    const entries = Object.entries(g1.include);
    await Promise.all(
      entries.map(([relPath, info]) => downloadFile(info.url, path.join(workDir, relPath)))
    );
  }

  const packedGlb = path.join(workDir, 'packed.glb');
  const simpGlb = path.join(workDir, 'simplified.glb');

  // 1) Pack GLTF + bin + textures into single GLB & dedup/prune
  runGltfTransform(['copy', gltfLocal, packedGlb]);

  // 2) Simplify high-poly scans into game-ready triangle budgets while preserving UV & foliage
  let stageIn = packedGlb;
  if (spec.simplify < 0.99) {
    try {
      runGltfTransform([
        'simplify',
        packedGlb,
        simpGlb,
        '--ratio',
        String(spec.simplify),
        '--error',
        String(spec.error),
      ]);
      stageIn = simpGlb;
    } catch (e) {
      console.warn(`  [WARN] simplify fallback for ${spec.id}:`, e.message?.slice(0, 120));
    }
  }

  // 3) Meshopt-compress for tiny disk size & instant GPU upload (AssetLoader has MeshoptDecoder!)
  try {
    runGltfTransform(['meshopt', stageIn, outGlb, '--level', 'medium']);
  } catch (e) {
    console.warn(`  [WARN] meshopt fallback for ${spec.id}, copying simplified GLB`);
    fs.copyFileSync(stageIn, outGlb);
  }

  const finalKB = (fs.statSync(outGlb).size / 1024).toFixed(0);
  console.log(`  [OK] ${spec.out} -> ${finalKB} KB`);
  fs.rmSync(workDir, { recursive: true, force: true });
}

async function processTerrainTexture(id) {
  const diffOut = path.join(TEX_OUT, `${id}_diff.jpg`);
  const norOut = path.join(TEX_OUT, `${id}_nor.jpg`);
  const roughOut = path.join(TEX_OUT, `${id}_rough.jpg`);

  if (fs.existsSync(diffOut) && fs.existsSync(norOut) && fs.existsSync(roughOut)) {
    console.log(`[SKIP TEX] ${id}`);
    return;
  }

  console.log(`[FETCH TEX 2K] ${id}`);
  const metaRes = await fetch(`https://api.polyhaven.com/files/${id}`);
  if (!metaRes.ok) throw new Error(`PolyHaven API ${metaRes.status} for tex ${id}`);
  const meta = await metaRes.json();

  const pickUrl = (ch) => ch?.['2k']?.jpg?.url || ch?.['1k']?.jpg?.url || ch?.['2k']?.png?.url || ch?.['1k']?.png?.url;
  const diffUrl = pickUrl(meta.Diffuse) || pickUrl(meta.col) || pickUrl(meta.Albedo);
  const norUrl = pickUrl(meta.nor_gl) || pickUrl(meta.Nor) || pickUrl(meta.nor_dx);
  const roughUrl = pickUrl(meta.Rough) || pickUrl(meta.rough_ao) || pickUrl(meta.arm);

  if (!diffUrl || !norUrl || !roughUrl) {
    throw new Error(`Missing map channel for ${id}: diff=${!!diffUrl} nor=${!!norUrl} rough=${!!roughUrl}`);
  }

  const [b1, b2, b3] = await Promise.all([
    downloadFile(diffUrl, diffOut),
    downloadFile(norUrl, norOut),
    downloadFile(roughUrl, roughOut),
  ]);
  console.log(`  [OK TEX] ${id}: diff=${(b1 / 1024).toFixed(0)}KB nor=${(b2 / 1024).toFixed(0)}KB rough=${(b3 / 1024).toFixed(0)}KB`);
}

async function main() {
  console.log('=== Downloading 6 Poly Haven 2K PBR Terrain Texture Sets ===');
  for (const id of TERRAIN_TEXTURES) {
    await processTerrainTexture(id);
  }

  console.log('\n=== Downloading & Optimizing 21 Poly Haven Photogrammetry 3D Models ===');
  for (const spec of MODELS) {
    await processModel(spec);
  }

  console.log('\nALL REALISTIC NATURE ASSETS READY!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
