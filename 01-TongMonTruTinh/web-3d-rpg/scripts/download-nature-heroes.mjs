import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MODELS_ROOT = path.resolve(__dirname, '../public/models');

const PM = 'https://raw.githubusercontent.com/ToxSam/cc0-models-Polygonal-Mind/main/projects';
const VRM_HF = 'https://huggingface.co/datasets/ayyappanallamothu4/vrm-premium-models/resolve/main';
const VRM_SHUAI = 'https://huggingface.co/datasets/shuaishuaicdp/VRM/resolve/main';
const VRM_IMMERGO = 'https://huggingface.co/datasets/chienngoc2/immergo-vrm-assets/resolve/main';
const VRM_CAM = 'https://huggingface.co/camenduru/vrm/resolve/main';
const VRM_VIVIAN = 'https://huggingface.co/datasets/sp2772/VIVIAN_VRM/resolve/main';

const ASSETS = [
  // Verified 100% Female Anime, Summer/Bikini/Midriff, Chinese Hanfu/Qipao & Japanese Traditional VRM Models
  { dest: 'vrm/vrm_starlight.vrm', url: `${VRM_HF}/6.vrm`, forceRefresh: true },
  { dest: 'vrm/vrm_flame_girl.vrm', url: `${VRM_HF}/18.vrm` },
  { dest: 'vrm/vrm_fox_fairy.vrm', url: `${VRM_HF}/20.vrm` },
  { dest: 'vrm/vrm_cat_qipao.vrm', url: `${VRM_HF}/21.vrm` },
  { dest: 'vrm/vrm_blood_girl.vrm', url: `${VRM_HF}/27.vrm` },
  { dest: 'vrm/vrm_elder_female.vrm', url: `${VRM_HF}/30.vrm` },
  { dest: 'vrm/vrm_hanfu_red.vrm', url: `${VRM_HF}/32.vrm` },
  { dest: 'vrm/vrm_thunder_girl.vrm', url: `${VRM_HF}/33.vrm` },
  { dest: 'vrm/vrm_water_girl.vrm', url: `${VRM_SHUAI}/6231013805233726257.vrm` },
  { dest: 'vrm/vrm_summer_mini.vrm', url: `${VRM_HF}/12.vrm` },
  { dest: 'vrm/vrm_summer_short.vrm', url: `${VRM_HF}/13.vrm` },
  { dest: 'vrm/vrm_odango_girl.vrm', url: `${VRM_SHUAI}/7759704671414503471.vrm` },
  { dest: 'vrm/vrm_flower_girl.vrm', url: `${VRM_SHUAI}/7059432225102797152.vrm` },
  { dest: 'vrm/vrm_midriff_shorts.vrm', url: `${VRM_IMMERGO}/Erika_Outfit2.vrm` },
  { dest: 'vrm/vrm_beach_bikini.vrm', url: `${VRM_IMMERGO}/YumiOurfit2.vrm` },
  { dest: 'vrm/vrm_goth_cat_mini.vrm', url: `${VRM_CAM}/1523055959633311930.vrm` },
  { dest: 'vrm/vrm_pink_strapless.vrm', url: `${VRM_CAM}/394038051522433296.vrm` },
  { dest: 'vrm/vrm_violet_fantasy.vrm', url: `${VRM_VIVIAN}/vivian.vrm` },
  { dest: 'vrm/vrm_phoenix_goddess.vrm', url: `${VRM_IMMERGO}/phuongkimhoang.vrm` },
  { dest: 'vrm/vrm_abyss_empress.vrm', url: `${VRM_IMMERGO}/bainingning.vrm` },

  // 16 Studio-Art Stylized CC0 Trees, Flowers, Grass Clumps, Crystals & Rocks (Polygonal Mind CC0)
  { dest: 'scenery/ArtTree01.glb', url: `${PM}/MomusPark/Tree_01_Art.glb` },
  { dest: 'scenery/ArtTree02.glb', url: `${PM}/MomusPark/Tree_02_Art.glb` },
  { dest: 'scenery/ArtTree03.glb', url: `${PM}/MomusPark/Tree_03_Art.glb` },
  { dest: 'scenery/ArtTree04.glb', url: `${PM}/MomusPark/Tree_04_Art.glb` },
  { dest: 'scenery/AbmTree01.glb', url: `${PM}/abm/Tree01_Art.glb` },
  { dest: 'scenery/AeroTree01.glb', url: `${PM}/aero-system/Tree_01_Art.glb` },
  { dest: 'scenery/HoloTree01.glb', url: `${PM}/abm/HoloTree01_Art.glb` },
  { dest: 'scenery/BranchFlowers01.glb', url: `${PM}/abm/BranchFlowers01_Art.glb` },
  { dest: 'scenery/ArtBush01.glb', url: `${PM}/MomusPark/Bush_01_Art.glb` },
  { dest: 'scenery/ArtBush02.glb', url: `${PM}/MomusPark/Bush_02_Art.glb` },
  { dest: 'scenery/ArtFlower01.glb', url: `${PM}/MomusPark/Flower_01_a.glb` },
  { dest: 'scenery/ArtFlower02.glb', url: `${PM}/MomusPark/Flower_02_a_Art.glb` },
  { dest: 'scenery/ArtGrass01.glb', url: `${PM}/MomusPark/Grass_01_a.glb` },
  { dest: 'scenery/ArtMushroom01.glb', url: `${PM}/MomusPark/Mushroom_01_Art.glb` },
  { dest: 'scenery/ArtRock01.glb', url: `${PM}/MomusPark/Rock_01_Art.glb` },
  { dest: 'scenery/CrystalCluster.glb', url: `${PM}/crystal-crossroads/Crystal_Cluster.glb` },
];

async function downloadOne(item) {
  const fullPath = path.join(MODELS_ROOT, item.dest);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  if (!item.forceRefresh && fs.existsSync(fullPath) && fs.statSync(fullPath).size > 2048) {
    console.log(`[skip] ${item.dest} (${(fs.statSync(fullPath).size / 1024).toFixed(0)} KB)`);
    return;
  }
  const res = await fetch(item.url, {
    headers: { 'User-Agent': 'ThanhVanBiCanh3D-AssetDownloader/1.0' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${item.dest} (${item.url})`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 2048) {
    throw new Error(`Unexpected small payload (${buf.length} B) for ${item.dest}`);
  }
  fs.writeFileSync(fullPath, buf);
  console.log(`[ok]   ${item.dest} (${(buf.length / 1024).toFixed(0)} KB)`);
}

async function main() {
  console.log(`Downloading ${ASSETS.length} studio-art CC0 nature & VRM heroine assets...`);
  let total = 0;
  for (const item of ASSETS) {
    await downloadOne(item);
    total += fs.statSync(path.join(MODELS_ROOT, item.dest)).size;
  }
  console.log(`All ${ASSETS.length} assets ready! Total: ${(total / (1024 * 1024)).toFixed(2)} MB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
