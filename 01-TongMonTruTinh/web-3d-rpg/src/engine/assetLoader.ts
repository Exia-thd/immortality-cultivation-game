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
  | 'VrmReviewAnhDao'
  | 'VrmReviewHaVu'
  | 'VrmReviewTuyetMai'
  | 'SfJett'
  | 'SfSchoolFighter'
  | 'SfPunkGirl'
  | 'SfSexyGirl'
  | 'SfLeggingsGirl'
  | 'SfJustAGirl'
  | 'SfMielsie'
  | 'SfVampireGirl'
  | 'SfAsianHoodie'
  | 'SfLingXiaoyu'
  | 'SfAncientChina'
  | 'SfMaiQipao'
  | 'SfWoman01'
  | 'SfMitsuriBikini'
  | 'SfCammyBikini'
  | 'SfBikiniSummer2'
  | 'SfBlondeBikini'
  | 'SfBlackBikini'
  | 'SfRosalynxPink'
  | 'SfRuffleDress'
  | 'SfSexyDressWoman'
  | 'SfAerithDress'
  | 'SfCyberpunkWomen'
  | 'SfHinataBikini'
  | 'SfStylizedTpose'
  | 'SfEleganceSimplicity'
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
  VrmReviewAnhDao: '/models/vrm/vrm_review_anhdao.vrm',
  VrmReviewHaVu: '/models/vrm/vrm_review_havu.vrm',
  VrmReviewTuyetMai: '/models/vrm/vrm_review_tuyetmai.vrm',
  SfJett: '/models/sketchfab/sf_jett_valorant.glb',
  SfSchoolFighter: '/models/sketchfab/sf_school_fighter.glb',
  SfPunkGirl: '/models/sketchfab/sf_punk_girl.glb',
  SfSexyGirl: '/models/sketchfab/sf_sexy_girl.glb',
  SfLeggingsGirl: '/models/sketchfab/sf_leggings_girl.glb',
  SfJustAGirl: '/models/sketchfab/sf_just_a_girl.glb',
  SfMielsie: '/models/sketchfab/sf_mielsie_snowberry.glb',
  SfVampireGirl: '/models/sketchfab/sf_vampire_girl.glb',
  SfAsianHoodie: '/models/sketchfab/sf_asian_hoodie.glb',
  SfLingXiaoyu: '/models/sketchfab/sf_ling_xiaoyu.glb',
  SfAncientChina: '/models/sketchfab/sf_ancient_china.glb',
  SfMaiQipao: '/models/sketchfab/sf_mai_qipao.glb',
  SfWoman01: '/models/sketchfab/sf_woman_01.glb',
  SfMitsuriBikini: '/models/sketchfab/sf_mitsuri_bikini.glb',
  SfCammyBikini: '/models/sketchfab/sf_cammy_bikini.glb',
  SfBikiniSummer2: '/models/sketchfab/sf_bikini_summer2.glb',
  SfBlondeBikini: '/models/sketchfab/sf_blonde_bikini.glb',
  SfBlackBikini: '/models/sketchfab/sf_black_bikini.glb',
  SfRosalynxPink: '/models/sketchfab/sf_rosalynx_pink.glb',
  SfRuffleDress: '/models/sketchfab/sf_ruffle_dress.glb',
  SfSexyDressWoman: '/models/sketchfab/sf_sexy_dress_woman.glb',
  SfAerithDress: '/models/sketchfab/sf_aerith_dress.glb',
  SfCyberpunkWomen: '/models/sketchfab/sf_cyberpunk_women.glb',
  SfHinataBikini: '/models/sketchfab/sf_hinata_bikini.glb',
  SfStylizedTpose: '/models/sketchfab/sf_stylized_tpose.glb',
  SfEleganceSimplicity: '/models/sketchfab/sf_elegance_simplicity.glb',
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
  | 'CrystalCluster'
  // Poly Haven CC0 Photogrammetry Nature Pack (True 3D Scans!)
  | 'PhRockMoss01'
  | 'PhRockMoss02'
  | 'PhBoulder01'
  | 'PhRock07'
  | 'PhRock09'
  | 'PhRockFace01'
  | 'PhRockFace02'
  | 'PhCliff01'
  | 'PhMountainside'
  | 'PhFirTree'
  | 'PhForestTree'
  | 'PhQuiverTree'
  | 'PhDeadTrunk'
  | 'PhStump'
  | 'PhFern'
  | 'PhShrub02'
  | 'PhShrub03'
  | 'PhShrub04'
  | 'PhShrubSorrel'
  | 'PhMoss'
  | 'PhFirePit';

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
  PhRockMoss01: '/models/realistic_nature/ph_rock_moss_01.glb',
  PhRockMoss02: '/models/realistic_nature/ph_rock_moss_02.glb',
  PhBoulder01: '/models/realistic_nature/ph_boulder_01.glb',
  PhRock07: '/models/realistic_nature/ph_rock_07.glb',
  PhRock09: '/models/realistic_nature/ph_rock_09.glb',
  PhRockFace01: '/models/realistic_nature/ph_rock_face_01.glb',
  PhRockFace02: '/models/realistic_nature/ph_rock_face_02.glb',
  PhCliff01: '/models/realistic_nature/ph_cliff_01.glb',
  PhMountainside: '/models/realistic_nature/ph_mountainside.glb',
  PhFirTree: '/models/realistic_nature/ph_fir_tree.glb',
  PhForestTree: '/models/realistic_nature/ph_forest_tree.glb',
  PhQuiverTree: '/models/realistic_nature/ph_quiver_tree.glb',
  PhDeadTrunk: '/models/realistic_nature/ph_dead_trunk.glb',
  PhStump: '/models/realistic_nature/ph_stump.glb',
  PhFern: '/models/realistic_nature/ph_fern.glb',
  PhShrub02: '/models/realistic_nature/ph_shrub_02.glb',
  PhShrub03: '/models/realistic_nature/ph_shrub_03.glb',
  PhShrub04: '/models/realistic_nature/ph_shrub_04.glb',
  PhShrubSorrel: '/models/realistic_nature/ph_shrub_sorrel.glb',
  PhMoss: '/models/realistic_nature/ph_moss.glb',
  PhFirePit: '/models/realistic_nature/ph_fire_pit.glb',
};

export type TerrainPbrKey =
  | 'aerial_grass_rock'
  | 'forrest_ground_01'
  | 'snow_02'
  | 'rock_wall_02'
  | 'cobblestone_pavement'
  | 'forest_ground_04'
  | 'brown_mud_leaves_01'
  | 'rock_face_03'
  | 'mossy_rock'
  | 'stone_tiles_02'
  | 'ganges_river_pebbles';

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
      return 'forest_ground_04';
    case 'bamboo_forest':
      return 'forest_ground_04';
    case 'peach_valley':
      return 'brown_mud_leaves_01';
    case 'snow_peaks':
      return 'snow_02';
    case 'volcanic_basin':
      return 'rock_face_03';
    case 'thunder_ruins':
      return 'mossy_rock';
  }
}

export function getZoneSceneryKeys(zoneId: OpenWorldRegionId): SceneryModelKey[] {
  const shared: SceneryModelKey[] = [
    'Portal',
    'OutterLamp',
    'Lamp01',
    'Shrine',
    'PhMountainside',
    'PhBoulder01',
    'PhRockMoss01',
    'PhRockMoss02',
    'ArtRock01',
    'PhFirePit',
  ];
  switch (zoneId) {
    case 'sanctuary':
      return [
        ...shared,
        'ArchBanner',
        'BellStructure',
        'Dragon',
        'Sakura',
        'PhFirTree',
        'PhForestTree',
        'PhFern',
        'PhShrub02',
        'PhShrub03',
        'PhMoss',
        'PhStump',
      ];
    case 'bamboo_forest':
      return [
        ...shared,
        'ArchBanner',
        'MainAltar',
        'PhFirTree',
        'PhForestTree',
        'PhFern',
        'PhShrub02',
        'PhShrub04',
        'PhMoss',
        'PhDeadTrunk',
        'PhStump',
      ];
    case 'peach_valley':
      return [
        ...shared,
        'ArchBanner',
        'MainAltar',
        'Sakura',
        'PhForestTree',
        'PhFirTree',
        'PhFern',
        'PhShrub02',
        'PhShrub03',
        'PhShrubSorrel',
        'PhMoss',
      ];
    case 'snow_peaks':
      return [
        ...shared,
        'BellStructure',
        'MainAltar',
        'CrystalCluster',
        'PhFirTree',
        'PhRock07',
        'PhRock09',
      ];
    case 'volcanic_basin':
      return [
        ...shared,
        'Dragon',
        'MainAltar',
        'CrystalCluster',
        'PhQuiverTree',
        'PhDeadTrunk',
        'PhRock07',
        'PhRock09',
      ];
    case 'thunder_ruins':
      return [
        ...shared,
        'BellStructure',
        'Dragon',
        'MainAltar',
        'CrystalCluster',
        'PhFirTree',
        'PhQuiverTree',
        'PhDeadTrunk',
        'PhStump',
        'PhRock07',
        'PhFern',
      ];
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

export interface RetargetOptions {
  /** World-space bind-pose deviation A_bone from canonical T-pose (+X L-arm, -X R-arm, -Y legs). */
  bindPoseOffsets?: Map<string, THREE.Quaternion>;
  /** 0..1 animation delta blend for arm bones (fallback when leftArmDeltaBlend / rightArmDeltaBlend are omitted). */
  armDeltaBlend?: number;
  /** Optional independent 0..1 animation delta blend for LEFT arm chain (e.g. free left arm on SfMielsie). */
  leftArmDeltaBlend?: number;
  /** Optional independent 0..1 animation delta blend for RIGHT arm chain (e.g. hat-holding right arm on SfMielsie). */
  rightArmDeltaBlend?: number;
  /** Optional 0..1 animation delta blend for head/neck bones (keeps beret-touching hands synchronized). */
  headDeltaBlend?: number;
  /** 0..1 animation delta blend for leg & hip bones (1.0 = full Mixamo, 0.22 = prowling crouch). */
  legDeltaBlend?: number;
}

const CANONICAL_LIMB_CHILD: Record<string, { child: string; dir: [number, number, number] }> = {
  leftarm: { child: 'leftforearm', dir: [1, 0, 0] },
  leftforearm: { child: 'lefthand', dir: [1, 0, 0] },
  rightarm: { child: 'rightforearm', dir: [-1, 0, 0] },
  rightforearm: { child: 'righthand', dir: [-1, 0, 0] },
  leftupleg: { child: 'leftleg', dir: [0, -1, 0] },
  leftleg: { child: 'leftfoot', dir: [0, -1, 0] },
  rightupleg: { child: 'rightleg', dir: [0, -1, 0] },
  rightleg: { child: 'rightfoot', dir: [0, -1, 0] },
};

const LIMB_OFFSET_PARENT: Record<string, string> = {
  leftforearm: 'leftarm',
  lefthand: 'leftforearm',
  rightforearm: 'rightarm',
  righthand: 'rightforearm',
  leftleg: 'leftupleg',
  leftfoot: 'leftleg',
  lefttoebase: 'leftfoot',
  rightleg: 'rightupleg',
  rightfoot: 'rightleg',
  righttoebase: 'rightfoot',
};

/**
 * Computes per-limb world bind-pose deviation quaternions A_bone from canonical Y-up (+Z forward) T-pose
 * so A-pose skeletons (arms hanging -45°..-80° down) retarget to T-pose Mixamo animations with ZERO
 * arm-through-ribs folding or T-Rex elbow distortion!
 */
export function extractBindPoseOffsets(
  modelRoot: THREE.Object3D,
  includeArms: boolean | 'leftOnly' | 'rightOnly' = true,
  includeLegs = true
): Map<string, THREE.Quaternion> {
  modelRoot.updateMatrixWorld(true);
  const byNorm = new Map<string, THREE.Object3D>();
  modelRoot.traverse((obj) => {
    if (!obj.name) return;
    const norm = normalizeBoneName(obj.name);
    if (!byNorm.has(norm)) byNorm.set(norm, obj);
  });

  const offsets = new Map<string, THREE.Quaternion>();
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const actualDir = new THREE.Vector3();
  const canonDir = new THREE.Vector3();

  for (const [boneKey, spec] of Object.entries(CANONICAL_LIMB_CHILD)) {
    const isArm = boneKey.includes('arm');
    if (isArm) {
      if (includeArms === false) continue;
      if (includeArms === 'leftOnly' && !boneKey.startsWith('left')) continue;
      if (includeArms === 'rightOnly' && !boneKey.startsWith('right')) continue;
    } else if (!includeLegs) {
      continue;
    }
    const boneObj = byNorm.get(boneKey);
    const childObj = byNorm.get(spec.child);
    if (!boneObj || !childObj) continue;
    boneObj.getWorldPosition(pA);
    childObj.getWorldPosition(pB);
    actualDir.subVectors(pB, pA);
    if (actualDir.lengthSq() < 1e-6) continue;
    actualDir.normalize();
    canonDir.set(spec.dir[0], spec.dir[1], spec.dir[2]);
    // Shortest world rotation taking canonical T-pose direction -> actual bind-pose direction
    const aQ = new THREE.Quaternion().setFromUnitVectors(canonDir, actualDir);
    offsets.set(boneKey, aQ);
  }
  return offsets;
}

/**
 * Retargets a Mixamo Y-up (+Z forward) FBX animation clip onto Mixamo GLB, VRM 0.x (-Z forward),
 * OR VRM 1.0 / Blender A-pose (+Z forward with arbitrary bind-pose rest rotations):
 * - VRM 0.x: W_parent * q_anim * inv(W_bone), conjugated by R_y(π) -> (-x, +y, -z, +w)
 * - VRM 1.0 + A-pose telescoping: inv(T_parent) * (A_parent * D_mix * inv(A_bone)) * T_bone
 */
export function retargetClipForModel(
  sourceClip: THREE.AnimationClip,
  clipName: string,
  boneMap: Map<string, string>,
  hipsRestOffset: THREE.Quaternion | null,
  vrmMode: boolean | VrmSpecVersion = false,
  mixamoRestPose?: MixamoRestPoseData,
  targetRestPose?: MixamoRestPoseData,
  options?: RetargetOptions
): THREE.AnimationClip {
  const spec: VrmSpecVersion = vrmMode === true ? 'vrm0' : vrmMode === false ? 'none' : vrmMode;
  const newTracks: THREE.KeyframeTrack[] = [];
  const tmpQ = new THREE.Quaternion();
  const outQ = new THREE.Quaternion();
  const finalQ = new THREE.Quaternion();
  const identityQ = new THREE.Quaternion();
  const bindOffsets = options?.bindPoseOffsets;
  const armDeltaBlend = options?.armDeltaBlend ?? 1.0;
  const leftArmDeltaBlend = options?.leftArmDeltaBlend ?? armDeltaBlend;
  const rightArmDeltaBlend = options?.rightArmDeltaBlend ?? armDeltaBlend;
  const headDeltaBlend = options?.headDeltaBlend;
  const legDeltaBlend = options?.legDeltaBlend ?? 1.0;

  const getEffectiveBindOffset = (boneKey: string): THREE.Quaternion | null => {
    if (!bindOffsets) return null;
    let cur: string | undefined = boneKey;
    while (cur) {
      const hit = bindOffsets.get(cur);
      if (hit) return hit;
      cur = LIMB_OFFSET_PARENT[cur];
    }
    return null;
  };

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

      const parentOffsetKey = LIMB_OFFSET_PARENT[norm];
      const aParent = parentOffsetKey ? getEffectiveBindOffset(parentOffsetKey) : null;
      // Terminal bones (hands, feet, toes) inherit their parent limb's bind offset so conjugation
      // A_parent * D_mix * inv(A_parent) preserves neutral wrist/ankle alignment instead of snapping by -70°!
      const aBone = getEffectiveBindOffset(norm);
      const aBoneInv = aBone ? aBone.clone().invert() : null;

      const isArmOrHand =
        norm.includes('shoulder') || norm.includes('arm') || norm.includes('hand');
      const isLeftArmBone = isArmOrHand && norm.startsWith('left');
      const isRightArmBone = isArmOrHand && norm.startsWith('right');
      const isHeadBone = norm === 'head' || norm === 'neck';
      const isLegBone =
        norm.includes('leg') || norm.includes('foot') || norm.includes('toe') || norm === 'hips';
      const deltaBlend = isLeftArmBone
        ? leftArmDeltaBlend
        : isRightArmBone
          ? rightArmDeltaBlend
          : isArmOrHand
            ? armDeltaBlend
            : isHeadBone && headDeltaBlend !== undefined
              ? headDeltaBlend
              : isLegBone
                ? legDeltaBlend
                : Math.min(1.0, Math.max(leftArmDeltaBlend, rightArmDeltaBlend, legDeltaBlend) + 0.35);

      const vals = cloned.values;
      for (let i = 0; i < vals.length; i += 4) {
        tmpQ.set(vals[i], vals[i + 1], vals[i + 2], vals[i + 3]);
        // 1. Strip Mixamo bind orientation into world T-pose delta: W_parent * q_anim * inv(W_bone)
        outQ.copy(parentW).multiply(tmpQ).multiply(boneWInv);
        if (deltaBlend < 0.999) {
          // Soften extreme T-pose deltas for crouched/hands-on-prop sculpts
          outQ.slerp(identityQ, 1.0 - deltaBlend);
        }
        // 1b. Telescoping A-pose bind correction: A_parent * D_mix * inv(A_bone)
        if (aParent) {
          outQ.premultiply(aParent);
        }
        if (aBoneInv) {
          outQ.multiply(aBoneInv);
        }
        if (spec === 'vrm0') {
          // 2a. Conjugate R_y(π) * outQ * R_y(-π) = (-x, +y, -z, +w) for VRM 0.x (-Z forward)
          outQ.set(-outQ.x, outQ.y, -outQ.z, outQ.w);
        }
        // 2b. Express in target skeleton's local bind pose frame (preserves VRM 1.0 / Blender bone rolls!)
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

function downscaleTextureIfOversized(tex: THREE.Texture | null | undefined, maxSize: number): void {
  if (!tex) return;
  tex.anisotropy = Math.min(tex.anisotropy || 4, 4);
  if (typeof document === 'undefined') return;
  if ((tex.userData?._downscaledMax ?? Infinity) <= maxSize) return;
  const img = tex.image as (HTMLImageElement | ImageBitmap | HTMLCanvasElement | { width?: number; height?: number; naturalWidth?: number; naturalHeight?: number }) | null | undefined;
  if (!img) return;
  const w = ('naturalWidth' in img && img.naturalWidth) ? img.naturalWidth : (img.width ?? 0);
  const h = ('naturalHeight' in img && img.naturalHeight) ? img.naturalHeight : (img.height ?? 0);
  const maxDim = Math.max(w, h);
  if (maxDim <= maxSize || maxDim <= 0) {
    tex.userData = { ...tex.userData, _downscaledMax: maxSize };
    return;
  }
  try {
    const scale = maxSize / maxDim;
    const nw = Math.max(1, Math.round(w * scale));
    const nh = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = nw;
    canvas.height = nh;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img as CanvasImageSource, 0, 0, nw, nh);
    if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) {
      img.close();
    }
    tex.image = canvas;
    tex.userData = { ...tex.userData, _downscaledMax: maxSize };
    tex.needsUpdate = true;
  } catch {
    // Keep original image if canvas draw fails
  }
}

/**
 * Strips unused glTF/VRM morph targets (`primitive.targets` & `mesh.weights`) directly from the GLB
 * JSON chunk BEFORE `GLTFLoader.parse()` sees it (<1ms!). Prevents Three.js from allocating & parsing
 * 400-560 facial blendshape BufferAttributes (up to 8.5M vertices on heavy VRMs!) on the main thread!
 */
function stripGlbMorphTargets(buffer: ArrayBuffer): ArrayBuffer {
  if (buffer.byteLength < 28) return buffer;
  const view = new DataView(buffer);
  // Check 'glTF' magic (0x46546C67) and version 2
  if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2) return buffer;
  const jsonLen = view.getUint32(12, true);
  const jsonType = view.getUint32(16, true);
  if (jsonType !== 0x4e4f534a || 20 + jsonLen > buffer.byteLength) return buffer;

  try {
    const jsonBytes = new Uint8Array(buffer, 20, jsonLen);
    const jsonText = new TextDecoder('utf-8').decode(jsonBytes);
    if (!jsonText.includes('"targets"')) return buffer;
    const gltfJson = JSON.parse(jsonText) as {
      meshes?: Array<{ weights?: unknown; primitives?: Array<{ targets?: unknown }> }>;
    };
    let modified = false;
    if (Array.isArray(gltfJson.meshes)) {
      for (const m of gltfJson.meshes) {
        if (m.weights !== undefined) {
          delete m.weights;
          modified = true;
        }
        if (Array.isArray(m.primitives)) {
          for (const p of m.primitives) {
            if (p.targets !== undefined) {
              delete p.targets;
              modified = true;
            }
          }
        }
      }
    }
    if (!modified) return buffer;

    const encoded = new TextEncoder().encode(JSON.stringify(gltfJson));
    const paddedJsonLen = (encoded.byteLength + 3) & ~3;
    const restOffset = 20 + jsonLen;
    const restLen = buffer.byteLength - restOffset;
    const out = new Uint8Array(20 + paddedJsonLen + restLen);
    const outView = new DataView(out.buffer);

    outView.setUint32(0, 0x46546c67, true);
    outView.setUint32(4, 2, true);
    outView.setUint32(8, out.byteLength, true);
    outView.setUint32(12, paddedJsonLen, true);
    outView.setUint32(16, 0x4e4f534a, true);
    out.set(encoded, 20);
    for (let i = encoded.byteLength; i < paddedJsonLen; i++) {
      out[20 + i] = 0x20; // glTF spec: pad JSON chunk with ASCII spaces
    }
    if (restLen > 0) {
      out.set(new Uint8Array(buffer, restOffset, restLen), 20 + paddedJsonLen);
    }
    return out.buffer;
  } catch {
    return buffer;
  }
}

/**
 * O(1)-per-mesh character height measurement using precomputed glTF geometry.boundingBox
 * cross-checked against SkinnedMesh skeleton bone world-space bounds (also O(bones), <0.05ms!).
 *
 * Why the skeleton cross-check is essential:
 * - Mixamo FBX->GLB models (Brute.glb, Warrok_W_Kurniawan.glb, Dreyar_By_M.Aure.glb, etc.) store
 *   their Armature parent at scale=0.01 + 90° X-rot while GPU skinning evaluates skeleton.bones
 *   at full meter scale (~2.1m). Unskinned `geo.boundingBox * mesh.matrixWorld` yields 0.010..0.040m,
 *   which previously blew up Brute/Warrok/Dreyar by 65x..260x (400m giant boots filling the sky!).
 * - Quantized uint16 GLBs (vroid.glb) have raw boundingBox height=65534 while skeleton boneH=1.67m.
 * - Normal VRM & Sketchfab models have fastH/boneH in [1.0, 1.3], so they keep exact mesh bounds!
 */
export function computeFastCharacterBounds(root: THREE.Object3D): { rawHeight: number; minY: number } {
  root.updateMatrixWorld(true);
  const totalBox = new THREE.Box3();
  const meshBox = new THREE.Box3();
  const bonePos = new THREE.Vector3();
  let boneMinY = Infinity;
  let boneMaxY = -Infinity;
  const visitedBones = new Set<THREE.Object3D>();

  root.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      const sk = (obj as THREE.SkinnedMesh).skeleton;
      if (sk?.bones) {
        for (const b of sk.bones) {
          if (visitedBones.has(b)) continue;
          visitedBones.add(b);
          b.getWorldPosition(bonePos);
          if (Number.isFinite(bonePos.y)) {
            if (bonePos.y < boneMinY) boneMinY = bonePos.y;
            if (bonePos.y > boneMaxY) boneMaxY = bonePos.y;
          }
        }
      }
    }
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    const geo = mesh.geometry;
    if (!geo) return;
    if (!geo.boundingBox) geo.computeBoundingBox();
    if (!geo.boundingBox || geo.boundingBox.isEmpty()) return;
    meshBox.copy(geo.boundingBox).applyMatrix4(mesh.matrixWorld);
    totalBox.union(meshBox);
  });

  const hasMesh = !totalBox.isEmpty();
  const fastH = hasMesh ? totalBox.max.y - totalBox.min.y : 0;
  const fastMinY = hasMesh ? totalBox.min.y : 0;
  const hasBones = Number.isFinite(boneMinY) && Number.isFinite(boneMaxY) && boneMaxY > boneMinY;
  const boneH = hasBones ? boneMaxY - boneMinY : 0;

  // When skeleton bounds exist and unskinned mesh bounds are clearly out-of-scale (0.01x Mixamo
  // Armature scale, quantized uint16 65534, or >2.2x mismatch), trust world-space skeleton height!
  if (boneH > 0.2) {
    const meshOutOfScale =
      !hasMesh ||
      !Number.isFinite(fastH) ||
      fastH < 0.35 ||
      fastH > 20 ||
      Math.max(fastH / boneH, boneH / Math.max(fastH, 1e-6)) > 2.2;
    if (meshOutOfScale) {
      return { rawHeight: boneH * 1.05, minY: boneMinY };
    }
  }

  if (!hasMesh || !Number.isFinite(fastH) || fastH <= 0.05) {
    return { rawHeight: 1.74, minY: 0 };
  }
  return { rawHeight: fastH, minY: fastMinY };
}

interface CachedCharacterAsset {
  scene: THREE.Group;
  vrmSpec: VrmSpecVersion;
  humanBones: Array<{ mixKey: string; rawName: string }>;
}

function extractVrmHumanBones(gltf: GLTF): Array<{ mixKey: string; rawName: string }> {
  const result: Array<{ mixKey: string; rawName: string }> = [];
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
  const pushBone = (vrmBoneKey: string, nodeIdx: number) => {
    const mixKey = VRM_HUMAN_TO_MIXAMO[vrmBoneKey];
    const rawName = rawNodes?.[nodeIdx]?.name;
    if (mixKey && rawName) result.push({ mixKey, rawName });
  };
  const vrm0Bones = parserJson?.extensions?.VRM?.humanoid?.humanBones;
  if (Array.isArray(vrm0Bones)) {
    for (const hb of vrm0Bones) pushBone(hb.bone, hb.node);
  }
  const vrm1Bones = parserJson?.extensions?.VRMC_vrm?.humanoid?.humanBones;
  if (vrm1Bones && typeof vrm1Bones === 'object') {
    for (const [k, v] of Object.entries(vrm1Bones)) {
      if (v && typeof v.node === 'number') pushBone(k, v.node);
    }
  }
  return result;
}

/**
 * Time-sliced version of fixCharacterMaterials that yields back to the browser every 6 textures
 * so downscaling 30-39 embedded VRM textures NEVER freezes the UI thread!
 */
async function fixCharacterMaterialsAsync(root: THREE.Object3D, isAnimeHero = false): Promise<void> {
  const maxTexSize = isAnimeHero ? 768 : 512;
  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) meshes.push(obj as THREE.Mesh);
  });

  let texProcessed = 0;
  const yieldTick = () => new Promise<void>((r) => setTimeout(r, 0));

  for (const mesh of meshes) {
    mesh.castShadow = true;
    mesh.receiveShadow = isAnimeHero;
    mesh.frustumCulled = false;

    if (mesh.geometry && mesh.geometry.morphAttributes && Object.keys(mesh.geometry.morphAttributes).length > 0) {
      mesh.geometry.morphAttributes = {};
      mesh.geometry.morphTargetsRelative = false;
    }
    if (mesh.morphTargetInfluences) mesh.morphTargetInfluences = undefined;
    if (mesh.morphTargetDictionary) mesh.morphTargetDictionary = undefined;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m) continue;
      if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        const std = m as THREE.MeshStandardMaterial;
        if (std.metalness > 0.25) std.metalness = 0.08;
        std.roughness = isAnimeHero ? Math.max(0.55, Math.min(0.88, std.roughness)) : Math.max(0.42, Math.min(0.9, std.roughness));
        std.envMapIntensity = isAnimeHero ? 1.28 : 1.15;
        if (std.map) {
          std.map.colorSpace = THREE.SRGBColorSpace;
          std.map.minFilter = THREE.LinearMipmapLinearFilter;
          std.map.magFilter = THREE.LinearFilter;
          downscaleTextureIfOversized(std.map, maxTexSize);
          texProcessed++;
        }
        for (const t of [std.normalMap, std.roughnessMap, std.metalnessMap, std.emissiveMap, std.aoMap, std.alphaMap]) {
          if (t) {
            downscaleTextureIfOversized(t, 512);
            texProcessed++;
          }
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
          basic.map.minFilter = THREE.LinearMipmapLinearFilter;
          downscaleTextureIfOversized(basic.map, maxTexSize);
          texProcessed++;
        }
        if (basic.alphaMap) {
          downscaleTextureIfOversized(basic.alphaMap, 512);
          texProcessed++;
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
      if (texProcessed >= 2) {
        texProcessed = 0;
        await yieldTick();
      }
    }
  }
}

export class AssetLibrary {
  private readonly gltfLoader = new GLTFLoader();
  private readonly fbxLoader = new FBXLoader();
  private readonly texLoader = new THREE.TextureLoader();
  private readonly rgbeLoader = new RGBELoader();
  private readonly charCache = new Map<CharacterModelKey, CachedCharacterAsset>();
  private readonly charMetricsCache = new Map<CharacterModelKey, { rawHeight: number; minY: number }>();
  private readonly retargetedAnimCache = new Map<CharacterModelKey, THREE.AnimationClip[]>();
  private readonly customCharBackup = new Map<CharacterModelKey, CachedCharacterAsset>();
  private readonly charInflight = new Map<CharacterModelKey, Promise<void>>();
  private readonly dungeonCache = new Map<DungeonModelKey, THREE.Group>();
  private readonly natureCache = new Map<NatureModelKey, THREE.Group>();
  private readonly sceneryCache = new Map<SceneryModelKey, THREE.Group>();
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
          this.dungeonCache.set(key, gltf.scene);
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
          this.natureCache.set(key, gltf.scene);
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

  isCharacterLoaded(key: CharacterModelKey): boolean {
    return this.charCache.has(key);
  }

  /** Lazily loads any additional VRM heroes or biome-specific monsters on demand (deduplicated & staggered so map transitions stay smooth!) */
  async ensureCharactersLoaded(
    keys: readonly CharacterModelKey[],
    onProgress?: (loaded: number, total: number) => void
  ): Promise<void> {
    const unique = Array.from(new Set(keys));
    const missing = unique.filter((k) => !this.isCharacterLoaded(k));
    if (missing.length === 0) {
      onProgress?.(unique.length, unique.length);
      return;
    }

    let done = unique.length - missing.length;
    onProgress?.(done, unique.length);

    if (!onProgress) {
      await Promise.all(missing.map((k) => this.loadCharacterAsset(k)));
      return;
    }

    const BATCH = 2;
    for (let i = 0; i < missing.length; i += BATCH) {
      const slice = missing.slice(i, i + BATCH);
      await Promise.all(
        slice.map(async (k) => {
          await this.loadCharacterAsset(k);
          done += 1;
          onProgress(done, unique.length);
        })
      );
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
    }
  }

  /** Lazily loads studio Asian architecture & landscape GLB models in small staggered batches (3 at a time) so map transitions stay smooth! */
  async ensureSceneryLoaded(
    keys: readonly SceneryModelKey[],
    onProgress?: (loaded: number, total: number) => void
  ): Promise<void> {
    const unique = Array.from(new Set(keys));
    const missing = unique.filter((k) => !this.sceneryCache.has(k));
    if (missing.length === 0) {
      onProgress?.(unique.length, unique.length);
      return;
    }

    let done = unique.length - missing.length;
    onProgress?.(done, unique.length);

    const loadOne = (k: SceneryModelKey): Promise<void> => {
      if (this.sceneryCache.has(k)) return Promise.resolve();
      const existing = this.sceneryInflight.get(k);
      if (existing) return existing;
      const p = (async () => {
        try {
          const gltf = await this.gltfLoader.loadAsync(SCENERY_PATHS[k]);
          const isPhotogrammetry = k.startsWith('Ph');
          const isFoliageScenery =
            k === 'Sakura' ||
            k === 'BranchFlowers01' ||
            k.startsWith('ArtTree') ||
            k === 'AbmTree01' ||
            k === 'AeroTree01' ||
            k === 'HoloTree01' ||
            k.startsWith('ArtBush') ||
            k.startsWith('ArtFlower') ||
            k === 'ArtGrass01' ||
            k === 'PhFirTree' ||
            k === 'PhForestTree' ||
            k === 'PhFern' ||
            k.startsWith('PhShrub');
          const weatherMode: 'none' | 'arch' | 'dragon' =
            k === 'Dragon'
              ? 'dragon'
              : k === 'ArchBanner' || k === 'BellStructure' || k === 'MainAltar' || k === 'OutterLamp' || k === 'Shrine'
                ? 'arch'
                : 'none';
          if (isPhotogrammetry) {
            this.compactPhotogrammetrySet(k, gltf.scene);
          }
          this.preparePropScene(gltf.scene, isFoliageScenery, isPhotogrammetry ? 1024 : 512, weatherMode, isPhotogrammetry);
          this.sceneryCache.set(k, gltf.scene);
        } catch (err) {
          console.warn(`[AssetLibrary] Failed scenery "${k}":`, err);
        } finally {
          this.sceneryInflight.delete(k);
          done++;
          onProgress?.(done, unique.length);
        }
      })();
      this.sceneryInflight.set(k, p);
      return p;
    };

    // Stagger 3 GLBs per batch with a frame yield between batches -> smooth transition UI, zero microtask spike!
    const BATCH = 3;
    for (let i = 0; i < missing.length; i += BATCH) {
      await Promise.all(missing.slice(i, i + BATCH).map(loadOne));
      if (typeof requestAnimationFrame !== 'undefined' && i + BATCH < missing.length) {
        await new Promise<void>((r) => requestAnimationFrame(() => r()));
      }
    }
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
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        downscaleTextureIfOversized(tex, 1024);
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

  /** No-op: eager background VRM parsing on the main thread caused multi-second freezes & VRAM spikes! Heroes load cleanly on demand. */
  prefetchSecondaryHeroes(): void {
    // Intentionally deferred to on-demand loading when selecting/swapping heroes
  }

  /** No-op: monsters load per-zone via ensureCharactersLoaded() instead of flooding VRAM upfront. */
  prefetchOpenWorldMonsters(): void {
    // Intentionally deferred to per-zone streaming
  }

  /** Evicts cached character assets not in keepKeys when cache grows large so VRAM stays permanently bounded. */
  trimCharacterCache(keepKeys: ReadonlySet<CharacterModelKey>, maxCached = 8): void {
    if (this.charCache.size <= maxCached) return;
    for (const [key, cached] of this.charCache.entries()) {
      if (this.charCache.size <= maxCached) break;
      if (keepKeys.has(key) || this.customCharBackup.has(key)) continue;
      cached.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            if (!m) continue;
            const std = m as THREE.MeshStandardMaterial;
            std.map?.dispose();
            std.normalMap?.dispose();
            std.roughnessMap?.dispose();
            std.metalnessMap?.dispose();
            std.emissiveMap?.dispose();
            std.aoMap?.dispose();
            std.alphaMap?.dispose();
            m.dispose();
          }
        }
      });
      this.charCache.delete(key);
      this.charMetricsCache.delete(key);
      this.retargetedAnimCache.delete(key);
    }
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
      this.customCharBackup.set(key, existing);
    }
    const cleanedBuf = stripGlbMorphTargets(buffer);
    const gltf = await new Promise<GLTF>((resolve, reject) => {
      this.gltfLoader.parse(cleanedBuf, '', resolve, reject);
    });
    const vrmSpec = this.detectVrmSpec(gltf);
    const humanBones = extractVrmHumanBones(gltf);
    await fixCharacterMaterialsAsync(gltf.scene, true);
    this.charCache.set(key, { scene: gltf.scene, vrmSpec, humanBones });
    this.charMetricsCache.delete(key);
    this.retargetedAnimCache.delete(key);
    return vrmSpec;
  }

  restoreDefaultVrm(key: CharacterModelKey): boolean {
    const backup = this.customCharBackup.get(key);
    if (!backup) return false;
    this.charCache.set(key, backup);
    this.charMetricsCache.delete(key);
    this.retargetedAnimCache.delete(key);
    this.customCharBackup.delete(key);
    return true;
  }

  private loadCharacterAsset(key: CharacterModelKey): Promise<void> {
    if (this.charCache.has(key)) return Promise.resolve();
    const existing = this.charInflight.get(key);
    if (existing) return existing;

    const promise = (async () => {
      try {
        let gltf: GLTF;
        const path = CHARACTER_PATHS[key];
        if (typeof fetch !== 'undefined' && (path.endsWith('.vrm') || path.endsWith('.glb'))) {
          const res = await fetch(path);
          if (!res.ok) throw new Error(`HTTP ${res.status} loading ${path}`);
          const rawBuf = await res.arrayBuffer();
          const cleanedBuf = stripGlbMorphTargets(rawBuf);
          gltf = await new Promise<GLTF>((resolve, reject) => {
            this.gltfLoader.parse(cleanedBuf, '', resolve, reject);
          });
        } else {
          gltf = await this.gltfLoader.loadAsync(path);
        }
        const detectedSpec = this.detectVrmSpec(gltf);
        // Blender-rigged Sketchfab heroines face +Z with Blender bone rolls -> use exact VRM 1.0 bind-pose-independent retargeting!
        const vrmSpec: VrmSpecVersion = key.startsWith('Sf') ? 'vrm1' : detectedSpec;
        const humanBones = extractVrmHumanBones(gltf);
        const scene = gltf.scene;
        await fixCharacterMaterialsAsync(scene, key.startsWith('Vrm') || key.startsWith('Sf') || key === 'VRoid');
        // Store only scene + lightweight metadata so gltf.parser & raw 20-55MB ArrayBuffer are GC'd immediately!
        this.charCache.set(key, { scene, vrmSpec, humanBones });
      } catch (err) {
        console.warn(`[AssetLibrary] Failed character "${key}":`, err);
      } finally {
        this.charInflight.delete(key);
      }
    })();

    this.charInflight.set(key, promise);
    return promise;
  }

  /**
   * Poly Haven "asset sets" (e.g. fir_sapling a/b/c, rock_moss_set 01..06, fern_02 a..d, shrub_02 a..d)
   * ship multiple variants lined up along the X axis like a showroom shelf.
   * IMPORTANT: Always select WHOLE top-level specimen nodes (`scene.children`), NEVER flattened primitive
   * sub-meshes — otherwise multi-material specimens like `fir_sapling_a` (branches + twigs) lose their trunk!
   */
  private compactPhotogrammetrySet(key: SceneryModelKey, scene: THREE.Group): void {
    const specimens = scene.children.filter((child) => {
      let hasMesh = false;
      child.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) hasMesh = true;
      });
      return hasMesh;
    });
    if (specimens.length <= 1) return;

    const measureVol = (obj: THREE.Object3D): number => {
      obj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(obj);
      if (box.isEmpty()) return 0;
      const sz = new THREE.Vector3();
      box.getSize(sz);
      return sz.x * sz.y * sz.z;
    };

    if (
      key === 'PhFirTree' ||
      key === 'PhShrub02' ||
      key === 'PhRockMoss01' ||
      key === 'PhRockMoss02'
    ) {
      // Keep the single largest complete hero specimen (all its child primitives intact!) so
      // Fir Trees keep both trunk + needles and Mossy Boulders form one solid 1-to-1 rock with zero gaps!
      let best = specimens[0];
      let bestVol = -1;
      for (const sp of specimens) {
        const vol = measureVol(sp);
        if (vol > bestVol) {
          bestVol = vol;
          best = sp;
        }
      }
      for (const sp of specimens) {
        if (sp !== best && sp.parent) sp.parent.remove(sp);
      }
      return;
    }

    if (key === 'PhFern' || key === 'PhShrub03' || key === 'PhShrubSorrel' || key === 'PhMoss') {
      // Keep 2 compact specimens so ground cover stays natural and lightweight
      const keepCount = Math.min(2, specimens.length);
      const keptSet = new Set(specimens.slice(0, keepCount));
      for (const sp of specimens) {
        if (!keptSet.has(sp) && sp.parent) sp.parent.remove(sp);
      }
    }
  }

  private preparePropScene(
    scene: THREE.Object3D,
    enableWindFoliage = false,
    maxTexSize = 512,
    weatherMode: 'none' | 'arch' | 'dragon' = 'none',
    isPhotogrammetry = false
  ): void {
    const hsl = { h: 0, s: 0, l: 0 };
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
              std.map.minFilter = THREE.LinearMipmapLinearFilter;
              std.map.anisotropy = maxTexSize >= 1024 ? 4 : 2;
              downscaleTextureIfOversized(std.map, maxTexSize);
            }
            downscaleTextureIfOversized(std.normalMap, maxTexSize);
            downscaleTextureIfOversized(std.roughnessMap, maxTexSize);

            if (isPhotogrammetry) {
              // Ensure photogrammetry meshes never suffer single-sided backface disappearance
              std.side = THREE.DoubleSide;
            }

            if (enableWindFoliage) {
              std.roughness = Math.max(0.55, Math.min(0.92, std.roughness));
              const isLeafCard = /leaf|leaves|twig|needle|fern|shrub|blossom|petal/i.test(std.name);
              const isBarkOrTrunk = /trunk|bark|wood|stump/i.test(std.name);
              if (std.transparent || std.alphaTest > 0) {
                std.transparent = false;
                std.depthWrite = true;
                std.alphaTest = Math.max(std.alphaTest, 0.42);
                std.side = THREE.DoubleSide;
              } else if (isLeafCard) {
                std.side = THREE.DoubleSide;
              }
              // Keep quantized photogrammetry sway subtle & only on leaf/foliage cards (never distort trunks!)
              if (!isBarkOrTrunk && (!isPhotogrammetry || isLeafCard)) {
                applyFoliageWindShader(std, isPhotogrammetry ? 0.012 : maxTexSize >= 1024 ? 0.06 : 0.11);
              }
            }

            // Realistic PBR Weathering for stylized Sanctuary landmarks so they blend seamlessly with photogrammetry!
            if (weatherMode === 'arch') {
              std.color.getHSL(hsl);
              std.color.setHSL(hsl.h, hsl.s * 0.72, hsl.l * 0.84);
              std.roughness = Math.max(0.66, Math.min(0.92, std.roughness + 0.18));
              std.metalness = Math.min(0.18, std.metalness);
            } else if (weatherMode === 'dragon') {
              // Aged antique imperial bronze patina (tones down textured bright green/yellow into weathered bronze!)
              std.color.setHex(0x9e8962);
              std.roughness = 0.44;
              std.metalness = 0.52;
            }
            std.needsUpdate = true;
          }
        }
      }
    });
  }

  cloneCharacter(key: CharacterModelKey, targetHeight = 1.76, previewIdleOnly = false): ClonedCharacter {
    const wrapper = new THREE.Group();
    wrapper.name = `CharWrapper_${key}`;

    const cached = this.charCache.get(key);
    if (!cached) {
      const fb = this.createFallbackHumanoid(targetHeight);
      wrapper.add(fb);
      return { root: wrapper, model: fb, rightHandBone: null, backBone: null, isVrm0: false, vrmSpec: 'none', animations: [] };
    }

    const cloned = SkeletonUtils.clone(cached.scene);

    const vrmSpec: VrmSpecVersion = cached.vrmSpec;
    const isVrm0 = vrmSpec === 'vrm0';

    const cachedAnims = this.retargetedAnimCache.get(key);
    // Only extract target rest pose if we haven't already cached retargeted clips for this model!
    const targetRestPose = !cachedAnims && vrmSpec === 'vrm1' ? extractMixamoRestPose(cloned) : undefined;

    // VRM 0.x faces -Z -> rotate 180° around Y to face +Z; VRM 1.0 ALREADY faces +Z!
    if (isVrm0) {
      cloned.rotation.y = Math.PI;
    }

    // Measure actual bounding height ONCE per model key using O(1) glTF boundingBox + skeleton cross-check
    const effectiveTargetHeight = targetHeight;
    let metrics = this.charMetricsCache.get(key);
    if (!metrics) {
      metrics = computeFastCharacterBounds(cloned);
      this.charMetricsCache.set(key, metrics);
    }
    if (metrics.rawHeight > 0.1 && Number.isFinite(metrics.rawHeight)) {
      // Safety guard prevents any corrupt/uncalibrated asset from ever exploding to 100x+ screen-filling scale
      const scaleFactor = Math.max(0.02, Math.min(25, effectiveTargetHeight / metrics.rawHeight));
      cloned.scale.multiplyScalar(scaleFactor);
      cloned.position.y -= metrics.minY * scaleFactor;
    }

    wrapper.add(cloned);

    const boneMap = new Map<string, string>();
    const nodeByExactName = new Map<string, THREE.Object3D>();
    const nodeBySanitized = new Map<string, THREE.Object3D>();
    let rightHandBone: THREE.Object3D | null = null;
    let leftHandBone: THREE.Object3D | null = null;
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

    // 1. Read cached VRM 0.x / VRM 1.0 humanoid.humanBones table first (handles Bip001, MMD, Blender, custom rigs!)
    for (const { mixKey, rawName } of cached.humanBones) {
      const obj = nodeByExactName.get(rawName) ?? nodeBySanitized.get(THREE.PropertyBinding.sanitizeNodeName(rawName));
      if (!obj) continue;
      boneMap.set(mixKey, obj.name);
      if (mixKey === 'righthand') rightHandBone = obj;
      else if (mixKey === 'lefthand') leftHandBone = obj;
      else if (mixKey === 'spine2') spine2Bone = obj;
      else if (mixKey === 'spine1') spine1Bone = obj;
      else if (mixKey === 'spine') spineBone = obj;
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
      } else if (!leftHandBone && norm === 'lefthand') {
        leftHandBone = obj;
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

    const effectiveWeaponHandBone = rightHandBone;

    const backBone = spine2Bone ?? spine1Bone ?? spineBone;

    let animations = cachedAnims;
    // Build per-model retargeting profile for Blender/Humanoid-rigged Sketchfab heroines:
    // All 12 Sketchfab heroines (including DQS-lowered SfMielsie & the 3 new rigged heroines) are clean A-pose -> full free-arm retargeting!
    let retargetOpts: RetargetOptions | undefined;
    if (!animations && key.startsWith('Sf')) {
      const freeArmKeys = new Set<CharacterModelKey>([
        'SfJett',
        'SfSchoolFighter',
        'SfAsianHoodie',
        'SfVampireGirl',
        'SfPunkGirl',
        'SfLeggingsGirl',
        'SfSexyGirl',
        'SfJustAGirl',
        'SfMielsie',
        'SfLingXiaoyu',
        'SfAncientChina',
        'SfMaiQipao',
        'SfWoman01',
        'SfMitsuriBikini',
        'SfCammyBikini',
        'SfBikiniSummer2',
        'SfBlondeBikini',
        'SfBlackBikini',
        'SfRosalynxPink',
        'SfRuffleDress',
        'SfSexyDressWoman',
        'SfAerithDress',
        'SfCyberpunkWomen',
        'SfHinataBikini',
        'SfStylizedTpose',
        'SfEleganceSimplicity',
      ]);
      if (freeArmKeys.has(key)) {
        // All active Sketchfab heroines (including DQS-normalized Hinata, Aerith, Thanh Nha, Hac Ngoc, Hong Diep, Rosalynx) -> 100% free-arm & full-stride!
        retargetOpts = {
          bindPoseOffsets: extractBindPoseOffsets(cloned, true, true),
          armDeltaBlend: 1.0,
          legDeltaBlend: 1.0,
        };
      } else {
        retargetOpts = {
          bindPoseOffsets: extractBindPoseOffsets(cloned, false),
          armDeltaBlend: 0.2,
          legDeltaBlend: 1.0,
        };
      }
    }
    if (!animations) {
      if (previewIdleOnly) {
        // Title Screen preview ONLY needs Breathing_Idle -> 22x faster than retargeting all combat animations!
        const idleData = this.sharedAnims.get('Breathing_Idle');
        animations = idleData
          ? [retargetClipForModel(idleData.clip, 'Breathing_Idle', boneMap, hipsRestOffset, vrmSpec, idleData.restPose, targetRestPose, retargetOpts)]
          : [];
      } else {
        animations = [];
        for (const [animName, animData] of this.sharedAnims.entries()) {
          animations.push(
            retargetClipForModel(animData.clip, animName, boneMap, hipsRestOffset, vrmSpec, animData.restPose, targetRestPose, retargetOpts)
          );
        }
        if (animations.length > 0) {
          this.retargetedAnimCache.set(key, animations);
        }
      }
    }

    return { root: wrapper, model: cloned, rightHandBone: effectiveWeaponHandBone, backBone, isVrm0, vrmSpec, animations };
  }

  cloneProp(key: DungeonModelKey, receiveOnly = false): THREE.Object3D {
    const cachedScene = this.dungeonCache.get(key);
    if (!cachedScene) {
      return this.createFallbackProp(key);
    }
    const clone = cachedScene.clone(true);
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
    const cachedScene = this.natureCache.get(key);
    if (!cachedScene) {
      return this.createFallbackProp(key);
    }
    const clone = cachedScene.clone(true);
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
    const cachedScene = this.sceneryCache.get(key);
    if (!cachedScene) return null;
    const clone = cachedScene.clone(true);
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
