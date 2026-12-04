import { mkdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = resolve(__dirname, '..', 'public');
const PUBLIC_MODELS = resolve(PUBLIC_DIR, 'models');

const PM_CC0_BASE =
  'https://raw.githubusercontent.com/ToxSam/cc0-models-Polygonal-Mind/main/projects';

const POLYHAVEN_TEX_BASE =
  'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k';

const POLYHAVEN_HDR_BASE =
  'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k';

const DUNGEON_BASE =
  'https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0/main/addons/kaykit_dungeon_remastered/Assets/gltf';

const QUATERNIUS_BASE =
  'https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb';

const MIXAMO_CHARS_BASE =
  'https://huggingface.co/datasets/Linzhan/Mixamo-Animations-Characters/resolve/main/character_refined_glb';

const MIXAMO_ANIMS_BASE =
  'https://huggingface.co/datasets/Linzhan/Mixamo-Animations-Characters/resolve/main/animation';

const TALKINGHEAD_AVATARS_BASE =
  'https://raw.githubusercontent.com/met4citizen/TalkingHead/main/avatars';

const VRM_CHINA_BASE =
  'https://huggingface.co/datasets/ayyappanallamothu4/vrm-premium-models/resolve/main';

const ASSETS = [
  // Chinese / East-Asian School-Skirt & Xianxia Female 3D VRM Models (Everyone & Commercial Allowed)
  { url: `${VRM_CHINA_BASE}/22.vrm`, dest: 'vrm/jk_black_long.vrm' },
  { url: `${VRM_CHINA_BASE}/8.vrm`, dest: 'vrm/jk_black_bob.vrm' },
  { url: `${VRM_CHINA_BASE}/24.vrm`, dest: 'vrm/jk_savi_school.vrm' },
  { url: `${VRM_CHINA_BASE}/10.vrm`, dest: 'vrm/savi_china.vrm' },
  { url: `${VRM_CHINA_BASE}/29.vrm`, dest: 'vrm/savi_xianyi.vrm' },
  { url: `${VRM_CHINA_BASE}/25.vrm`, dest: 'vrm/savi_battle.vrm' },
  { url: `${VRM_CHINA_BASE}/26.vrm`, dest: 'vrm/savi_dress.vrm' },

  // Backup Female & Elder Characters (kept for fallback/compatibility)
  { url: `${TALKINGHEAD_AVATARS_BASE}/vroid.glb`, dest: 'realistic/vroid.glb' },
  { url: `${TALKINGHEAD_AVATARS_BASE}/brunette.glb`, dest: 'realistic/brunette.glb' },
  { url: `${MIXAMO_CHARS_BASE}/Akai_E_Espiritu.glb`, dest: 'realistic/Akai_E_Espiritu.glb' },
  { url: `${MIXAMO_CHARS_BASE}/Nightshade_J_Friedrich.glb`, dest: 'realistic/Nightshade_J_Friedrich.glb' },

  // 12 Diverse Monster, Demon, Mini-Boss & Boss Rigged Models (Mixamo GLB)
  { url: `${MIXAMO_CHARS_BASE}/Skeletonzombie_T_Avelange.glb`, dest: 'realistic/Skeletonzombie_T_Avelange.glb' },
  { url: `${MIXAMO_CHARS_BASE}/Vampire_A_Lusth.glb`, dest: 'realistic/Vampire_A_Lusth.glb' },
  { url: `${MIXAMO_CHARS_BASE}/Warrok_W_Kurniawan.glb`, dest: 'realistic/Warrok_W_Kurniawan.glb' },
  { url: `${MIXAMO_CHARS_BASE}/Demon_T_Wiezzorek.glb`, dest: 'realistic/Demon_T_Wiezzorek.glb' },
  { url: `${MIXAMO_CHARS_BASE}/Goblin_D_Shareyko.glb`, dest: 'realistic/Goblin_D_Shareyko.glb' },
  { url: `${MIXAMO_CHARS_BASE}/Ninja.glb`, dest: 'realistic/Ninja.glb' },
  { url: `${MIXAMO_CHARS_BASE}/Erika_Archer.glb`, dest: 'realistic/Erika_Archer.glb' },
  { url: `${MIXAMO_CHARS_BASE}/Paladin_J_Nordstrom.glb`, dest: 'realistic/Paladin_J_Nordstrom.glb' },
  { url: `${MIXAMO_CHARS_BASE}/Wizard.glb`, dest: 'realistic/Wizard.glb' },
  { url: `${MIXAMO_CHARS_BASE}/Parasite_L_Starkie.glb`, dest: 'realistic/Parasite_L_Starkie.glb' },
  { url: `${MIXAMO_CHARS_BASE}/Mutant.glb`, dest: 'realistic/Mutant.glb' },
  { url: `${MIXAMO_CHARS_BASE}/Maw_J_Laygo.glb`, dest: 'realistic/Maw_J_Laygo.glb' },
  { url: `${MIXAMO_CHARS_BASE}/Pumpkinhulk_L_Shaw.glb`, dest: 'realistic/Pumpkinhulk_L_Shaw.glb' },
  { url: `${MIXAMO_CHARS_BASE}/Brute.glb`, dest: 'realistic/Brute.glb' },

  // Graceful Upright Female Locomotion Animations (.fbx)
  { url: `${MIXAMO_ANIMS_BASE}/Breathing_Idle.fbx`, dest: 'anims/Breathing_Idle.fbx' },
  { url: `${MIXAMO_ANIMS_BASE}/Female_Walk.fbx`, dest: 'anims/Female_Walk.fbx' },
  { url: `${MIXAMO_ANIMS_BASE}/Jogging.fbx`, dest: 'anims/Jogging.fbx' },
  { url: `${MIXAMO_ANIMS_BASE}/Happy_Idle.fbx`, dest: 'anims/Happy_Idle.fbx' },

  // Where Winds Meet Style Qinggong Aerial, Jump, Flip, Flight & Plunge Animations (.fbx)
  { url: `${MIXAMO_ANIMS_BASE}/Jump.fbx`, dest: 'anims/Jump.fbx' },
  { url: `${MIXAMO_ANIMS_BASE}/Front_Twist_Flip.fbx`, dest: 'anims/Front_Twist_Flip.fbx' },
  { url: `${MIXAMO_ANIMS_BASE}/Flying.fbx`, dest: 'anims/Flying.fbx' },
  { url: `${MIXAMO_ANIMS_BASE}/Floating.fbx`, dest: 'anims/Floating.fbx' },
  { url: `${MIXAMO_ANIMS_BASE}/Falling_Idle.fbx`, dest: 'anims/Falling_Idle.fbx' },
  { url: `${MIXAMO_ANIMS_BASE}/Great_Sword_Jump_Attack.fbx`, dest: 'anims/Great_Sword_Jump_Attack.fbx' },

  // Shared Mixamo Martial Arts / Great Sword Animations (.fbx)
  { url: `${MIXAMO_ANIMS_BASE}/Great_Sword_Idle.fbx`, dest: 'anims/Great_Sword_Idle.fbx' },
  { url: `${MIXAMO_ANIMS_BASE}/Great_Sword_Run.fbx`, dest: 'anims/Great_Sword_Run.fbx' },
  { url: `${MIXAMO_ANIMS_BASE}/Great_Sword_Walk.fbx`, dest: 'anims/Great_Sword_Walk.fbx' },
  { url: `${MIXAMO_ANIMS_BASE}/Great_Sword_Attack.fbx`, dest: 'anims/Great_Sword_Attack.fbx' },
  { url: `${MIXAMO_ANIMS_BASE}/Great_Sword_Slash_3.fbx`, dest: 'anims/Great_Sword_Slash_3.fbx' },
  { url: `${MIXAMO_ANIMS_BASE}/Great_Sword_Slash.fbx`, dest: 'anims/Great_Sword_Slash.fbx' },
  { url: `${MIXAMO_ANIMS_BASE}/Great_Sword_High_Spin_Attack.fbx`, dest: 'anims/Great_Sword_High_Spin_Attack.fbx' },
  { url: `${MIXAMO_ANIMS_BASE}/Standing_2H_Magic_Area_Attack_02.fbx`, dest: 'anims/Standing_2H_Magic_Area_Attack_02.fbx' },
  { url: `${MIXAMO_ANIMS_BASE}/Sprinting_Forward_Roll.fbx`, dest: 'anims/Sprinting_Forward_Roll.fbx' },
  { url: `${MIXAMO_ANIMS_BASE}/Hit_Reaction_4.fbx`, dest: 'anims/Hit_Reaction_4.fbx' },
  { url: `${MIXAMO_ANIMS_BASE}/Falling_Back_Death.fbx`, dest: 'anims/Falling_Back_Death.fbx' },
  { url: `${MIXAMO_ANIMS_BASE}/Roar.fbx`, dest: 'anims/Roar.fbx' },

  // Outdoor Xianxia Mountain & Forest Props (CC0 Quaternius Nature, Crops & Medieval Packs)
  { url: `${QUATERNIUS_BASE}/crops_pack/Bamboo_1.glb`, dest: 'nature/Bamboo_1.glb' },
  { url: `${QUATERNIUS_BASE}/crops_pack/Bamboo_2.glb`, dest: 'nature/Bamboo_2.glb' },
  { url: `${QUATERNIUS_BASE}/crops_pack/Bamboo_3.glb`, dest: 'nature/Bamboo_3.glb' },
  { url: `${QUATERNIUS_BASE}/nature_pack/PineTree_1.glb`, dest: 'nature/PineTree_1.glb' },
  { url: `${QUATERNIUS_BASE}/nature_pack/PineTree_3.glb`, dest: 'nature/PineTree_3.glb' },
  { url: `${QUATERNIUS_BASE}/nature_pack/PineTree_Autumn_1.glb`, dest: 'nature/PineTree_Autumn_1.glb' },
  { url: `${QUATERNIUS_BASE}/nature_pack/PineTree_Snow_1.glb`, dest: 'nature/PineTree_Snow_1.glb' },
  { url: `${QUATERNIUS_BASE}/nature_pack/Willow_1.glb`, dest: 'nature/Willow_1.glb' },
  { url: `${QUATERNIUS_BASE}/nature_pack/Willow_Autumn_1.glb`, dest: 'nature/Willow_Autumn_1.glb' },
  { url: `${QUATERNIUS_BASE}/nature_pack/Willow_Snow_1.glb`, dest: 'nature/Willow_Snow_1.glb' },
  { url: `${QUATERNIUS_BASE}/nature_pack/CommonTree_1.glb`, dest: 'nature/CommonTree_1.glb' },
  { url: `${QUATERNIUS_BASE}/nature_pack/CommonTree_Autumn_1.glb`, dest: 'nature/CommonTree_Autumn_1.glb' },
  { url: `${QUATERNIUS_BASE}/nature_pack/CommonTree_Dead_1.glb`, dest: 'nature/CommonTree_Dead_1.glb' },
  { url: `${QUATERNIUS_BASE}/nature_pack/Rock_1.glb`, dest: 'nature/Rock_1.glb' },
  { url: `${QUATERNIUS_BASE}/nature_pack/Rock_3.glb`, dest: 'nature/Rock_3.glb' },
  { url: `${QUATERNIUS_BASE}/nature_pack/Rock_Moss_1.glb`, dest: 'nature/Rock_Moss_1.glb' },
  { url: `${QUATERNIUS_BASE}/nature_pack/Rock_Moss_3.glb`, dest: 'nature/Rock_Moss_3.glb' },
  { url: `${QUATERNIUS_BASE}/nature_pack/Rock_Snow_1.glb`, dest: 'nature/Rock_Snow_1.glb' },
  { url: `${QUATERNIUS_BASE}/nature_pack/Bush_1.glb`, dest: 'nature/Bush_1.glb' },
  { url: `${QUATERNIUS_BASE}/nature_pack/Flowers.glb`, dest: 'nature/Flowers.glb' },
  { url: `${QUATERNIUS_BASE}/nature_pack/Grass.glb`, dest: 'nature/Grass.glb' },
  { url: `${QUATERNIUS_BASE}/medieval_village_pack/Gazebo.glb`, dest: 'nature/Gazebo.glb' },
  { url: `${QUATERNIUS_BASE}/medieval_village_pack/Bonfire_Lit.glb`, dest: 'nature/Bonfire_Lit.glb' },

  // Modular Dungeon Architecture & Interactive Props (CC0 KayKit Dungeon Remastered 1.0)
  { url: `${DUNGEON_BASE}/floor_tile_large.gltf.glb`, dest: 'dungeon/floor_tile_large.glb' },
  { url: `${DUNGEON_BASE}/floor_tile_large_rocks.gltf.glb`, dest: 'dungeon/floor_tile_large_rocks.glb' },
  { url: `${DUNGEON_BASE}/floor_tile_big_grate.gltf.glb`, dest: 'dungeon/floor_tile_big_grate.glb' },
  { url: `${DUNGEON_BASE}/wall.gltf.glb`, dest: 'dungeon/wall.glb' },
  { url: `${DUNGEON_BASE}/wall_arched.gltf.glb`, dest: 'dungeon/wall_arched.glb' },
  { url: `${DUNGEON_BASE}/wall_cracked.gltf.glb`, dest: 'dungeon/wall_cracked.glb' },
  { url: `${DUNGEON_BASE}/wall_doorway.glb`, dest: 'dungeon/wall_doorway.glb' },
  { url: `${DUNGEON_BASE}/wall_gated.glb`, dest: 'dungeon/wall_gated.glb' },
  { url: `${DUNGEON_BASE}/pillar.gltf.glb`, dest: 'dungeon/pillar.glb' },
  { url: `${DUNGEON_BASE}/pillar_decorated.gltf.glb`, dest: 'dungeon/pillar_decorated.glb' },
  { url: `${DUNGEON_BASE}/torch_mounted.gltf.glb`, dest: 'dungeon/torch_mounted.glb' },
  { url: `${DUNGEON_BASE}/torch_lit.gltf.glb`, dest: 'dungeon/torch_lit.glb' },
  { url: `${DUNGEON_BASE}/chest.glb`, dest: 'dungeon/chest.glb' },
  { url: `${DUNGEON_BASE}/chest_gold.glb`, dest: 'dungeon/chest_gold.glb' },
  { url: `${DUNGEON_BASE}/table_long_decorated_A.gltf.glb`, dest: 'dungeon/table_long_decorated_A.glb' },
  { url: `${DUNGEON_BASE}/barrel_large_decorated.gltf.glb`, dest: 'dungeon/barrel_large_decorated.glb' },
  { url: `${DUNGEON_BASE}/crates_stacked.gltf.glb`, dest: 'dungeon/crates_stacked.glb' },
  { url: `${DUNGEON_BASE}/banner_blue.gltf.glb`, dest: 'dungeon/banner_blue.glb' },
  { url: `${DUNGEON_BASE}/banner_red.gltf.glb`, dest: 'dungeon/banner_red.glb' },
  { url: `${DUNGEON_BASE}/banner_yellow.gltf.glb`, dest: 'dungeon/banner_yellow.glb' },
  { url: `${DUNGEON_BASE}/coin_stack_large.gltf.glb`, dest: 'dungeon/coin_stack_large.glb' },
  { url: `${DUNGEON_BASE}/bottle_A_green.gltf.glb`, dest: 'dungeon/bottle_A_green.glb' },
  { url: `${DUNGEON_BASE}/key.gltf.glb`, dest: 'dungeon/key.glb' },

  // Studio-Designed Traditional Asian / Xianxia Architecture & Landscape Models (CC0 Polygonal Mind)
  { url: `${PM_CC0_BASE}/lunar-year/ArchBanner.glb`, dest: 'scenery/ArchBanner.glb' },
  { url: `${PM_CC0_BASE}/lunar-year/BellStructure.glb`, dest: 'scenery/BellStructure.glb' },
  { url: `${PM_CC0_BASE}/lunar-year/Dragon.glb`, dest: 'scenery/Dragon.glb' },
  { url: `${PM_CC0_BASE}/lunar-year/MainAltar.glb`, dest: 'scenery/MainAltar.glb' },
  { url: `${PM_CC0_BASE}/lunar-year/Portal.glb`, dest: 'scenery/Portal.glb' },
  { url: `${PM_CC0_BASE}/lunar-year/OutterLamp.glb`, dest: 'scenery/OutterLamp.glb' },
  { url: `${PM_CC0_BASE}/lunar-year/Lamp01.glb`, dest: 'scenery/Lamp01.glb' },
  { url: `${PM_CC0_BASE}/abm/Sakura01_Art.glb`, dest: 'scenery/Sakura01_Art.glb' },
  { url: `${PM_CC0_BASE}/tomb-chaser-2/Shrine_Art.glb`, dest: 'scenery/Shrine_Art.glb' },
  { url: `${PM_CC0_BASE}/avatar-garden/Mountain01.glb`, dest: 'scenery/Mountain01.glb' },
  { url: `${PM_CC0_BASE}/avatar-garden/Mountain02.glb`, dest: 'scenery/Mountain02.glb' },

  // Photorealistic 1K PBR Terrain Texture Sets (CC0 Poly Haven — Diffuse + Normal + Roughness)
  { url: `${POLYHAVEN_TEX_BASE}/aerial_grass_rock/aerial_grass_rock_diff_1k.jpg`, dest: '../textures/terrain/aerial_grass_rock_diff.jpg' },
  { url: `${POLYHAVEN_TEX_BASE}/aerial_grass_rock/aerial_grass_rock_nor_gl_1k.jpg`, dest: '../textures/terrain/aerial_grass_rock_nor.jpg' },
  { url: `${POLYHAVEN_TEX_BASE}/aerial_grass_rock/aerial_grass_rock_rough_1k.jpg`, dest: '../textures/terrain/aerial_grass_rock_rough.jpg' },
  { url: `${POLYHAVEN_TEX_BASE}/forrest_ground_01/forrest_ground_01_diff_1k.jpg`, dest: '../textures/terrain/forrest_ground_01_diff.jpg' },
  { url: `${POLYHAVEN_TEX_BASE}/forrest_ground_01/forrest_ground_01_nor_gl_1k.jpg`, dest: '../textures/terrain/forrest_ground_01_nor.jpg' },
  { url: `${POLYHAVEN_TEX_BASE}/forrest_ground_01/forrest_ground_01_rough_1k.jpg`, dest: '../textures/terrain/forrest_ground_01_rough.jpg' },
  { url: `${POLYHAVEN_TEX_BASE}/snow_02/snow_02_diff_1k.jpg`, dest: '../textures/terrain/snow_02_diff.jpg' },
  { url: `${POLYHAVEN_TEX_BASE}/snow_02/snow_02_nor_gl_1k.jpg`, dest: '../textures/terrain/snow_02_nor.jpg' },
  { url: `${POLYHAVEN_TEX_BASE}/snow_02/snow_02_rough_1k.jpg`, dest: '../textures/terrain/snow_02_rough.jpg' },
  { url: `${POLYHAVEN_TEX_BASE}/rock_wall_02/rock_wall_02_diff_1k.jpg`, dest: '../textures/terrain/rock_wall_02_diff.jpg' },
  { url: `${POLYHAVEN_TEX_BASE}/rock_wall_02/rock_wall_02_nor_gl_1k.jpg`, dest: '../textures/terrain/rock_wall_02_nor.jpg' },
  { url: `${POLYHAVEN_TEX_BASE}/rock_wall_02/rock_wall_02_rough_1k.jpg`, dest: '../textures/terrain/rock_wall_02_rough.jpg' },
  { url: `${POLYHAVEN_TEX_BASE}/cobblestone_pavement/cobblestone_pavement_diff_1k.jpg`, dest: '../textures/terrain/cobblestone_pavement_diff.jpg' },
  { url: `${POLYHAVEN_TEX_BASE}/cobblestone_pavement/cobblestone_pavement_nor_gl_1k.jpg`, dest: '../textures/terrain/cobblestone_pavement_nor.jpg' },
  { url: `${POLYHAVEN_TEX_BASE}/cobblestone_pavement/cobblestone_pavement_rough_1k.jpg`, dest: '../textures/terrain/cobblestone_pavement_rough.jpg' },

  // True 360° 1K HDRI Skyboxes (CC0 Poly Haven — Day / Sunset / Night)
  { url: `${POLYHAVEN_HDR_BASE}/aristea_wreck_puresky_1k.hdr`, dest: '../textures/hdri/day_sky.hdr' },
  { url: `${POLYHAVEN_HDR_BASE}/belfast_sunset_1k.hdr`, dest: '../textures/hdri/sunset_sky.hdr' },
  { url: `${POLYHAVEN_HDR_BASE}/kloppenheim_02_puresky_1k.hdr`, dest: '../textures/hdri/night_sky.hdr' },
];

async function fileExistsWithSize(filePath) {
  try {
    const info = await stat(filePath);
    return info.size > 0;
  } catch {
    return false;
  }
}

async function downloadWithRetry(url, destPath, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        redirect: 'follow',
        headers: { 'User-Agent': 'ThanhVanBiCanh3D-AssetFetcher/3.0' },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      const buf = Buffer.from(await res.arrayBuffer());
      if (destPath.endsWith('.glb') || destPath.endsWith('.vrm')) {
        const magic = buf.subarray(0, 4).toString('ascii');
        if (magic !== 'glTF') {
          throw new Error(`Invalid glTF/VRM header "${magic}"`);
        }
      } else if (destPath.endsWith('.fbx')) {
        const header = buf.subarray(0, 18).toString('ascii');
        if (!header.startsWith('Kaydara FBX')) {
          throw new Error(`Invalid FBX header "${header}"`);
        }
      } else if (destPath.endsWith('.jpg') || destPath.endsWith('.jpeg')) {
        if (buf[0] !== 0xff || buf[1] !== 0xd8) {
          throw new Error('Invalid JPEG header');
        }
      } else if (destPath.endsWith('.hdr')) {
        const header = buf.subarray(0, 10).toString('ascii');
        if (!header.startsWith('#?RADIANCE') && !header.startsWith('#?RGBE')) {
          throw new Error(`Invalid HDRI header "${header}"`);
        }
      }
      await mkdir(dirname(destPath), { recursive: true });
      await writeFile(destPath, buf);
      return buf.length;
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 800 * attempt));
    }
  }
  return 0;
}

async function main() {
  console.log(`Downloading ${ASSETS.length} Xianxia VRM, monster, animation, nature & dungeon assets to ${PUBLIC_MODELS} ...`);
  let downloaded = 0;
  let skipped = 0;
  let totalBytes = 0;

  const CONCURRENCY = 5;
  const queue = [...ASSETS];

  async function worker() {
    while (queue.length > 0) {
      const item = queue.shift();
      if (!item) break;
      const destPath = join(PUBLIC_MODELS, item.dest);
      if (await fileExistsWithSize(destPath)) {
        const info = await stat(destPath);
        totalBytes += info.size;
        skipped++;
        continue;
      }
      const bytes = await downloadWithRetry(item.url, destPath);
      totalBytes += bytes;
      downloaded++;
      console.log(`  [OK] ${item.dest} (${(bytes / 1024).toFixed(1)} KB)`);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  console.log(
    `Done! Downloaded: ${downloaded}, Skipped: ${skipped}, Total size: ${(totalBytes / (1024 * 1024)).toFixed(2)} MB`
  );
}

main().catch((err) => {
  console.error('Asset download failed:', err);
  process.exit(1);
});
