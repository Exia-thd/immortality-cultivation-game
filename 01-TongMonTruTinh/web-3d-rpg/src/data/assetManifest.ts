import type { OpenWorldRegionId } from '../core/openWorldGenerator';
import { farZone } from './zones/far';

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

export const CHARACTER_PATHS: Record<CharacterModelKey, string> = {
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

export const ANIM_PATHS: Record<SharedAnimKey, string> = {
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

export const DUNGEON_PATHS: Record<DungeonModelKey, string> = {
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

export const NATURE_PATHS: Record<NatureModelKey, string> = {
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

export const SCENERY_PATHS: Record<SceneryModelKey, string> = {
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

/** Images of the ground layers of an open zone, in shader order: meadow, bare earth, rock, shore gravel. */
export function getGroundLayerKeys(zoneId: OpenWorldRegionId): readonly TerrainPbrKey[] {
  const own = getZoneTerrainPbrKey(zoneId);
  const earth: TerrainPbrKey = own === 'forrest_ground_01' ? 'forest_ground_04' : 'forrest_ground_01';
  const rock: TerrainPbrKey = own === 'rock_wall_02' ? 'rock_face_03' : 'rock_wall_02';
  const shore: TerrainPbrKey = own === 'ganges_river_pebbles' ? 'aerial_grass_rock' : 'ganges_river_pebbles';
  return [own, earth, rock, shore];
}

export function getZoneTerrainPbrKey(zoneId: OpenWorldRegionId): TerrainPbrKey {
  const far = farZone(zoneId);
  if (far) return far.ground;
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
    default:
      return 'mossy_rock';
  }
}

export function getZoneSceneryKeys(zoneId: OpenWorldRegionId): SceneryModelKey[] {
  const shared: SceneryModelKey[] = [
    'Portal',
    'OutterLamp',
    'Lamp01',
    'Shrine',
    'PhBoulder01',
    'PhRockMoss01',
    'PhRockMoss02',
    'PhFirePit',
  ];
  const far = farZone(zoneId);
  if (far) {
    const { studioTrees, studioAccents, studioRocks, sakuraChance } = far.flora;
    return [
      ...new Set([...shared, 'ArchBanner', 'BellStructure', 'Dragon', 'MainAltar', far.skyTree, ...studioTrees, ...studioAccents, ...studioRocks, ...(sakuraChance > 0 ? (['Sakura'] as const) : [])]),
    ] as SceneryModelKey[];
  }
  switch (zoneId) {
    case 'sanctuary':
      return [
        ...shared,
        'ArchBanner',
        'BellStructure',
        'Dragon',
        'MainAltar',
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
        'BellStructure',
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
        'Dragon',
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
        'ArchBanner',
        'BellStructure',
        'Dragon',
        'MainAltar',
        'CrystalCluster',
        'PhFirTree',
        'PhRock07',
        'PhRock09',
      ];
    case 'volcanic_basin':
      return [
        ...shared,
        'ArchBanner',
        'Dragon',
        'MainAltar',
        'CrystalCluster',
        'PhQuiverTree',
        'PhDeadTrunk',
        'PhRock07',
        'PhRock09',
      ];
    default:
      return [
        ...shared,
        'ArchBanner',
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
