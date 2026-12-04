import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { OpenWorldRegionId } from '../core/openWorldGenerator';

export type CharacterModelKey =
  | 'VrmJkLong'
  | 'VrmJkBob'
  | 'VrmJkSavi'
  | 'VrmChina'
  | 'VrmXianYi'
  | 'VrmBattle'
  | 'VrmDress'
  | 'VRoid'
  | 'Brunette'
  | 'Akai'
  | 'Nightshade'
  | 'SkeletonZombie'
  | 'Vampire'
  | 'Warrok'
  | 'Demon'
  | 'Goblin'
  | 'Ninja'
  | 'Archer'
  | 'Paladin'
  | 'Wizard'
  | 'Parasite'
  | 'Mutant'
  | 'Maw'
  | 'Pumpkinhulk'
  | 'Brute';

export type SharedAnimKey =
  | 'Breathing_Idle'
  | 'Female_Walk'
  | 'Jogging'
  | 'Happy_Idle'
  | 'Jump'
  | 'Front_Twist_Flip'
  | 'Flying'
  | 'Floating'
  | 'Falling_Idle'
  | 'Great_Sword_Jump_Attack'
  | 'Great_Sword_Idle'
  | 'Great_Sword_Run'
  | 'Great_Sword_Walk'
  | 'Great_Sword_Attack'
  | 'Great_Sword_Slash_3'
  | 'Great_Sword_Slash'
  | 'Great_Sword_High_Spin_Attack'
  | 'Standing_2H_Magic_Area_Attack_02'
  | 'Sprinting_Forward_Roll'
  | 'Hit_Reaction_4'
  | 'Falling_Back_Death'
  | 'Roar';

export type DungeonModelKey =
  | 'floor_tile_large'
  | 'floor_tile_large_rocks'
  | 'floor_tile_big_grate'
  | 'wall'
  | 'wall_arched'
  | 'wall_cracked'
  | 'wall_doorway'
  | 'wall_gated'
  | 'pillar'
  | 'pillar_decorated'
  | 'torch_mounted'
  | 'torch_lit'
  | 'chest'
  | 'chest_gold'
  | 'table_long_decorated_A'
  | 'barrel_large_decorated'
  | 'crates_stacked'
  | 'banner_blue'
  | 'banner_red'
  | 'banner_yellow'
  | 'coin_stack_large'
  | 'bottle_A_green'
  | 'key';

export type NatureModelKey =
  | 'Bamboo_1'
  | 'Bamboo_2'
  | 'Bamboo_3'
  | 'PineTree_1'
  | 'PineTree_3'
  | 'PineTree_Autumn_1'
  | 'PineTree_Snow_1'
  | 'Willow_1'
  | 'Willow_Autumn_1'
  | 'Willow_Snow_1'
  | 'CommonTree_1'
  | 'CommonTree_Autumn_1'
  | 'CommonTree_Dead_1'
  | 'Rock_1'
  | 'Rock_3'
  | 'Rock_Moss_1'
  | 'Rock_Moss_3'
  | 'Rock_Snow_1'
  | 'Bush_1'
  | 'Flowers'
  | 'Grass'
  | 'Gazebo'
  | 'Bonfire_Lit';

const CHARACTER_PATHS: Record<CharacterModelKey, string> = {
  VrmJkLong: '/models/vrm/jk_black_long.vrm',
  VrmJkBob: '/models/vrm/jk_black_bob.vrm',
  VrmJkSavi: '/models/vrm/jk_savi_school.vrm',
  VrmChina: '/models/vrm/savi_china.vrm',
  VrmXianYi: '/models/vrm/savi_xianyi.vrm',
  VrmBattle: '/models/vrm/savi_battle.vrm',
  VrmDress: '/models/vrm/savi_dress.vrm',
  VRoid: '/models/realistic/vroid.glb',
  Brunette: '/models/realistic/brunette.glb',
  Akai: '/models/realistic/Akai_E_Espiritu.glb',
  Nightshade: '/models/realistic/Nightshade_J_Friedrich.glb',
  SkeletonZombie: '/models/realistic/Skeletonzombie_T_Avelange.glb',
  Vampire: '/models/realistic/Vampire_A_Lusth.glb',
  Warrok: '/models/realistic/Warrok_W_Kurniawan.glb',
  Demon: '/models/realistic/Demon_T_Wiezzorek.glb',
  Goblin: '/models/realistic/Goblin_D_Shareyko.glb',
  Ninja: '/models/realistic/Ninja.glb',
  Archer: '/models/realistic/Erika_Archer.glb',
  Paladin: '/models/realistic/Paladin_J_Nordstrom.glb',
  Wizard: '/models/realistic/Wizard.glb',
  Parasite: '/models/realistic/Parasite_L_Starkie.glb',
  Mutant: '/models/realistic/Mutant.glb',
  Maw: '/models/realistic/Maw_J_Laygo.glb',
  Pumpkinhulk: '/models/realistic/Pumpkinhulk_L_Shaw.glb',
  Brute: '/models/realistic/Brute.glb',
};

const ANIM_PATHS: Record<SharedAnimKey, string> = {
  Breathing_Idle: '/models/anims/Breathing_Idle.fbx',
  Female_Walk: '/models/anims/Female_Walk.fbx',
  Jogging: '/models/anims/Jogging.fbx',
  Happy_Idle: '/models/anims/Happy_Idle.fbx',
  Jump: '/models/anims/Jump.fbx',
  Front_Twist_Flip: '/models/anims/Front_Twist_Flip.fbx',
  Flying: '/models/anims/Flying.fbx',
  Floating: '/models/anims/Floating.fbx',
  Falling_Idle: '/models/anims/Falling_Idle.fbx',
  Great_Sword_Jump_Attack: '/models/anims/Great_Sword_Jump_Attack.fbx',
  Great_Sword_Idle: '/models/anims/Great_Sword_Idle.fbx',
  Great_Sword_Run: '/models/anims/Great_Sword_Run.fbx',
  Great_Sword_Walk: '/models/anims/Great_Sword_Walk.fbx',
  Great_Sword_Attack: '/models/anims/Great_Sword_Attack.fbx',
  Great_Sword_Slash_3: '/models/anims/Great_Sword_Slash_3.fbx',
  Great_Sword_Slash: '/models/anims/Great_Sword_Slash.fbx',
  Great_Sword_High_Spin_Attack: '/models/anims/Great_Sword_High_Spin_Attack.fbx',
  Standing_2H_Magic_Area_Attack_02: '/models/anims/Standing_2H_Magic_Area_Attack_02.fbx',
  Sprinting_Forward_Roll: '/models/anims/Sprinting_Forward_Roll.fbx',
  Hit_Reaction_4: '/models/anims/Hit_Reaction_4.fbx',
  Falling_Back_Death: '/models/anims/Falling_Back_Death.fbx',
  Roar: '/models/anims/Roar.fbx',
};

const DUNGEON_PATHS: Record<DungeonModelKey, string> = {
  floor_tile_large: '/models/dungeon/floor_tile_large.glb',
  floor_tile_large_rocks: '/models/dungeon/floor_tile_large_rocks.glb',
  floor_tile_big_grate: '/models/dungeon/floor_tile_big_grate.glb',
  wall: '/models/dungeon/wall.glb',
  wall_arched: '/models/dungeon/wall_arched.glb',
  wall_cracked: '/models/dungeon/wall_cracked.glb',
  wall_doorway: '/models/dungeon/wall_doorway.glb',
  wall_gated: '/models/dungeon/wall_gated.glb',
  pillar: '/models/dungeon/pillar.glb',
  pillar_decorated: '/models/dungeon/pillar_decorated.glb',
  torch_mounted: '/models/dungeon/torch_mounted.glb',
  torch_lit: '/models/dungeon/torch_lit.glb',
  chest: '/models/dungeon/chest.glb',
  chest_gold: '/models/dungeon/chest_gold.glb',
  table_long_decorated_A: '/models/dungeon/table_long_decorated_A.glb',
  barrel_large_decorated: '/models/dungeon/barrel_large_decorated.glb',
  crates_stacked: '/models/dungeon/crates_stacked.glb',
  banner_blue: '/models/dungeon/banner_blue.glb',
  banner_red: '/models/dungeon/banner_red.glb',
  banner_yellow: '/models/dungeon/banner_yellow.glb',
  coin_stack_large: '/models/dungeon/coin_stack_large.glb',
  bottle_A_green: '/models/dungeon/bottle_A_green.glb',
  key: '/models/dungeon/key.glb',
};

const NATURE_PATHS: Record<NatureModelKey, string> = {
  Bamboo_1: '/models/nature/Bamboo_1.glb',
  Bamboo_2: '/models/nature/Bamboo_2.glb',
  Bamboo_3: '/models/nature/Bamboo_3.glb',
  PineTree_1: '/models/nature/PineTree_1.glb',
  PineTree_3: '/models/nature/PineTree_3.glb',
  PineTree_Autumn_1: '/models/nature/PineTree_Autumn_1.glb',
  PineTree_Snow_1: '/models/nature/PineTree_Snow_1.glb',
  Willow_1: '/models/nature/Willow_1.glb',
  Willow_Autumn_1: '/models/nature/Willow_Autumn_1.glb',
  Willow_Snow_1: '/models/nature/Willow_Snow_1.glb',
  CommonTree_1: '/models/nature/CommonTree_1.glb',
  CommonTree_Autumn_1: '/models/nature/CommonTree_Autumn_1.glb',
  CommonTree_Dead_1: '/models/nature/CommonTree_Dead_1.glb',
  Rock_1: '/models/nature/Rock_1.glb',
  Rock_3: '/models/nature/Rock_3.glb',
  Rock_Moss_1: '/models/nature/Rock_Moss_1.glb',
  Rock_Moss_3: '/models/nature/Rock_Moss_3.glb',
  Rock_Snow_1: '/models/nature/Rock_Snow_1.glb',
  Bush_1: '/models/nature/Bush_1.glb',
  Flowers: '/models/nature/Flowers.glb',
  Grass: '/models/nature/Grass.glb',
  Gazebo: '/models/nature/Gazebo.glb',
  Bonfire_Lit: '/models/nature/Bonfire_Lit.glb',
};

export type SceneryModelKey =
  | 'ArchBanner'
  | 'BellStructure'
  | 'Dragon'
  | 'MainAltar'
  | 'Portal'
  | 'Shrine'
  | 'OutterLamp'
  | 'Lamp01'
  | 'Sakura'
  | 'Mountain01'
  | 'Mountain02';

const SCENERY_PATHS: Record<SceneryModelKey, string> = {
  ArchBanner: '/models/scenery/ArchBanner.glb',
  BellStructure: '/models/scenery/BellStructure.glb',
  Dragon: '/models/scenery/Dragon.glb',
  MainAltar: '/models/scenery/MainAltar.glb',
  Portal: '/models/scenery/Portal.glb',
  Shrine: '/models/scenery/Shrine_Art.glb',
  OutterLamp: '/models/scenery/OutterLamp.glb',
  Lamp01: '/models/scenery/Lamp01.glb',
  Sakura: '/models/scenery/Sakura01_Art.glb',
  Mountain01: '/models/scenery/Mountain01.glb',
  Mountain02: '/models/scenery/Mountain02.glb',
};

export type TerrainPbrKey =
  | 'aerial_grass_rock'
  | 'forrest_ground_01'
  | 'snow_02'
  | 'rock_wall_02'
  | 'cobblestone_pavement';

export interface TerrainPbrSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

export interface HdriEnvSet {
  skyTexture: THREE.Texture;
  envMap: THREE.Texture;
}

export function getZoneTerrainPbrKey(zoneId: OpenWorldRegionId): TerrainPbrKey {
  switch (zoneId) {
    case 'sanctuary':
    case 'peach_valley':
      return 'aerial_grass_rock';
    case 'bamboo_forest':
      return 'forrest_ground_01';
    case 'snow_peaks':
      return 'snow_02';
    case 'volcanic_basin':
    case 'thunder_ruins':
      return 'rock_wall_02';
  }
}

export function getZoneSceneryKeys(zoneId: OpenWorldRegionId): SceneryModelKey[] {
  const shared: SceneryModelKey[] = ['Portal', 'OutterLamp', 'Lamp01', 'Shrine', 'Mountain01', 'Mountain02'];
  switch (zoneId) {
    case 'sanctuary':
      return [...shared, 'ArchBanner', 'BellStructure', 'Dragon', 'Sakura'];
    case 'bamboo_forest':
      return [...shared, 'ArchBanner', 'MainAltar'];
    case 'peach_valley':
      return [...shared, 'ArchBanner', 'MainAltar', 'Sakura'];
    case 'snow_peaks':
      return [...shared, 'BellStructure', 'MainAltar'];
    case 'volcanic_basin':
      return [...shared, 'Dragon', 'MainAltar'];
    case 'thunder_ruins':
      return [...shared, 'BellStructure', 'Dragon', 'MainAltar'];
  }
}

/** Maps VRoid / VRM 0.x J_Bip_* bone names to canonical Mixamo bone keys */
const VROID_TO_MIXAMO: Record<string, string> = {
  j_bip_c_hips: 'hips',
  j_bip_c_spine: 'spine',
  j_bip_c_chest: 'spine1',
  j_bip_c_upperchest: 'spine2',
  j_bip_c_neck: 'neck',
  j_bip_c_head: 'head',
  j_bip_l_shoulder: 'leftshoulder',
  j_bip_l_upperarm: 'leftarm',
  j_bip_l_lowerarm: 'leftforearm',
  j_bip_l_hand: 'lefthand',
  j_bip_r_shoulder: 'rightshoulder',
  j_bip_r_upperarm: 'rightarm',
  j_bip_r_lowerarm: 'rightforearm',
  j_bip_r_hand: 'righthand',
  j_bip_l_upperleg: 'leftupleg',
  j_bip_l_lowerleg: 'leftleg',
  j_bip_l_foot: 'leftfoot',
  j_bip_l_toes: 'lefttoebase',
  j_bip_r_upperleg: 'rightupleg',
  j_bip_r_lowerleg: 'rightleg',
  j_bip_r_foot: 'rightfoot',
  j_bip_r_toes: 'righttoebase',
  j_bip_l_thumb1: 'lefthandthumb1',
  j_bip_l_thumb2: 'lefthandthumb2',
  j_bip_l_thumb3: 'lefthandthumb3',
  j_bip_l_index1: 'lefthandindex1',
  j_bip_l_index2: 'lefthandindex2',
  j_bip_l_index3: 'lefthandindex3',
  j_bip_r_thumb1: 'righthandthumb1',
  j_bip_r_thumb2: 'righthandthumb2',
  j_bip_r_thumb3: 'righthandthumb3',
  j_bip_r_index1: 'righthandindex1',
  j_bip_r_index2: 'righthandindex2',
  j_bip_r_index3: 'righthandindex3',
};

export interface ClonedCharacter {
  root: THREE.Group;
  model: THREE.Object3D;
  rightHandBone: THREE.Object3D | null;
  backBone: THREE.Object3D | null;
  isVrm0: boolean;
  animations: THREE.AnimationClip[];
}

export interface MixamoRestPoseData {
  boneRestWorld: Map<string, THREE.Quaternion>;
  parentRestWorld: Map<string, THREE.Quaternion>;
}

interface SharedAnimData {
  clip: THREE.AnimationClip;
  restPose: MixamoRestPoseData;
}

export function normalizeBoneName(name: string): string {
  const clean = name.replace(/^mixamorig\d*:?/i, '').toLowerCase();
  return VROID_TO_MIXAMO[clean] ?? clean;
}

/**
 * Extracts world rest-pose quaternions for every bone and its parent from a loaded Mixamo FBX skeleton.
 * Required to convert Mixamo bone-space keyframes (where legs are rotated 180° Z and arms ±90°)
 * onto VRM 0.x identity-rest skeletons without flipping legs upside-down!
 */
export function extractMixamoRestPose(fbxRoot: THREE.Object3D): MixamoRestPoseData {
  fbxRoot.updateMatrixWorld(true);
  const boneRestWorld = new Map<string, THREE.Quaternion>();
  const parentRestWorld = new Map<string, THREE.Quaternion>();

  fbxRoot.traverse((obj) => {
    if (!obj.name) return;
    const norm = normalizeBoneName(obj.name);
    if (boneRestWorld.has(norm)) return;

    const restQ = new THREE.Quaternion();
    obj.getWorldQuaternion(restQ);
    boneRestWorld.set(norm, restQ);

    const parentQ = new THREE.Quaternion();
    if (obj.parent) {
      obj.parent.getWorldQuaternion(parentQ);
    }
    parentRestWorld.set(norm, parentQ);
  });

  return { boneRestWorld, parentRestWorld };
}

/**
 * Retargets a Mixamo Y-up (+Z forward) FBX animation clip onto Mixamo GLB OR VRM 0.x (-Z forward) skeletons:
 * - Maps both Mixamo and VRoid J_Bip_* bone names seamlessly
 * - Preserves only quaternion tracks (prevents cm-vs-m floating drift)
 * - Left-multiplies Hips keyframes by hipsRestOffset for Blender-exported Mixamo GLBs (+90° X Armature)
 * - For VRM 0.x identity-rest skeletons: applies exact @pixiv/three-vrm rest-pose formula
 *   q_world = W_parent * q_anim * inv(W_bone), followed by 180° Y conjugation (-x, y, -z, w)
 *   so legs stand straight down on the ground and arms hold the Hengdao naturally!
 */
export function retargetClipForModel(
  sourceClip: THREE.AnimationClip,
  clipName: string,
  boneMap: Map<string, string>,
  hipsRestOffset: THREE.Quaternion | null,
  isVrm0 = false,
  mixamoRestPose?: MixamoRestPoseData
): THREE.AnimationClip {
  const newTracks: THREE.KeyframeTrack[] = [];
  const tmpQ = new THREE.Quaternion();
  const outQ = new THREE.Quaternion();
  const identityQ = new THREE.Quaternion();

  for (const track of sourceClip.tracks) {
    const dotIdx = track.name.lastIndexOf('.');
    if (dotIdx <= 0) continue;
    const rawBone = track.name.slice(0, dotIdx);
    const prop = track.name.slice(dotIdx + 1);

    if (prop !== 'quaternion') continue;

    const norm = normalizeBoneName(rawBone);
    const targetBone = boneMap.get(norm);
    if (!targetBone) continue;

    const cloned = track.clone();
    cloned.name = `${targetBone}.${prop}`;

    if (isVrm0) {
      const parentW = mixamoRestPose?.parentRestWorld.get(norm) ?? identityQ;
      const boneW = mixamoRestPose?.boneRestWorld.get(norm) ?? identityQ;
      const boneWInv = boneW.clone().invert();

      const vals = cloned.values;
      for (let i = 0; i < vals.length; i += 4) {
        tmpQ.set(vals[i], vals[i + 1], vals[i + 2], vals[i + 3]);
        // 1. Strip Mixamo bone bind orientation into world T-pose delta: W_parent * q_anim * inv(W_bone)
        outQ.copy(parentW).multiply(tmpQ).multiply(boneWInv);
        // 2. Conjugate R_y(π) * outQ * R_y(-π) = (-x, +y, -z, +w) for VRM 0.x (-Z forward)
        vals[i] = -outQ.x;
        vals[i + 1] = outQ.y;
        vals[i + 2] = -outQ.z;
        vals[i + 3] = outQ.w;
      }
    } else if (norm === 'hips' && hipsRestOffset) {
      const vals = cloned.values;
      for (let i = 0; i < vals.length; i += 4) {
        tmpQ.set(vals[i], vals[i + 1], vals[i + 2], vals[i + 3]);
        outQ.copy(hipsRestOffset).multiply(tmpQ);
        vals[i] = outQ.x;
        vals[i + 1] = outQ.y;
        vals[i + 2] = outQ.z;
        vals[i + 3] = outQ.w;
      }
    }

    newTracks.push(cloned);
  }

  return new THREE.AnimationClip(clipName, sourceClip.duration, newTracks);
}

/**
 * Normalizes glTF/VRM materials so skin, Chinese silk/hanfu fabrics, and anime hair
 * render brightly and vibrantly under both outdoor sun and dungeon torchlight.
 */
function fixCharacterMaterials(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m) continue;
      if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        const std = m as THREE.MeshStandardMaterial;
        if (std.metalness > 0.25) {
          std.metalness = 0.08;
        }
        std.roughness = Math.max(0.42, Math.min(0.9, std.roughness));
        std.envMapIntensity = 1.15;
        if (std.map) {
          std.map.colorSpace = THREE.SRGBColorSpace;
        }
        std.needsUpdate = true;
      } else if ((m as THREE.MeshBasicMaterial).isMeshBasicMaterial) {
        const basic = m as THREE.MeshBasicMaterial;
        if (basic.map) {
          basic.map.colorSpace = THREE.SRGBColorSpace;
        }
        basic.needsUpdate = true;
      }
    }
  });
}

export class AssetLibrary {
  private readonly gltfLoader = new GLTFLoader();
  private readonly fbxLoader = new FBXLoader();
  private readonly texLoader = new THREE.TextureLoader();
  private readonly rgbeLoader = new RGBELoader();
  private readonly charCache = new Map<CharacterModelKey, GLTF>();
  private readonly charInflight = new Map<CharacterModelKey, Promise<void>>();
  private readonly dungeonCache = new Map<DungeonModelKey, GLTF>();
  private readonly natureCache = new Map<NatureModelKey, GLTF>();
  private readonly sceneryCache = new Map<SceneryModelKey, GLTF>();
  private readonly sceneryInflight = new Map<SceneryModelKey, Promise<void>>();
  private readonly terrainPbrCache = new Map<TerrainPbrKey, TerrainPbrSet>();
  private readonly hdriCache = new Map<'day' | 'sunset' | 'night', HdriEnvSet>();
  private readonly sharedAnims = new Map<SharedAnimKey, SharedAnimData>();

  /**
   * Fast startup preload: loads animations, all lightweight nature & dungeon props,
   * the default Chinese school-skirt hero + Savi China NPC + core Map #1 monsters (~2-3s total),
   * while remaining VRM heroes & deep-map monsters load seamlessly on-demand / background!
   */
  async preloadAll(onProgress?: (loaded: number, total: number, label: string) => void): Promise<void> {
    await MeshoptDecoder.ready;
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);

    const coreChars: CharacterModelKey[] = [
      'VrmJkLong',
      'VrmChina',
      'Goblin',
      'Archer',
      'Paladin',
      'Pumpkinhulk',
      'Brute',
    ];
    const animKeys = Object.keys(ANIM_PATHS) as SharedAnimKey[];
    const dungKeys = Object.keys(DUNGEON_PATHS) as DungeonModelKey[];
    const natKeys = Object.keys(NATURE_PATHS) as NatureModelKey[];
    const total = coreChars.length + animKeys.length + dungKeys.length + natKeys.length;
    let loaded = 0;

    const bump = (label: string) => {
      loaded++;
      onProgress?.(loaded, total, label);
    };

    const loadCoreChars = Promise.all(
      coreChars.map(async (key) => {
        await this.loadCharacterAsset(key);
        bump(key);
      })
    );

    const loadAnims = Promise.all(
      animKeys.map(async (key) => {
        try {
          const fbx = await this.fbxLoader.loadAsync(ANIM_PATHS[key]);
          if (fbx.animations.length > 0) {
            const clip = fbx.animations[0].clone();
            clip.name = key;
            const restPose = extractMixamoRestPose(fbx);
            this.sharedAnims.set(key, { clip, restPose });
          }
        } catch (err) {
          console.warn(`[AssetLibrary] Failed animation "${key}":`, err);
        } finally {
          bump(key);
        }
      })
    );

    const loadDungeon = Promise.all(
      dungKeys.map(async (key) => {
        try {
          const gltf = await this.gltfLoader.loadAsync(DUNGEON_PATHS[key]);
          this.preparePropScene(gltf.scene);
          this.dungeonCache.set(key, gltf);
        } catch (err) {
          console.warn(`[AssetLibrary] Failed dungeon prop "${key}":`, err);
        } finally {
          bump(key);
        }
      })
    );

    const loadNature = Promise.all(
      natKeys.map(async (key) => {
        try {
          const gltf = await this.gltfLoader.loadAsync(NATURE_PATHS[key]);
          this.preparePropScene(gltf.scene);
          this.natureCache.set(key, gltf);
        } catch (err) {
          console.warn(`[AssetLibrary] Failed nature prop "${key}":`, err);
        } finally {
          bump(key);
        }
      })
    );

    await Promise.all([loadCoreChars, loadAnims, loadDungeon, loadNature]);
  }

  /** Lazily loads any additional VRM heroes or biome-specific monsters on demand (deduplicated) */
  async ensureCharactersLoaded(keys: readonly CharacterModelKey[]): Promise<void> {
    const unique = Array.from(new Set(keys));
    await Promise.all(unique.map((k) => this.loadCharacterAsset(k)));
  }

  /** Lazily loads studio Asian architecture & landscape GLB models for the active zone only */
  async ensureSceneryLoaded(keys: readonly SceneryModelKey[]): Promise<void> {
    const unique = Array.from(new Set(keys));
    await Promise.all(
      unique.map((k) => {
        if (this.sceneryCache.has(k)) return Promise.resolve();
        const existing = this.sceneryInflight.get(k);
        if (existing) return existing;
        const p = (async () => {
          try {
            const gltf = await this.gltfLoader.loadAsync(SCENERY_PATHS[k]);
            this.preparePropScene(gltf.scene);
            this.sceneryCache.set(k, gltf);
          } catch (err) {
            console.warn(`[AssetLibrary] Failed scenery "${k}":`, err);
          } finally {
            this.sceneryInflight.delete(k);
          }
        })();
        this.sceneryInflight.set(k, p);
        return p;
      })
    );
  }

  /** Loads and caches a 1K Poly Haven CC0 PBR texture set (Diffuse + Normal + Roughness) */
  async loadTerrainPbrSet(key: TerrainPbrKey, repeat = 26): Promise<TerrainPbrSet | null> {
    const cached = this.terrainPbrCache.get(key);
    if (cached) return cached;
    try {
      const base = `/textures/terrain/${key}`;
      const [map, normalMap, roughnessMap] = await Promise.all([
        this.texLoader.loadAsync(`${base}_diff.jpg`),
        this.texLoader.loadAsync(`${base}_nor.jpg`),
        this.texLoader.loadAsync(`${base}_rough.jpg`),
      ]);
      map.colorSpace = THREE.SRGBColorSpace;
      for (const tex of [map, normalMap, roughnessMap]) {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeat, repeat);
        tex.anisotropy = 8;
        tex.needsUpdate = true;
      }
      const set: TerrainPbrSet = { map, normalMap, roughnessMap };
      this.terrainPbrCache.set(key, set);
      return set;
    } catch (err) {
      console.warn(`[AssetLibrary] Failed terrain PBR "${key}":`, err);
      return null;
    }
  }

  getTerrainPbrSet(key: TerrainPbrKey): TerrainPbrSet | null {
    return this.terrainPbrCache.get(key) ?? null;
  }

  /** Loads & caches a true 360° 1K Poly Haven HDRI skybox + PMREM IBL reflection map */
  async loadHdriEnvironment(
    timeOfDay: 'day' | 'sunset' | 'night',
    renderer: THREE.WebGLRenderer
  ): Promise<HdriEnvSet | null> {
    const cached = this.hdriCache.get(timeOfDay);
    if (cached) return cached;
    try {
      const path = `/textures/hdri/${timeOfDay}_sky.hdr`;
      const hdrTex = await this.rgbeLoader.loadAsync(path);
      hdrTex.mapping = THREE.EquirectangularReflectionMapping;
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const envMap = pmrem.fromEquirectangular(hdrTex).texture;
      pmrem.dispose();
      const result: HdriEnvSet = { skyTexture: hdrTex, envMap };
      this.hdriCache.set(timeOfDay, result);
      return result;
    } catch (err) {
      console.warn(`[AssetLibrary] Failed HDRI "${timeOfDay}":`, err);
      return null;
    }
  }

  /** Gently prefetches the other 2 school-skirt VRM heroes in the background after Title Screen shows */
  prefetchSecondaryHeroes(): void {
    void this.ensureCharactersLoaded(['VrmJkBob', 'VrmJkSavi']);
  }

  /** Background-loads remaining monster models for seamless Open World exploration */
  prefetchOpenWorldMonsters(): void {
    void this.ensureCharactersLoaded([
      'SkeletonZombie',
      'Vampire',
      'Warrok',
      'Demon',
      'Ninja',
      'Wizard',
      'Parasite',
      'Mutant',
      'Maw',
    ]);
  }

  private loadCharacterAsset(key: CharacterModelKey): Promise<void> {
    if (this.charCache.has(key)) return Promise.resolve();
    const existing = this.charInflight.get(key);
    if (existing) return existing;

    const promise = (async () => {
      try {
        const gltf = await this.gltfLoader.loadAsync(CHARACTER_PATHS[key]);
        fixCharacterMaterials(gltf.scene);
        this.charCache.set(key, gltf);
      } catch (err) {
        console.warn(`[AssetLibrary] Failed character "${key}":`, err);
      } finally {
        this.charInflight.delete(key);
      }
    })();

    this.charInflight.set(key, promise);
    return promise;
  }

  private preparePropScene(scene: THREE.Object3D): void {
    scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
  }

  cloneCharacter(key: CharacterModelKey, targetHeight = 1.76): ClonedCharacter {
    const wrapper = new THREE.Group();
    wrapper.name = `CharWrapper_${key}`;

    const gltf = this.charCache.get(key);
    if (!gltf) {
      const fb = this.createFallbackHumanoid(targetHeight);
      wrapper.add(fb);
      return { root: wrapper, model: fb, rightHandBone: null, backBone: null, isVrm0: false, animations: [] };
    }

    const cloned = SkeletonUtils.clone(gltf.scene);
    fixCharacterMaterials(cloned);

    // Detect VRM 0.x skeleton (J_Bip_C_Hips faces -Z -> rotate 180° around Y to face +Z!)
    let isVrm0 = false;
    cloned.traverse((obj) => {
      if (obj.name && obj.name.toLowerCase().startsWith('j_bip_')) {
        isVrm0 = true;
      }
    });
    if (isVrm0) {
      cloned.rotation.y = Math.PI;
    }

    // Measure actual bounding height and normalize cleanly to realistic human height & feet at y = 0
    cloned.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(cloned);
    const rawHeight = box.max.y - box.min.y;
    if (rawHeight > 0.01 && Number.isFinite(rawHeight)) {
      const scaleFactor = targetHeight / rawHeight;
      cloned.scale.multiplyScalar(scaleFactor);
      cloned.updateMatrixWorld(true);
      const scaledBox = new THREE.Box3().setFromObject(cloned);
      cloned.position.y -= scaledBox.min.y;
    }

    wrapper.add(cloned);

    const boneMap = new Map<string, string>();
    let rightHandBone: THREE.Object3D | null = null;
    let spine2Bone: THREE.Object3D | null = null;
    let spine1Bone: THREE.Object3D | null = null;
    let spineBone: THREE.Object3D | null = null;
    let hipsRestOffset: THREE.Quaternion | null = null;

    cloned.traverse((obj) => {
      if (!obj.name) return;
      const norm = normalizeBoneName(obj.name);
      if (!boneMap.has(norm)) {
        boneMap.set(norm, obj.name);
      }
      if (norm === 'righthand') {
        rightHandBone = obj;
      } else if (norm === 'spine2') {
        spine2Bone = obj;
      } else if (norm === 'spine1') {
        spine1Bone = obj;
      } else if (norm === 'spine') {
        spineBone = obj;
      }
      if (!isVrm0 && norm === 'hips' && Math.abs(obj.quaternion.x) > 0.5) {
        hipsRestOffset = obj.quaternion.clone().normalize();
      }
    });

    const backBone = spine2Bone ?? spine1Bone ?? spineBone;

    const animations: THREE.AnimationClip[] = [];
    for (const [animName, animData] of this.sharedAnims.entries()) {
      animations.push(
        retargetClipForModel(animData.clip, animName, boneMap, hipsRestOffset, isVrm0, animData.restPose)
      );
    }

    return { root: wrapper, model: cloned, rightHandBone, backBone, isVrm0, animations };
  }

  cloneProp(key: DungeonModelKey, receiveOnly = false): THREE.Object3D {
    const gltf = this.dungeonCache.get(key);
    if (!gltf) {
      return this.createFallbackProp(key);
    }
    const clone = gltf.scene.clone(true);
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = !receiveOnly;
        mesh.receiveShadow = true;
      }
    });
    return clone;
  }

  cloneNature(key: NatureModelKey, castShadow = true): THREE.Object3D {
    const gltf = this.natureCache.get(key);
    if (!gltf) {
      return this.createFallbackProp(key);
    }
    const clone = gltf.scene.clone(true);
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = castShadow;
        mesh.receiveShadow = true;
      }
    });
    return clone;
  }

  /**
   * Clones a studio-designed CC0 Asian/landscape GLB model and normalizes its pivot
   * cleanly onto y = 0 (centered on X/Z) scaled accurately to targetHeight meters!
   */
  cloneScenery(key: SceneryModelKey, targetHeight: number, castShadow = true): THREE.Group | null {
    const gltf = this.sceneryCache.get(key);
    if (!gltf) return null;
    const clone = gltf.scene.clone(true);
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = castShadow;
        mesh.receiveShadow = true;
      }
    });
    const wrapper = new THREE.Group();
    wrapper.name = `Scenery_${key}`;
    wrapper.add(clone);

    wrapper.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const h = Math.max(0.05, size.y);
    const scale = targetHeight / h;
    clone.scale.multiplyScalar(scale);
    clone.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    return wrapper;
  }

  private createFallbackHumanoid(height: number): THREE.Object3D {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.28, height * 0.55, 6, 10),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.6 })
    );
    body.position.y = height * 0.5;
    body.castShadow = true;
    group.add(body);
    return group;
  }

  private createFallbackProp(key: string): THREE.Object3D {
    const size = key.startsWith('floor') ? [4, 0.2, 4] : [1, 1, 1];
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(size[0], size[1], size[2]),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 })
    );
    mesh.receiveShadow = true;
    mesh.castShadow = !key.startsWith('floor');
    return mesh;
  }
}
