import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { OpenWorldRegionId } from '../core/openWorldGenerator';
import { applyFoliageWindShader, applyGenshinCharacterShader } from './stylizedShaders';

export type CharacterModelKey =
  | 'VrmJkLong'
  | 'VrmJkBob'
  | 'VrmFlameGirl'
  | 'VrmThunderGirl'
  | 'VrmWaterGirl'
  | 'VrmBloodGirl'
  | 'VrmHanfuRed'
  | 'VrmStarlight'
  | 'VrmCatQipao'
  | 'VrmFoxFairy'
  | 'VrmSummerMini'
  | 'VrmSummerShort'
  | 'VrmOdango'
  | 'VrmFlowerGirl'
  | 'VrmMidriffShorts'
  | 'VrmBeachBikini'
  | 'VrmGothCatMini'
  | 'VrmPinkStrapless'
  | 'VrmVioletFantasy'
  | 'VrmPhoenixGoddess'
  | 'VrmAbyssEmpress'
  | 'VrmElderFemale'
  | 'VrmChina'
  | 'VrmXianYi'
  | 'VrmBattle'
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
  VrmFlameGirl: '/models/vrm/vrm_flame_girl.vrm',
  VrmThunderGirl: '/models/vrm/vrm_thunder_girl.vrm',
  VrmWaterGirl: '/models/vrm/vrm_water_girl.vrm',
  VrmBloodGirl: '/models/vrm/vrm_blood_girl.vrm',
  VrmHanfuRed: '/models/vrm/vrm_hanfu_red.vrm',
  VrmStarlight: '/models/vrm/vrm_starlight.vrm',
  VrmCatQipao: '/models/vrm/vrm_cat_qipao.vrm',
  VrmFoxFairy: '/models/vrm/vrm_fox_fairy.vrm',
  VrmSummerMini: '/models/vrm/vrm_summer_mini.vrm',
  VrmSummerShort: '/models/vrm/vrm_summer_short.vrm',
  VrmOdango: '/models/vrm/vrm_odango_girl.vrm',
  VrmFlowerGirl: '/models/vrm/vrm_flower_girl.vrm',
  VrmMidriffShorts: '/models/vrm/vrm_midriff_shorts.vrm',
  VrmBeachBikini: '/models/vrm/vrm_beach_bikini.vrm',
  VrmGothCatMini: '/models/vrm/vrm_goth_cat_mini.vrm',
  VrmPinkStrapless: '/models/vrm/vrm_pink_strapless.vrm',
  VrmVioletFantasy: '/models/vrm/vrm_violet_fantasy.vrm',
  VrmPhoenixGoddess: '/models/vrm/vrm_phoenix_goddess.vrm',
  VrmAbyssEmpress: '/models/vrm/vrm_abyss_empress.vrm',
  VrmElderFemale: '/models/vrm/vrm_elder_female.vrm',
  VrmChina: '/models/vrm/savi_china.vrm',
  VrmXianYi: '/models/vrm/savi_xianyi.vrm',
  VrmBattle: '/models/vrm/savi_battle.vrm',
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
  | 'Mountain02'
  | 'ArtTree01'
  | 'ArtTree02'
  | 'ArtTree03'
  | 'ArtTree04'
  | 'AbmTree01'
  | 'AeroTree01'
  | 'HoloTree01'
  | 'BranchFlowers01'
  | 'ArtBush01'
  | 'ArtBush02'
  | 'ArtFlower01'
  | 'ArtFlower02'
  | 'ArtGrass01'
  | 'ArtMushroom01'
  | 'ArtRock01'
  | 'CrystalCluster';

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
  ArtTree01: '/models/scenery/ArtTree01.glb',
  ArtTree02: '/models/scenery/ArtTree02.glb',
  ArtTree03: '/models/scenery/ArtTree03.glb',
  ArtTree04: '/models/scenery/ArtTree04.glb',
  AbmTree01: '/models/scenery/AbmTree01.glb',
  AeroTree01: '/models/scenery/AeroTree01.glb',
  HoloTree01: '/models/scenery/HoloTree01.glb',
  BranchFlowers01: '/models/scenery/BranchFlowers01.glb',
  ArtBush01: '/models/scenery/ArtBush01.glb',
  ArtBush02: '/models/scenery/ArtBush02.glb',
  ArtFlower01: '/models/scenery/ArtFlower01.glb',
  ArtFlower02: '/models/scenery/ArtFlower02.glb',
  ArtGrass01: '/models/scenery/ArtGrass01.glb',
  ArtMushroom01: '/models/scenery/ArtMushroom01.glb',
  ArtRock01: '/models/scenery/ArtRock01.glb',
  CrystalCluster: '/models/scenery/CrystalCluster.glb',
};

export type TerrainPbrKey =
  | 'aerial_grass_rock'
  | 'forrest_ground_01'
  | 'snow_02'
  | 'rock_wall_02'
  | 'cobblestone_pavement';

export type VfxTextureKey =
  | 'spark_01'
  | 'spark_04'
  | 'spark_05'
  | 'spark_06'
  | 'scorch_01'
  | 'scorch_02'
  | 'scorch_03'
  | 'magic_04'
  | 'magic_05'
  | 'smoke_07'
  | 'flare_01'
  | 'light_02';

const VFX_TEXTURE_KEYS: readonly VfxTextureKey[] = [
  'spark_01',
  'spark_04',
  'spark_05',
  'spark_06',
  'scorch_01',
  'scorch_02',
  'scorch_03',
  'magic_04',
  'magic_05',
  'smoke_07',
  'flare_01',
  'light_02',
] as const;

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
  const shared: SceneryModelKey[] = [
    'Portal',
    'OutterLamp',
    'Lamp01',
    'Shrine',
    'Mountain01',
    'Mountain02',
    'ArtRock01',
  ];
  switch (zoneId) {
    case 'sanctuary':
      return [
        ...shared,
        'ArchBanner',
        'BellStructure',
        'Dragon',
        'Sakura',
        'ArtTree01',
        'ArtTree02',
        'AbmTree01',
        'ArtBush01',
        'ArtFlower01',
        'ArtFlower02',
        'ArtGrass01',
      ];
    case 'bamboo_forest':
      return [
        ...shared,
        'ArchBanner',
        'MainAltar',
        'ArtTree02',
        'ArtTree03',
        'AeroTree01',
        'ArtBush01',
        'ArtBush02',
        'ArtGrass01',
        'ArtMushroom01',
      ];
    case 'peach_valley':
      return [
        ...shared,
        'ArchBanner',
        'MainAltar',
        'Sakura',
        'BranchFlowers01',
        'ArtTree01',
        'ArtTree04',
        'ArtFlower01',
        'ArtFlower02',
        'ArtBush02',
        'ArtGrass01',
      ];
    case 'snow_peaks':
      return [...shared, 'BellStructure', 'MainAltar', 'CrystalCluster', 'ArtTree03'];
    case 'volcanic_basin':
      return [...shared, 'Dragon', 'MainAltar', 'CrystalCluster', 'ArtTree04'];
    case 'thunder_ruins':
      return [...shared, 'BellStructure', 'Dragon', 'MainAltar', 'HoloTree01', 'CrystalCluster', 'ArtMushroom01'];
  }
}

/** Maps VRoid / VRM 0.x J_Bip_* and 3ds Max Bip001_* bone names to canonical Mixamo bone keys */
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

/** Compact (no spaces/underscores) aliases for 3ds Max Biped (Bip001) & standard VRM humanoid names */
const COMPACT_BONE_TO_MIXAMO: Record<string, string> = {
  bip001pelvis: 'hips',
  bip001spine: 'spine',
  bip001spine1: 'spine1',
  bip001spine2: 'spine2',
  bip001neck: 'neck',
  bip001head: 'head',
  bip001lclavicle: 'leftshoulder',
  bip001lupperarm: 'leftarm',
  bip001lforearm: 'leftforearm',
  bip001lhand: 'lefthand',
  bip001rclavicle: 'rightshoulder',
  bip001rupperarm: 'rightarm',
  bip001rforearm: 'rightforearm',
  bip001rhand: 'righthand',
  bip001lthigh: 'leftupleg',
  bip001lcalf: 'leftleg',
  bip001lfoot: 'leftfoot',
  bip001ltoe0: 'lefttoebase',
  bip001rthigh: 'rightupleg',
  bip001rcalf: 'rightleg',
  bip001rfoot: 'rightfoot',
  bip001rtoe0: 'righttoebase',
  bip001lfinger0: 'lefthandthumb1',
  bip001lfinger01: 'lefthandthumb2',
  bip001lfinger02: 'lefthandthumb3',
  bip001lfinger1: 'lefthandindex1',
  bip001lfinger11: 'lefthandindex2',
  bip001lfinger12: 'lefthandindex3',
  bip001rfinger0: 'righthandthumb1',
  bip001rfinger01: 'righthandthumb2',
  bip001rfinger02: 'righthandthumb3',
  bip001rfinger1: 'righthandindex1',
  bip001rfinger11: 'righthandindex2',
  bip001rfinger12: 'righthandindex3',
};

/** Official VRM 0.x & VRM 1.0 humanoid bone names -> canonical Mixamo bone keys */
const VRM_HUMAN_TO_MIXAMO: Record<string, string> = {
  hips: 'hips',
  spine: 'spine',
  chest: 'spine1',
  upperChest: 'spine2',
  neck: 'neck',
  head: 'head',
  leftShoulder: 'leftshoulder',
  leftUpperArm: 'leftarm',
  leftLowerArm: 'leftforearm',
  leftHand: 'lefthand',
  rightShoulder: 'rightshoulder',
  rightUpperArm: 'rightarm',
  rightLowerArm: 'rightforearm',
  rightHand: 'righthand',
  leftUpperLeg: 'leftupleg',
  leftLowerLeg: 'leftleg',
  leftFoot: 'leftfoot',
  leftToes: 'lefttoebase',
  rightUpperLeg: 'rightupleg',
  rightLowerLeg: 'rightleg',
  rightFoot: 'rightfoot',
  rightToes: 'righttoebase',
  leftThumbProximal: 'lefthandthumb1',
  leftThumbIntermediate: 'lefthandthumb2',
  leftThumbDistal: 'lefthandthumb3',
  leftIndexProximal: 'lefthandindex1',
  leftIndexIntermediate: 'lefthandindex2',
  leftIndexDistal: 'lefthandindex3',
  rightThumbProximal: 'righthandthumb1',
  rightThumbIntermediate: 'righthandthumb2',
  rightThumbDistal: 'righthandthumb3',
  rightIndexProximal: 'righthandindex1',
  rightIndexIntermediate: 'righthandindex2',
  rightIndexDistal: 'righthandindex3',
};

export type VrmSpecVersion = 'vrm0' | 'vrm1' | 'none';

export interface ClonedCharacter {
  root: THREE.Group;
  model: THREE.Object3D;
  rightHandBone: THREE.Object3D | null;
  backBone: THREE.Object3D | null;
  isVrm0: boolean;
  vrmSpec: VrmSpecVersion;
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
  if (VROID_TO_MIXAMO[clean]) return VROID_TO_MIXAMO[clean];
  const compact = clean.replace(/[\s_-]+/g, '');
  if (COMPACT_BONE_TO_MIXAMO[compact]) return COMPACT_BONE_TO_MIXAMO[compact];
  return clean;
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
 * Retargets a Mixamo Y-up (+Z forward) FBX animation clip onto Mixamo GLB, VRM 0.x (-Z forward),
 * OR VRM 1.0 (+Z forward with arbitrary bind-pose rest rotations):
 * - VRM 0.x: W_parent * q_anim * inv(W_bone), conjugated by R_y(π) -> (-x, +y, -z, +w)
 * - VRM 1.0: inv(T_parent) * (W_parent * q_anim * inv(W_bone)) * T_bone (exact @pixiv/three-vrm formula!)
 */
export function retargetClipForModel(
  sourceClip: THREE.AnimationClip,
  clipName: string,
  boneMap: Map<string, string>,
  hipsRestOffset: THREE.Quaternion | null,
  vrmMode: boolean | VrmSpecVersion = false,
  mixamoRestPose?: MixamoRestPoseData,
  targetRestPose?: MixamoRestPoseData
): THREE.AnimationClip {
  const spec: VrmSpecVersion = vrmMode === true ? 'vrm0' : vrmMode === false ? 'none' : vrmMode;
  const newTracks: THREE.KeyframeTrack[] = [];
  const tmpQ = new THREE.Quaternion();
  const outQ = new THREE.Quaternion();
  const finalQ = new THREE.Quaternion();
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

    if (spec === 'vrm0' || spec === 'vrm1') {
      const parentW = mixamoRestPose?.parentRestWorld.get(norm) ?? identityQ;
      const boneW = mixamoRestPose?.boneRestWorld.get(norm) ?? identityQ;
      const boneWInv = boneW.clone().invert();
      const targetParentWInv = (targetRestPose?.parentRestWorld.get(norm) ?? identityQ).clone().invert();
      const targetBoneW = targetRestPose?.boneRestWorld.get(norm) ?? identityQ;

      const vals = cloned.values;
      for (let i = 0; i < vals.length; i += 4) {
        tmpQ.set(vals[i], vals[i + 1], vals[i + 2], vals[i + 3]);
        // 1. Strip Mixamo bind orientation into world T-pose delta: W_parent * q_anim * inv(W_bone)
        outQ.copy(parentW).multiply(tmpQ).multiply(boneWInv);
        if (spec === 'vrm0') {
          // 2a. Conjugate R_y(π) * outQ * R_y(-π) = (-x, +y, -z, +w) for VRM 0.x (-Z forward)
          outQ.set(-outQ.x, outQ.y, -outQ.z, outQ.w);
        }
        // 2b. Express in target skeleton's local bind pose frame (preserves VRM 1.0 non-identity rest poses!)
        if (targetRestPose) {
          finalQ.copy(targetParentWInv).multiply(outQ).multiply(targetBoneW);
          vals[i] = finalQ.x;
          vals[i + 1] = finalQ.y;
          vals[i + 2] = finalQ.z;
          vals[i + 3] = finalQ.w;
        } else {
          vals[i] = outQ.x;
          vals[i + 1] = outQ.y;
          vals[i + 2] = outQ.z;
          vals[i + 3] = outQ.w;
        }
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
function fixCharacterMaterials(root: THREE.Object3D, isAnimeHero = false): void {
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
        std.roughness = isAnimeHero ? Math.max(0.55, Math.min(0.88, std.roughness)) : Math.max(0.42, Math.min(0.9, std.roughness));
        std.envMapIntensity = isAnimeHero ? 1.28 : 1.15;
        if (std.map) {
          std.map.colorSpace = THREE.SRGBColorSpace;
          std.map.anisotropy = 16;
          std.map.minFilter = THREE.LinearMipmapLinearFilter;
          std.map.magFilter = THREE.LinearFilter;
        }
        if (isAnimeHero && (std.transparent || std.alphaTest > 0)) {
          const mn = (std.name || '').toLowerCase();
          if (/^(face|skin|mouth|teeth|eyewhite|eyes\d*)$/.test(mn) || /face_00_skin|body_00_skin/.test(mn)) {
            std.transparent = false;
            std.depthWrite = true;
            std.alphaTest = 0;
          } else if (!/fire|flame|glow|aura|effect/.test(mn)) {
            std.transparent = false;
            std.depthWrite = true;
            std.alphaTest = Math.max(std.alphaTest, 0.45);
          }
        }
        applyGenshinCharacterShader(std, isAnimeHero ? 0.58 : 0.34);
        std.needsUpdate = true;
      } else if ((m as THREE.MeshBasicMaterial).isMeshBasicMaterial) {
        const basic = m as THREE.MeshBasicMaterial;
        if (basic.map) {
          basic.map.colorSpace = THREE.SRGBColorSpace;
          basic.map.anisotropy = 16;
          basic.map.minFilter = THREE.LinearMipmapLinearFilter;
        }
        if (isAnimeHero && (basic.transparent || basic.alphaTest > 0)) {
          const mn = (basic.name || '').toLowerCase();
          if (/^(face|skin|mouth|teeth|eyewhite|eyes\d*)$/.test(mn)) {
            basic.transparent = false;
            basic.depthWrite = true;
            basic.alphaTest = 0;
          } else if (!/fire|flame|glow|aura|effect/.test(mn)) {
            basic.transparent = false;
            basic.depthWrite = true;
            basic.alphaTest = Math.max(basic.alphaTest, 0.45);
          }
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
  private readonly charSpecMap = new Map<CharacterModelKey, VrmSpecVersion>();
  private readonly customCharBackup = new Map<CharacterModelKey, { gltf: GLTF; spec: VrmSpecVersion }>();
  private readonly charInflight = new Map<CharacterModelKey, Promise<void>>();
  private readonly dungeonCache = new Map<DungeonModelKey, GLTF>();
  private readonly natureCache = new Map<NatureModelKey, GLTF>();
  private readonly sceneryCache = new Map<SceneryModelKey, GLTF>();
  private readonly sceneryInflight = new Map<SceneryModelKey, Promise<void>>();
  private readonly terrainPbrCache = new Map<TerrainPbrKey, TerrainPbrSet>();
  private readonly vfxTexCache = new Map<VfxTextureKey, THREE.Texture>();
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
      'VrmElderFemale',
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
          const isFoliage =
            key.startsWith('Bamboo') ||
            key.startsWith('PineTree') ||
            key.startsWith('Willow') ||
            key.startsWith('CommonTree') ||
            key === 'Bush_1' ||
            key === 'Flowers' ||
            key === 'Grass';
          this.preparePropScene(gltf.scene, isFoliage);
          this.natureCache.set(key, gltf);
        } catch (err) {
          console.warn(`[AssetLibrary] Failed nature prop "${key}":`, err);
        } finally {
          bump(key);
        }
      })
    );

    const loadVfxTextures = Promise.all(
      VFX_TEXTURE_KEYS.map(async (key) => {
        try {
          const tex = await this.texLoader.loadAsync(`/textures/vfx/${key}.png`);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.wrapS = THREE.ClampToEdgeWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.needsUpdate = true;
          this.vfxTexCache.set(key, tex);
        } catch (err) {
          console.warn(`[AssetLibrary] Failed VFX texture "${key}":`, err);
        }
      })
    );

    await Promise.all([loadCoreChars, loadAnims, loadDungeon, loadNature, loadVfxTextures]);
  }

  getVfxTexture(key: VfxTextureKey): THREE.Texture | null {
    return this.vfxTexCache.get(key) ?? null;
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
            const isFoliageScenery =
              k === 'Sakura' ||
              k === 'BranchFlowers01' ||
              k.startsWith('ArtTree') ||
              k === 'AbmTree01' ||
              k === 'AeroTree01' ||
              k === 'HoloTree01' ||
              k.startsWith('ArtBush') ||
              k.startsWith('ArtFlower') ||
              k === 'ArtGrass01';
            this.preparePropScene(gltf.scene, isFoliageScenery);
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
        tex.anisotropy = 16;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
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

  /** Gently prefetches secondary VRM heroes in the background after Title Screen shows */
  prefetchSecondaryHeroes(): void {
    void this.ensureCharactersLoaded(['VrmFlameGirl', 'VrmHanfuRed', 'VrmThunderGirl', 'VrmXianYi']);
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

  private detectVrmSpec(gltf: GLTF): VrmSpecVersion {
    const ext = (gltf.parser as unknown as { json?: { extensions?: Record<string, unknown> } })?.json?.extensions;
    if (ext && 'VRMC_vrm' in ext) return 'vrm1';
    if (ext && 'VRM' in ext) return 'vrm0';
    let hasJBip = false;
    gltf.scene.traverse((o) => {
      if (o.name && o.name.toLowerCase().startsWith('j_bip_')) hasJBip = true;
    });
    return hasJBip ? 'vrm0' : 'none';
  }

  /** Allows players to load ANY custom .vrm (VRM 0.x or VRM 1.0, e.g. VRoid Hub summer/bikini/cosplay) into any hero slot! */
  async loadCustomVrmFromBuffer(key: CharacterModelKey, buffer: ArrayBuffer): Promise<VrmSpecVersion> {
    await MeshoptDecoder.ready;
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);
    const existing = this.charCache.get(key);
    if (existing && !this.customCharBackup.has(key)) {
      this.customCharBackup.set(key, { gltf: existing, spec: this.charSpecMap.get(key) ?? 'vrm0' });
    }
    const gltf = await new Promise<GLTF>((resolve, reject) => {
      this.gltfLoader.parse(buffer, '', resolve, reject);
    });
    const spec = this.detectVrmSpec(gltf);
    fixCharacterMaterials(gltf.scene, true);
    this.charCache.set(key, gltf);
    this.charSpecMap.set(key, spec);
    return spec;
  }

  restoreDefaultVrm(key: CharacterModelKey): boolean {
    const backup = this.customCharBackup.get(key);
    if (!backup) return false;
    this.charCache.set(key, backup.gltf);
    this.charSpecMap.set(key, backup.spec);
    this.customCharBackup.delete(key);
    return true;
  }

  private loadCharacterAsset(key: CharacterModelKey): Promise<void> {
    if (this.charCache.has(key)) return Promise.resolve();
    const existing = this.charInflight.get(key);
    if (existing) return existing;

    const promise = (async () => {
      try {
        const gltf = await this.gltfLoader.loadAsync(CHARACTER_PATHS[key]);
        fixCharacterMaterials(gltf.scene, key.startsWith('Vrm') || key === 'VRoid');
        this.charCache.set(key, gltf);
        this.charSpecMap.set(key, this.detectVrmSpec(gltf));
      } catch (err) {
        console.warn(`[AssetLibrary] Failed character "${key}":`, err);
      } finally {
        this.charInflight.delete(key);
      }
    })();

    this.charInflight.set(key, promise);
    return promise;
  }

  private preparePropScene(scene: THREE.Object3D, enableWindFoliage = false): void {
    scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
            const std = m as THREE.MeshStandardMaterial;
            if (std.map) {
              std.map.anisotropy = 16;
              std.map.minFilter = THREE.LinearMipmapLinearFilter;
            }
            if (enableWindFoliage) {
              std.roughness = Math.max(0.55, Math.min(0.92, std.roughness));
              applyFoliageWindShader(std, 0.13);
            }
          }
        }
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
      return { root: wrapper, model: fb, rightHandBone: null, backBone: null, isVrm0: false, vrmSpec: 'none', animations: [] };
    }

    const cloned = SkeletonUtils.clone(gltf.scene);
    fixCharacterMaterials(cloned, key.startsWith('Vrm') || key === 'VRoid');

    const vrmSpec: VrmSpecVersion = this.charSpecMap.get(key) ?? this.detectVrmSpec(gltf);
    const isVrm0 = vrmSpec === 'vrm0';

    // Capture exact target rest pose BEFORE applying the root 180° Y turn (so VRM 1.0 non-identity rest poses retarget cleanly!)
    const targetRestPose = vrmSpec === 'vrm1' ? extractMixamoRestPose(cloned) : undefined;

    // VRM 0.x faces -Z -> rotate 180° around Y to face +Z; VRM 1.0 ALREADY faces +Z!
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
    const nodeByExactName = new Map<string, THREE.Object3D>();
    const nodeBySanitized = new Map<string, THREE.Object3D>();
    let rightHandBone: THREE.Object3D | null = null;
    let spine2Bone: THREE.Object3D | null = null;
    let spine1Bone: THREE.Object3D | null = null;
    let spineBone: THREE.Object3D | null = null;
    let hipsRestOffset: THREE.Quaternion | null = null;

    cloned.traverse((obj) => {
      if (!obj.name) return;
      if (!nodeByExactName.has(obj.name)) nodeByExactName.set(obj.name, obj);
      const san = THREE.PropertyBinding.sanitizeNodeName(obj.name);
      if (!nodeBySanitized.has(san)) nodeBySanitized.set(san, obj);
    });

    // 1. Read official VRM 0.x / VRM 1.0 humanoid.humanBones table first (handles Bip001, MMD, Blender, custom rigs!)
    const parserJson = (gltf.parser as unknown as {
      json?: {
        nodes?: Array<{ name?: string }>;
        extensions?: {
          VRM?: { humanoid?: { humanBones?: Array<{ bone: string; node: number }> } };
          VRMC_vrm?: { humanoid?: { humanBones?: Record<string, { node: number }> } };
        };
      };
    })?.json;
    const rawNodes = parserJson?.nodes;
    const registerHumanBone = (vrmBoneKey: string, nodeIdx: number) => {
      const mixKey = VRM_HUMAN_TO_MIXAMO[vrmBoneKey];
      const rawName = rawNodes?.[nodeIdx]?.name;
      if (!mixKey || !rawName) return;
      const obj = nodeByExactName.get(rawName) ?? nodeBySanitized.get(THREE.PropertyBinding.sanitizeNodeName(rawName));
      if (!obj) return;
      boneMap.set(mixKey, obj.name);
      if (mixKey === 'righthand') rightHandBone = obj;
      else if (mixKey === 'spine2') spine2Bone = obj;
      else if (mixKey === 'spine1') spine1Bone = obj;
      else if (mixKey === 'spine') spineBone = obj;
    };
    const vrm0Bones = parserJson?.extensions?.VRM?.humanoid?.humanBones;
    if (Array.isArray(vrm0Bones)) {
      for (const hb of vrm0Bones) registerHumanBone(hb.bone, hb.node);
    }
    const vrm1Bones = parserJson?.extensions?.VRMC_vrm?.humanoid?.humanBones;
    if (vrm1Bones && typeof vrm1Bones === 'object') {
      for (const [k, v] of Object.entries(vrm1Bones)) {
        if (v && typeof v.node === 'number') registerHumanBone(k, v.node);
      }
    }

    // 2. Fallback traversal by normalized bone name for Mixamo GLBs & unmapped bones
    cloned.traverse((obj) => {
      if (!obj.name) return;
      const norm = normalizeBoneName(obj.name);
      if (!boneMap.has(norm)) {
        boneMap.set(norm, obj.name);
      }
      if (!rightHandBone && norm === 'righthand') {
        rightHandBone = obj;
      } else if (!spine2Bone && norm === 'spine2') {
        spine2Bone = obj;
      } else if (!spine1Bone && norm === 'spine1') {
        spine1Bone = obj;
      } else if (!spineBone && norm === 'spine') {
        spineBone = obj;
      }
      if (vrmSpec === 'none' && norm === 'hips' && Math.abs(obj.quaternion.x) > 0.5) {
        hipsRestOffset = obj.quaternion.clone().normalize();
      }
    });

    const backBone = spine2Bone ?? spine1Bone ?? spineBone;

    const animations: THREE.AnimationClip[] = [];
    for (const [animName, animData] of this.sharedAnims.entries()) {
      animations.push(
        retargetClipForModel(animData.clip, animName, boneMap, hipsRestOffset, vrmSpec, animData.restPose, targetRestPose)
      );
    }

    return { root: wrapper, model: cloned, rightHandBone, backBone, isVrm0, vrmSpec, animations };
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
