import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUDIO_ROOT = path.resolve(__dirname, '../public/audio');

const KENNEY_RPG = 'https://raw.githubusercontent.com/Boyquotes/kenney-rpg-audio-for-godot/main/addons/kenney%20rpg%20audio';
const KENNEY_IMPACT = 'https://raw.githubusercontent.com/Boyquotes/kenney-impact-sounds-for-godot/main/addons/kenney%20impact%20sounds';

const AUDIO_FILES = [
  // === BGM & AMBIENCE (Wikimedia Commons — Public Domain / CC BY 3.0) ===
  {
    dest: 'bgm/guzheng_explore.mp3',
    url: 'https://upload.wikimedia.org/wikipedia/commons/a/aa/Guzheng_Morning_%28Antti_Luode%29.mp3',
  },
  {
    dest: 'bgm/boss_battle.ogg',
    url: 'https://upload.wikimedia.org/wikipedia/commons/e/e6/%E3%80%90%E7%84%A1%E6%96%99%E3%83%95%E3%83%AA%E3%83%BCBGM%E3%80%91%E3%83%80%E3%83%BC%E3%82%AF%E3%83%A1%E3%83%AB%E3%83%98%E3%83%B3%E6%88%A6%E9%97%98%E6%9B%B2%E3%80%8CThunderclap%E3%80%8D.ogg',
  },
  {
    dest: 'bgm/nature_ambience.ogg',
    url: 'https://upload.wikimedia.org/wikipedia/commons/0/0a/20090610_0_ambience.ogg',
  },

  // === REAL SWORD CLASHES & THUNDERCLAP (Wikimedia Commons — CC BY 4.0) ===
  {
    dest: 'sfx/sword_slash_1.mp3',
    url: 'https://upload.wikimedia.org/wikipedia/commons/9/9b/Sword_Clash_%28Gravity_Sound%29.mp3',
  },
  {
    dest: 'sfx/sword_slash_2.mp3',
    url: 'https://upload.wikimedia.org/wikipedia/commons/5/51/Sword_Clash_3_%28Gravity_Sound%29.mp3',
  },
  {
    dest: 'sfx/sword_slash_3.mp3',
    url: 'https://upload.wikimedia.org/wikipedia/commons/9/9a/Sword_Clash_5_%28Gravity_Sound%29.mp3',
  },
  {
    dest: 'sfx/thunderclap.wav',
    url: 'https://upload.wikimedia.org/wikipedia/commons/a/ac/Nosferatu_thunderclap_-_Richard_Humphries.wav',
  },

  // === KENNEY RPG AUDIO & IMPACT SOUNDS (CC0 1.0 Public Domain) ===
  { dest: 'sfx/draw_sword_1.ogg', url: `${KENNEY_RPG}/draw_knife_1.ogg` },
  { dest: 'sfx/draw_sword_2.ogg', url: `${KENNEY_RPG}/draw_knife_2.ogg` },
  { dest: 'sfx/blade_slice_1.ogg', url: `${KENNEY_RPG}/knife_slice.ogg` },
  { dest: 'sfx/blade_slice_2.ogg', url: `${KENNEY_RPG}/knife_slice_2.ogg` },
  { dest: 'sfx/dash_whoosh_1.ogg', url: `${KENNEY_RPG}/cloth_1.ogg` },
  { dest: 'sfx/dash_whoosh_2.ogg', url: `${KENNEY_RPG}/cloth_2.ogg` },
  { dest: 'sfx/coin_pickup_1.ogg', url: `${KENNEY_RPG}/handle_coins.ogg` },
  { dest: 'sfx/coin_pickup_2.ogg', url: `${KENNEY_RPG}/handle_coins_2.ogg` },
  { dest: 'sfx/door_open.ogg', url: `${KENNEY_RPG}/door_open_1.ogg` },
  { dest: 'sfx/wood_break.ogg', url: `${KENNEY_IMPACT}/impact_wood_heavy_000.ogg` },
  { dest: 'sfx/hit_normal_1.ogg', url: `${KENNEY_IMPACT}/impact_punch_heavy_000.ogg` },
  { dest: 'sfx/hit_normal_2.ogg', url: `${KENNEY_IMPACT}/impact_punch_heavy_001.ogg` },
  { dest: 'sfx/hit_crit_1.ogg', url: `${KENNEY_IMPACT}/impact_metal_heavy_000.ogg` },
  { dest: 'sfx/hit_crit_2.ogg', url: `${KENNEY_IMPACT}/impact_metal_heavy_001.ogg` },
  { dest: 'sfx/temple_bell.ogg', url: `${KENNEY_IMPACT}/impact_bell_heavy_000.ogg` },
  { dest: 'sfx/crystal_chime.ogg', url: `${KENNEY_IMPACT}/impact_glass_light_000.ogg` },
  { dest: 'sfx/step_grass_1.ogg', url: `${KENNEY_IMPACT}/footstep_grass_000.ogg` },
  { dest: 'sfx/step_grass_2.ogg', url: `${KENNEY_IMPACT}/footstep_grass_001.ogg` },
  { dest: 'sfx/step_grass_3.ogg', url: `${KENNEY_IMPACT}/footstep_grass_002.ogg` },
  { dest: 'sfx/step_stone_1.ogg', url: `${KENNEY_IMPACT}/footstep_concrete_000.ogg` },
  { dest: 'sfx/step_stone_2.ogg', url: `${KENNEY_IMPACT}/footstep_concrete_001.ogg` },
  { dest: 'sfx/step_stone_3.ogg', url: `${KENNEY_IMPACT}/footstep_concrete_002.ogg` },
  { dest: 'sfx/step_snow_1.ogg', url: `${KENNEY_IMPACT}/footstep_snow_000.ogg` },
  { dest: 'sfx/step_snow_2.ogg', url: `${KENNEY_IMPACT}/footstep_snow_001.ogg` },
];

async function downloadOne(item) {
  const fullPath = path.join(AUDIO_ROOT, item.dest);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  if (fs.existsSync(fullPath) && fs.statSync(fullPath).size > 512) {
    console.log(`[skip] ${item.dest} (${(fs.statSync(fullPath).size / 1024).toFixed(1)} KB)`);
    return;
  }
  const res = await fetch(item.url, {
    headers: { 'User-Agent': 'ThanhVanBiCanh3D-AudioDownloader/1.0 (https://github.com/Exia-thd/immortality-cultivation-game)' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} downloading ${item.dest} from ${item.url}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 512) {
    throw new Error(`File too small (${buf.length} B) for ${item.dest}`);
  }
  fs.writeFileSync(fullPath, buf);
  console.log(`[ok]   ${item.dest} (${(buf.length / 1024).toFixed(1)} KB)`);
}

async function main() {
  console.log(`Downloading ${AUDIO_FILES.length} open-source audio assets to ${AUDIO_ROOT}...`);
  let totalBytes = 0;
  for (const item of AUDIO_FILES) {
    await downloadOne(item);
    totalBytes += fs.statSync(path.join(AUDIO_ROOT, item.dest)).size;
  }
  console.log(`All ${AUDIO_FILES.length} open-source audio files verified! Total: ${(totalBytes / (1024 * 1024)).toFixed(2)} MB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
