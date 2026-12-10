import * as THREE from 'three';
import { BiomeTheme, DungeonBlueprint, mulberry32, TILE_SIZE } from '../core/dungeonGenerator';
import { OpenWorldRegionId, PortalCompassDir } from '../core/openWorldGenerator';
import { AltarBuffKind, BoxCollider2D, HazardKind, HeroGender, HeroModelKey } from '../core/types';
import { AssetLibrary, getZoneTerrainPbrKey, NatureModelKey, SceneryModelKey } from './assetLoader';
import { CharacterAnimator } from './animator';
import { createInstancedGrassField, InstancedGrassField } from './instancedGrass';
import { createSkyAtmosphere, SkyAtmosphereSystem } from './skyAtmosphere';
import {
  applySlopeTerrainShader,
  createContactShadowMesh,
  createSoftParticleTexture,
  sharedStyleUniforms,
} from './stylizedShaders';
import { createAnimatedLiquidMaterial } from './waterShader';

export interface ElderInstance {
  id: string;
  name: string;
  title: string;
  gender: HeroGender;
  greeting: string;
  position: THREE.Vector3;
  root: THREE.Object3D;
  animator: CharacterAnimator;
  auraRing: THREE.Mesh;
}

export interface ChestInstance {
  id: string;
  label: string;
  position: THREE.Vector3;
  root: THREE.Object3D;
  lid: THREE.Object3D | null;
  glowMesh: THREE.Mesh;
  isGold: boolean;
  grantsKey: boolean;
  stoneReward: number;
  pillReward: number;
  opened: boolean;
  openProgress: number;
  sealedByIds?: string[];
}

export interface WaypointInstance {
  id: string;
  regionId: string;
  name: string;
  position: THREE.Vector3;
  root: THREE.Group;
  crystal: THREE.Mesh;
  ring: THREE.Mesh;
  unlocked: boolean;
}

export interface ZonePortalInstance {
  id: string;
  toZone: OpenWorldRegionId;
  direction: PortalCompassDir;
  label: string;
  position: THREE.Vector3;
  arrivalPos: THREE.Vector3;
  colorHex: number;
  group: THREE.Group;
  ring: THREE.Mesh;
  core: THREE.Mesh;
}

export type TimeOfDayMode = 'day' | 'sunset' | 'night';
export type GraphicsQualityPreset = 'fast' | 'balanced' | 'ultra';

export interface ShrineInstance {
  id: string;
  position: THREE.Vector3;
  root: THREE.Group;
  crystal: THREE.Mesh;
  ring: THREE.Mesh;
  used: boolean;
}

export interface AltarInstance {
  id: string;
  buffKind: AltarBuffKind;
  label: string;
  position: THREE.Vector3;
  root: THREE.Group;
  crystal: THREE.Mesh;
  ring: THREE.Mesh;
  activated: boolean;
}

export interface HazardInstance {
  id: string;
  kind: HazardKind;
  position: THREE.Vector3;
  radius: number;
  period: number;
  phase: number;
  damage: number;
  ring: THREE.Mesh;
  core: THREE.Mesh;
  timer: number;
  eruptedThisCycle: boolean;
  tickCooldown: number;
}

export interface DestructibleInstance {
  id: string;
  position: THREE.Vector3;
  root: THREE.Object3D;
  stoneReward: number;
  broken: boolean;
  collider?: BoxCollider2D;
}

export interface TorchLightInstance {
  light?: THREE.PointLight;
  flame: THREE.Mesh;
  position: THREE.Vector3;
  baseIntensity: number;
  phase: number;
  color?: number;
}

export interface WeatherParticleSystem {
  points: THREE.Points;
  velocities: Float32Array;
  mode: 'fall' | 'rise' | 'float';
  update: (dt: number, anchor: THREE.Vector3) => void;
}

export interface WorldBuildResult {
  blueprint: DungeonBlueprint;
  isOpenWorld: boolean;
  zoneId?: OpenWorldRegionId;
  liquidStyle?: 'water' | 'ice' | 'lava' | 'none';
  waterLevel?: number;
  getGroundHeight: (x: number, z: number) => number;
  getWalkableHeight?: (x: number, z: number, currentY: number) => number;
  colliders: BoxCollider2D[];
  occluderObjects: THREE.Object3D[];
  chests: ChestInstance[];
  waypoints: WaypointInstance[];
  zonePortals: ZonePortalInstance[];
  shrines: ShrineInstance[];
  altars: AltarInstance[];
  hazards: HazardInstance[];
  destructibles: DestructibleInstance[];
  torches: TorchLightInstance[];
  weather: WeatherParticleSystem;
  updateAtmosphere?: (playerPos: THREE.Vector3, dt: number, timeOfDay: TimeOfDayMode) => string;
  updateVisuals?: (elapsed: number, playerPos?: THREE.Vector3) => void;
  setGraphicsQuality?: (quality: GraphicsQualityPreset) => void;
  elder: {
    position: THREE.Vector3;
    root: THREE.Object3D;
    animator: CharacterAnimator;
    auraRing: THREE.Mesh;
  };
  elders?: ElderInstance[];
  bossGate: {
    position: THREE.Vector3;
    root: THREE.Object3D;
    sealMesh: THREE.Mesh;
    collider: BoxCollider2D;
    openProgress: number;
    unlocked: boolean;
  };
  nextMapPortal: {
    position: THREE.Vector3;
    group: THREE.Group;
    outerRing: THREE.Mesh;
    innerCore: THREE.Mesh;
    active: boolean;
  };
  minimapRooms: Array<{ x: number; z: number; w: number; h: number; label: string; color: string }>;
  dispose: () => void;
}

function getOutdoorPalette(style: BiomeTheme['treeStyle']): {
  zoneId: OpenWorldRegionId;
  trees: NatureModelKey[];
  studioTrees: SceneryModelKey[];
  studioAccents: SceneryModelKey[];
  rocks: NatureModelKey[];
  hasFlowers: boolean;
  sakuraChance: number;
} {
  switch (style) {
    case 'jade_bamboo':
      return {
        zoneId: 'sanctuary',
        trees: ['Bamboo_1', 'Bamboo_2', 'Bamboo_3', 'PineTree_1', 'Willow_1'],
        studioTrees: ['ArtTree01', 'ArtTree02', 'AbmTree01'],
        studioAccents: ['ArtBush01', 'ArtFlower01', 'ArtFlower02', 'ArtGrass01'],
        rocks: ['Rock_Moss_1', 'Rock_Moss_3', 'Rock_1'],
        hasFlowers: true,
        sakuraChance: 0.28,
      };
    case 'peach_autumn':
      return {
        zoneId: 'peach_valley',
        trees: ['Willow_Autumn_1', 'CommonTree_Autumn_1', 'PineTree_Autumn_1'],
        studioTrees: ['ArtTree01', 'ArtTree04', 'BranchFlowers01'],
        studioAccents: ['ArtFlower01', 'ArtFlower02', 'ArtBush02', 'ArtGrass01'],
        rocks: ['Rock_Moss_1', 'Rock_3'],
        hasFlowers: true,
        sakuraChance: 0.45,
      };
    case 'snow_peaks':
      return {
        zoneId: 'snow_peaks',
        trees: ['PineTree_Snow_1', 'Willow_Snow_1'],
        studioTrees: ['ArtTree03'],
        studioAccents: ['CrystalCluster'],
        rocks: ['Rock_Snow_1', 'Rock_3'],
        hasFlowers: false,
        sakuraChance: 0,
      };
    case 'mist_bamboo':
      return {
        zoneId: 'bamboo_forest',
        trees: ['Bamboo_1', 'Bamboo_2', 'Bamboo_3', 'Willow_1'],
        studioTrees: ['ArtTree02', 'ArtTree03', 'AeroTree01'],
        studioAccents: ['ArtBush01', 'ArtBush02', 'ArtMushroom01', 'ArtGrass01'],
        rocks: ['Rock_Moss_1', 'Rock_Moss_3'],
        hasFlowers: true,
        sakuraChance: 0.08,
      };
    case 'volcano_dead':
      return {
        zoneId: 'volcanic_basin',
        trees: ['CommonTree_Dead_1', 'PineTree_Autumn_1'],
        studioTrees: ['ArtTree04'],
        studioAccents: ['CrystalCluster'],
        rocks: ['Rock_1', 'Rock_3'],
        hasFlowers: false,
        sakuraChance: 0,
      };
    default:
      return {
        zoneId: 'thunder_ruins',
        trees: ['CommonTree_Dead_1', 'PineTree_3'],
        studioTrees: ['HoloTree01'],
        studioAccents: ['CrystalCluster', 'ArtMushroom01'],
        rocks: ['Rock_1', 'Rock_3', 'Rock_Moss_1'],
        hasFlowers: false,
        sakuraChance: 0,
      };
  }
}

export function buildDungeonWorld(
  scene: THREE.Scene,
  assets: AssetLibrary,
  blueprint: DungeonBlueprint
): WorldBuildResult {
  const worldGroup = new THREE.Group();
  worldGroup.name = `World_Map_${blueprint.mapId}_${blueprint.biome.environment}`;
  scene.add(worldGroup);

  const biome = blueprint.biome;
  const isOutdoor = biome.environment === 'outdoor';
  const rng = mulberry32(blueprint.mapId * 9187 + 31337);

  const chests: ChestInstance[] = [];
  const shrines: ShrineInstance[] = [];
  const altars: AltarInstance[] = [];
  const hazards: HazardInstance[] = [];
  const destructibles: DestructibleInstance[] = [];
  const torches: TorchLightInstance[] = [];
  const occluderObjects: THREE.Object3D[] = [];
  const managedLights: THREE.Light[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  // Biome atmosphere, fog & lighting (bright sky & warm sunlight for Outdoor Mountains!)
  scene.background = new THREE.Color(biome.skyHex);
  scene.fog = new THREE.FogExp2(biome.fogHex, biome.fogDensity);

  const hemi = new THREE.HemisphereLight(biome.hemiSkyHex, biome.hemiGroundHex, isOutdoor ? 1.15 : 0.85);
  worldGroup.add(hemi);
  managedLights.push(hemi);

  const dirLight = new THREE.DirectionalLight(biome.sunColorHex, biome.sunIntensity);
  dirLight.position.set(28, isOutdoor ? 52 : 42, 24);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 5;
  dirLight.shadow.camera.far = 170;
  const d = 66;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  dirLight.shadow.bias = -0.0005;
  worldGroup.add(dirLight);
  managedLights.push(dirLight);

  const placeProp = (
    key: Parameters<AssetLibrary['cloneProp']>[0],
    x: number,
    y: number,
    z: number,
    rotY = 0,
    scale = 1,
    receiveOnly = false,
    isOccluder = false
  ): THREE.Object3D => {
    const obj = assets.cloneProp(key, receiveOnly);
    obj.position.set(x, y, z);
    obj.rotation.y = rotY;
    obj.scale.setScalar(scale);
    worldGroup.add(obj);
    if (isOccluder) occluderObjects.push(obj);
    return obj;
  };

  const placeNature = (
    key: NatureModelKey,
    x: number,
    y: number,
    z: number,
    rotY = 0,
    scale = 1,
    castShadow = true,
    isOccluder = false
  ): THREE.Object3D => {
    const obj = assets.cloneNature(key, castShadow);
    obj.position.set(x, y, z);
    obj.rotation.y = rotY;
    obj.scale.setScalar(scale);
    worldGroup.add(obj);
    if (isOccluder) occluderObjects.push(obj);
    return obj;
  };

  const addTorch = (x: number, y: number, z: number, rotY = 0, color: number, intensity = 17, wallMounted = true) => {
    placeProp(wallMounted ? 'torch_mounted' : 'torch_lit', x, y, z, rotY);
    const flame = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({ color })
    );
    flame.position.set(x, y + (wallMounted ? 0.45 : 0.72), z);
    worldGroup.add(flame);

    torches.push({
      flame,
      position: new THREE.Vector3(x, y + 0.8, z),
      baseIntensity: intensity,
      phase: Math.random() * Math.PI * 2,
      color,
    });
  };

  // =========================================================================
  // BRANCH 1: OUTDOOR XIANXIA MOUNTAIN & FOREST REALM (PBR Terrain + 3D Grass + CC0 Studio Nature!)
  // =========================================================================
  let gateRoot: THREE.Object3D | null = null;
  let grassField: InstancedGrassField | null = null;
  let skyAtmosphere: SkyAtmosphereSystem | null = null;
  let liquidUpdater: ((elapsed: number, sunDir?: THREE.Vector3) => void) | null = null;

  const isInsideAnyRoom = (x: number, z: number, pad = 2.0): boolean => {
    for (const r of blueprint.rooms) {
      if (x >= r.minX - pad && x <= r.maxX + pad && z >= r.minZ - pad && z <= r.maxZ + pad) {
        return true;
      }
    }
    return false;
  };

  const isOnStonePlaza = (x: number, z: number): boolean => {
    for (const r of blueprint.rooms) {
      if (r.role === 'hub' || r.role === 'boss' || r.role === 'sanctum' || r.role === 'bridge') {
        if (x >= r.minX - 0.5 && x <= r.maxX + 0.5 && z >= r.minZ - 0.5 && z <= r.maxZ + 0.5) {
          return true;
        }
      }
    }
    return false;
  };

  if (isOutdoor) {
    const palette = getOutdoorPalette(biome.treeStyle);
    const centerWorldX = (blueprint.bounds.minX + blueprint.bounds.maxX) * 0.5;
    const centerWorldZ = (blueprint.bounds.minZ + blueprint.bounds.maxZ) * 0.5;

    // 1. Subdivided PBR-textured + Slope-Shader Terrain (flat y=0 inside playable rooms, rolling hills outside!)
    const terrainSpan = 340;
    const segs = 96;
    const groundGeo = new THREE.PlaneGeometry(terrainSpan, terrainSpan, segs, segs);
    groundGeo.rotateX(-Math.PI / 2);

    const pbrKey = getZoneTerrainPbrKey(palette.zoneId);
    const pbrSet = assets.getTerrainPbrSet(pbrKey);
    if (pbrSet) {
      for (const tex of [pbrSet.map, pbrSet.normalMap, pbrSet.roughnessMap]) {
        tex.repeat.set(28, 28);
      }
    }

    const posAttr = groundGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(posAttr.count * 3);
    const baseCol = pbrSet
      ? new THREE.Color(biome.groundHex).lerp(new THREE.Color(0xffffff), palette.zoneId === 'snow_peaks' ? 0.82 : 0.58)
      : new THREE.Color(biome.groundHex);
    const hillCol = new THREE.Color(biome.mountainHex).lerp(new THREE.Color(0xffffff), 0.25);
    const tmpCol = new THREE.Color();

    const getVisualHillY = (wx: number, wz: number): number => {
      if (isInsideAnyRoom(wx, wz, 2.2)) return -0.02;
      let minD = 999;
      for (const r of blueprint.rooms) {
        const dx = Math.max(r.minX - wx, 0, wx - r.maxX);
        const dz = Math.max(r.minZ - wz, 0, wz - r.maxZ);
        const d = Math.hypot(dx, dz);
        if (d < minD) minD = d;
      }
      const ramp = THREE.MathUtils.clamp((minD - 2.2) / 14, 0, 1);
      const smooth = ramp * ramp * (3 - 2 * ramp);
      const hills =
        (Math.sin(wx * 0.045) * Math.cos(wz * 0.045) * 0.5 + 0.5) * 14 +
        Math.max(0, minD - 18) * 0.32;
      return -0.02 + smooth * hills;
    };

    for (let i = 0; i < posAttr.count; i++) {
      const lx = posAttr.getX(i);
      const lz = posAttr.getZ(i);
      const wx = lx + centerWorldX;
      const wz = lz + centerWorldZ;
      const vy = getVisualHillY(wx, wz);
      posAttr.setY(i, vy);
      tmpCol.copy(baseCol);
      if (vy > 3.5) {
        tmpCol.lerp(hillCol, THREE.MathUtils.clamp((vy - 3.5) / 14, 0, 0.72));
      }
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }
    groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    groundGeo.computeVertexNormals();

    const groundMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: pbrSet?.map ?? null,
      normalMap: pbrSet?.normalMap ?? null,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: pbrSet?.roughnessMap ?? null,
      roughness: 0.92,
      metalness: 0.02,
    });
    applySlopeTerrainShader(groundMat, {
      cliffHex: biome.mountainHex,
      meadowHex: biome.groundHex,
      shoreHex: biome.pathHex,
      waterLevel: -99,
      hasWater: false,
    });
    disposables.push(groundGeo, groundMat);
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.position.set(centerWorldX, 0, centerWorldZ);
    groundMesh.receiveShadow = true;
    worldGroup.add(groundMesh);

    // 1B. Painted Sky Cloud Dome + Sun Halo + Floating Spirit Motes + 3D Wind-Swaying Grass!
    skyAtmosphere = createSkyAtmosphere(biome.weatherColorHex);
    worldGroup.add(skyAtmosphere.group);
    disposables.push(skyAtmosphere);

    grassField = createInstancedGrassField({
      zoneId: palette.zoneId,
      hasWater: false,
      getGroundHeight: (gx, gz) => Math.max(0, getVisualHillY(gx, gz)),
      isBlockedForGrass: (gx, gz) => isOnStonePlaza(gx, gz),
      initialCount: 3000,
    });
    worldGroup.add(grassField.mesh);
    disposables.push(grassField);

    // 2. Smooth PBR Cobblestone Courtyards for Hub, Sanctums, Bridges & Boss Peak (NO checkerboard tiles!)
    const cobblePbr = assets.getTerrainPbrSet('cobblestone_pavement');
    const pathMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(biome.pathHex).lerp(new THREE.Color(0xffffff), cobblePbr ? 0.55 : 0.1),
      map: cobblePbr?.map ?? null,
      normalMap: cobblePbr?.normalMap ?? null,
      roughnessMap: cobblePbr?.roughnessMap ?? null,
      roughness: 0.84,
      metalness: 0.04,
    });
    disposables.push(pathMat);

    for (const r of blueprint.rooms) {
      const cx = (r.minX + r.maxX) * 0.5;
      const cz = (r.minZ + r.maxZ) * 0.5;
      const rw = r.maxX - r.minX;
      const rh = r.maxZ - r.minZ;

      if (r.role === 'hub' || r.role === 'boss' || r.role === 'sanctum' || r.role === 'bridge') {
        const plazaGeo = new THREE.PlaneGeometry(rw - 0.6, rh - 0.6);
        plazaGeo.rotateX(-Math.PI / 2);
        const plaza = new THREE.Mesh(plazaGeo, pathMat);
        plaza.position.set(cx, 0.03, cz);
        plaza.receiveShadow = true;
        worldGroup.add(plaza);
        disposables.push(plazaGeo);

        if (r.role === 'boss' || r.role === 'hub') {
          const ringGeo = new THREE.RingGeometry(Math.min(rw, rh) * 0.34, Math.min(rw, rh) * 0.37, 44);
          const ringMat = new THREE.MeshBasicMaterial({
            color: r.role === 'boss' ? biome.bossTorchHex : biome.torchColorHex,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.45,
          });
          const ring = new THREE.Mesh(ringGeo, ringMat);
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(cx, 0.06, cz);
          worldGroup.add(ring);
          disposables.push(ringGeo, ringMat);
        }
      } else {
        // Lush natural flower & studio grass clusters inside outdoor combat valleys
        for (let k = 0; k < 7; k++) {
          const fx = r.minX + 1.8 + rng() * Math.max(1, rw - 3.6);
          const fz = r.minZ + 1.8 + rng() * Math.max(1, rh - 3.6);
          if (palette.studioAccents.length > 0 && rng() < 0.72) {
            const acc = palette.studioAccents[Math.floor(rng() * palette.studioAccents.length)];
            const obj = assets.cloneScenery(acc, acc === 'CrystalCluster' ? 2.2 : 1.15, false);
            if (obj) {
              obj.position.set(fx, 0, fz);
              obj.rotation.y = rng() * Math.PI * 2;
              worldGroup.add(obj);
            }
          } else {
            placeNature(palette.hasFlowers && rng() < 0.5 ? 'Flowers' : 'Grass', fx, 0, fz, rng() * Math.PI * 2, 1.0, false, false);
          }
        }
      }

      // Pillars become stylized lanterns, stone monoliths, or glowing crystal spires!
      r.pillars.forEach((p, idx) => {
        if (r.role === 'boss' || r.role === 'sanctum' || r.role === 'hub') {
          const lamp = assets.cloneScenery('OutterLamp', 3.8, true);
          if (lamp) {
            lamp.position.set(p.x, 0, p.z);
            worldGroup.add(lamp);
            occluderObjects.push(lamp);
          } else {
            placeProp('pillar_decorated', p.x, 0, p.z, 0, 1.0, false, true);
          }
          if (r.role === 'boss' || idx < 2) {
            addTorch(p.x, 2.8, p.z, 0, r.role === 'boss' ? biome.bossTorchHex : biome.torchColorHex, 18, false);
          }
        } else {
          const artRock = assets.cloneScenery(
            palette.zoneId === 'snow_peaks' || palette.zoneId === 'thunder_ruins' ? 'CrystalCluster' : 'ArtRock01',
            2.3,
            true
          );
          if (artRock) {
            artRock.position.set(p.x, 0, p.z);
            artRock.rotation.y = rng() * Math.PI * 2;
            worldGroup.add(artRock);
            occluderObjects.push(artRock);
          } else {
            placeNature(palette.rocks[idx % palette.rocks.length], p.x, 0, p.z, rng() * Math.PI * 2, 1.15, true, true);
          }
        }
      });

      // Iconic Asian Landmarks in Hub, Sanctums & Boss Peak!
      if (r.role === 'hub') {
        const bell = assets.cloneScenery('BellStructure', 8.8, true);
        if (bell) {
          bell.position.set(6.2, 0, 3.2);
          bell.rotation.y = -Math.PI * 0.25;
          worldGroup.add(bell);
          occluderObjects.push(bell);
          blueprint.colliders.push({ id: 'dung-hub-bell', minX: 4.5, maxX: 7.9, minZ: 1.5, maxZ: 4.9, minY: -0.5, maxY: 8.6, active: true, walkableTop: true });
        } else {
          placeNature('Gazebo', 5.2, 0, 1.5, -Math.PI / 4, 1.15, true, true);
        }
        placeNature('Bonfire_Lit', -6.8, 0, 4.2, 0, 1.15, false, false);
        blueprint.colliders.push({ id: 'dung-hub-bonfire', minX: -7.5, maxX: -6.1, minZ: 3.5, maxZ: 4.9, minY: -0.5, maxY: 1.1, active: true, walkableTop: true, ignoreCamera: true });
        const hubSakura = assets.cloneScenery('Sakura', 7.5, true);
        if (hubSakura) {
          hubSakura.position.set(-7.5, 0, -4.5);
          worldGroup.add(hubSakura);
          occluderObjects.push(hubSakura);
          blueprint.colliders.push({ id: 'dung-hub-sakura', minX: -8.3, maxX: -6.7, minZ: -5.3, maxZ: -3.7, minY: -0.5, maxY: 7.2, active: true, ignoreCamera: true });
        }
      } else if (r.role === 'boss') {
        const bossAltar = assets.cloneScenery('MainAltar', 6.8, true);
        if (bossAltar) {
          bossAltar.position.set(cx, 0, r.minZ + 2.4);
          worldGroup.add(bossAltar);
          occluderObjects.push(bossAltar);
          blueprint.colliders.push({ id: 'dung-boss-altar', minX: cx - 2.1, maxX: cx + 2.1, minZ: r.minZ + 0.8, maxZ: r.minZ + 4.0, minY: -0.5, maxY: 6.4, active: true, walkableTop: true });
        }
      } else if (r.role === 'sanctum' || r.role === 'miniboss') {
        placeNature('Bonfire_Lit', cx, 0, r.minZ + 2.0, 0, 1.1, false, false);
        blueprint.colliders.push({ id: `dung-fire-${r.id}`, minX: cx - 0.65, maxX: cx + 0.65, minZ: r.minZ + 1.35, maxZ: r.minZ + 2.65, minY: -0.5, maxY: 1.1, active: true, walkableTop: true, ignoreCamera: true });
      }
    }

    // 3. Organic Studio-Art Forest & Boulder Borders (breaks rigid 90° walls with natural jitter + layered outer groves!)
    for (let i = 0; i < blueprint.wallSegments.length; i++) {
      const seg = blueprint.wallSegments[i];
      if (seg.kind === 'wall_gated') {
        const gateArch = assets.cloneScenery('Portal', 6.6, true);
        if (gateArch) {
          gateArch.position.set(seg.x, 0, seg.z);
          gateArch.rotation.y = seg.rotY;
          worldGroup.add(gateArch);
          occluderObjects.push(gateArch);
          gateRoot = gateArch;
        } else {
          gateRoot = placeProp('wall_gated', seg.x, 0, seg.z, seg.rotY, 1.05, false, true);
        }
        continue;
      }
      if (seg.kind === 'wall_doorway') {
        if (i % 2 === 0) {
          const passArch = assets.cloneScenery('ArchBanner', 6.5, true);
          if (passArch) {
            passArch.position.set(seg.x, 0, seg.z);
            passArch.rotation.y = seg.rotY;
            worldGroup.add(passArch);
            occluderObjects.push(passArch);
          }
        }
        continue;
      }

      const jx = (rng() - 0.5) * 1.45;
      const jz = (rng() - 0.5) * 1.45;
      if (rng() < 0.6) {
        const rockArt = assets.cloneScenery('ArtRock01', 2.0 + rng() * 1.6, true);
        if (rockArt) {
          rockArt.position.set(seg.x + jx * 0.5, 0, seg.z + jz * 0.5);
          rockArt.rotation.y = rng() * Math.PI * 2;
          worldGroup.add(rockArt);
          occluderObjects.push(rockArt);
        }
      } else {
        placeNature(palette.rocks[i % palette.rocks.length], seg.x + jx * 0.4, 0, seg.z + jz * 0.4, rng() * Math.PI * 2, 1.2 + rng() * 0.5, true, true);
      }

      if (i % 2 === 0 || seg.isOuter) {
        const useSakura = palette.sakuraChance > 0 && rng() < palette.sakuraChance;
        if (useSakura) {
          const sk = assets.cloneScenery('Sakura', 6.8 + rng() * 2.8, true);
          if (sk) {
            sk.position.set(seg.x + jx, 0, seg.z + jz);
            sk.rotation.y = rng() * Math.PI * 2;
            worldGroup.add(sk);
            occluderObjects.push(sk);
          }
        } else if (palette.studioTrees.length > 0 && rng() < 0.72) {
          const tKey = palette.studioTrees[Math.floor(rng() * palette.studioTrees.length)];
          const tree = assets.cloneScenery(tKey, tKey === 'BranchFlowers01' ? 4.4 : 6.5 + rng() * 3.0, true);
          if (tree) {
            tree.position.set(seg.x + jx, 0, seg.z + jz);
            tree.rotation.y = rng() * Math.PI * 2;
            worldGroup.add(tree);
            occluderObjects.push(tree);
          }
        } else {
          const treeKey = palette.trees[(i + Math.floor(rng() * palette.trees.length)) % palette.trees.length];
          const scale = treeKey.startsWith('Bamboo') ? 1.55 + rng() * 0.65 : 1.1 + rng() * 0.55;
          placeNature(treeKey, seg.x + jx, 0, seg.z + jz, rng() * Math.PI * 2, scale, true, true);
        }
      }
      if (i % 3 === 1 && palette.studioAccents.length > 0) {
        const accKey = palette.studioAccents[i % palette.studioAccents.length];
        const acc = assets.cloneScenery(accKey, accKey === 'CrystalCluster' ? 2.4 : 1.55, false);
        if (acc) {
          acc.position.set(seg.x + (rng() - 0.5) * 2.2, 0, seg.z + (rng() - 0.5) * 2.2);
          acc.rotation.y = rng() * Math.PI * 2;
          worldGroup.add(acc);
        }
      }
    }

    // 4. Monumental 3D Horizon Mountain Ranges (Mountain01 & Mountain02 — replaces crude 7-sided cones!)
    const spanRadius = Math.max(
      62,
      Math.hypot(blueprint.bounds.maxX - blueprint.bounds.minX, blueprint.bounds.maxZ - blueprint.bounds.minZ) * 0.66
    );
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + rng() * 0.16;
      const dist = spanRadius + 24 + rng() * 44;
      const mtn = assets.cloneScenery(i % 2 === 0 ? 'Mountain01' : 'Mountain02', 42 + rng() * 38, false);
      if (mtn) {
        mtn.position.set(centerWorldX + Math.cos(ang) * dist, -4, centerWorldZ + Math.sin(ang) * dist);
        mtn.rotation.y = rng() * Math.PI * 2;
        worldGroup.add(mtn);
      }
    }
  } else {
    // =========================================================================
    // BRANCH 2: ANCIENT DUNGEON / FORBIDDEN TEMPLE WORLD (Cổ Điện / Ma Quật)
    // =========================================================================
    for (const r of blueprint.rooms) {
      const cx = (r.minX + r.maxX) * 0.5;
      const cz = (r.minZ + r.maxZ) * 0.5;
      const midTx = Math.round((r.txMin + r.txMax) * 0.5);
      const midTz = Math.round((r.tzMin + r.tzMax) * 0.5);

      for (let tx = r.txMin; tx <= r.txMax; tx++) {
        for (let tz = r.tzMin; tz <= r.tzMax; tz++) {
          let fKey: 'floor_tile_large' | 'floor_tile_large_rocks' | 'floor_tile_big_grate' = 'floor_tile_large';
          if (r.hasCenterPit && Math.abs(tx - midTx) <= 1 && Math.abs(tz - midTz) <= 1) {
            fKey = 'floor_tile_big_grate';
          } else if (r.role === 'bridge') {
            fKey = (tx + tz) % 2 === 0 ? 'floor_tile_big_grate' : 'floor_tile_large_rocks';
          } else if (biome.floorMode === 'grate_mix' && Math.abs(tx + tz) % 4 === 0) {
            fKey = 'floor_tile_big_grate';
          } else if (biome.floorMode === 'rocky' || Math.abs(tx * 3 + tz) % 5 === 0) {
            fKey = 'floor_tile_large_rocks';
          }
          placeProp(fKey, tx * TILE_SIZE, 0, tz * TILE_SIZE, 0, 1, true, false);
        }
      }

      if (r.hasCenterPit) {
        const pitStyle =
          biome.id === 'hoa-nguc' || biome.id === 'huyet-sat'
            ? 'lava'
            : biome.id === 'bang-cung'
              ? 'ice'
              : 'water';
        const pitLiquid = createAnimatedLiquidMaterial(pitStyle);
        const pitGeo = new THREE.PlaneGeometry(7.6, 7.6, 8, 8);
        pitGeo.rotateX(-Math.PI / 2);
        const pitMesh = new THREE.Mesh(pitGeo, pitLiquid.material);
        pitMesh.position.set(midTx * TILE_SIZE, -0.04, midTz * TILE_SIZE);
        worldGroup.add(pitMesh);
        disposables.push(pitGeo, pitLiquid.material);
        const prevUpdater = liquidUpdater;
        liquidUpdater = (el, sun) => {
          prevUpdater?.(el, sun);
          pitLiquid.update(el, sun);
        };
      }

      // Biome-Specific Dungeon Studio Accents (Crystal Clusters, HoloTree, Mushrooms, Dragon Statues!)
      if (r.role === 'sanctum' || r.role === 'boss') {
        const accentKey: SceneryModelKey =
          biome.id === 'hoang-tuyen'
            ? 'ArtMushroom01'
            : biome.id === 'thien-loi'
              ? 'HoloTree01'
              : 'CrystalCluster';
        for (const [dx, dz] of [
          [r.minX + 2.2, r.minZ + 2.2],
          [r.maxX - 2.2, r.minZ + 2.2],
        ]) {
          const obj = assets.cloneScenery(accentKey, accentKey === 'HoloTree01' ? 5.2 : 2.8, false);
          if (obj) {
            obj.position.set(dx, 0, dz);
            obj.rotation.y = rng() * Math.PI * 2;
            worldGroup.add(obj);
          }
        }
        if (r.role === 'boss') {
          const bossAltar = assets.cloneScenery(biome.id === 'hoa-nguc' ? 'Dragon' : 'MainAltar', 6.2, true);
          if (bossAltar) {
            bossAltar.position.set(cx, 0, r.minZ + 2.2);
            worldGroup.add(bossAltar);
            occluderObjects.push(bossAltar);
          }
        }
      }

      const torchColor = r.role === 'boss' || r.role === 'miniboss' ? biome.bossTorchHex : biome.torchColorHex;
      r.pillars.forEach((p, idx) => {
        placeProp(
          r.role === 'boss' || r.role === 'hub' || r.role === 'sanctum' ? 'pillar_decorated' : 'pillar',
          p.x,
          0,
          p.z,
          0,
          1,
          false,
          true
        );
        if (r.role === 'boss' || (r.role === 'sanctum' && idx < 2)) {
          addTorch(p.x, 2.8, p.z, 0, torchColor, 20, false);
        }
      });

      addTorch(cx, 2.5, r.minZ + 0.9, 0, torchColor, 16, false);
      if (r.role === 'hub') {
        placeProp('table_long_decorated_A', 5.2, 0, 1.5, Math.PI / 2, 1, false, true);
        placeProp('barrel_large_decorated', -7.2, 0, 6.2, 0.4, 1, false, true);
        placeProp('crates_stacked', -7.5, 0, 2.5, 0.2, 1, false, true);
        placeProp('banner_yellow', -4, 0.4, -5.3, 0, 1, false, true);
        placeProp('banner_yellow', 4, 0.4, -5.3, 0, 1, false, true);
      } else if (r.role === 'sanctum' || r.role === 'miniboss') {
        placeProp(biome.bannerKey, r.minX + 0.85, 0.4, cz, Math.PI / 2, 1, false, true);
        placeProp(biome.bannerKey, r.maxX - 0.85, 0.4, cz, -Math.PI / 2, 1, false, true);
      }
    }

    for (const seg of blueprint.wallSegments) {
      if (seg.kind === 'wall_gated') {
        gateRoot = placeProp('wall_gated', seg.x, 0, seg.z, seg.rotY, 1, false, true);
      } else {
        placeProp(seg.kind, seg.x, 0, seg.z, seg.rotY, 1, false, true);
      }
    }
  }

  if (!gateRoot) {
    gateRoot = placeProp('wall_gated', blueprint.bossGatePos.x, 0, blueprint.bossGatePos.z, blueprint.bossGateRotY, 1, false, true);
  }

  // Boss Gate Glowing Seal
  const sealMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 3.7),
    new THREE.MeshBasicMaterial({
      color: biome.bossTorchHex,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
    })
  );
  sealMesh.rotation.y = blueprint.bossGateRotY;
  sealMesh.position.set(blueprint.bossGatePos.x, 1.9, blueprint.bossGatePos.z);
  worldGroup.add(sealMesh);

  const gateCollider = blueprint.colliders.find((c) => c.isGate) ?? {
    id: 'boss-gate-fallback',
    minX: blueprint.bossGatePos.x - 2.0,
    maxX: blueprint.bossGatePos.x + 2.0,
    minZ: blueprint.bossGatePos.z - 0.6,
    maxZ: blueprint.bossGatePos.z + 0.6,
    active: true,
    isGate: true,
  };

  // Interactive Chests
  for (const cfg of blueprint.chests) {
    const root = placeProp(cfg.isGold ? 'chest_gold' : 'chest', cfg.x, 0, cfg.z, cfg.rotY, 1.1);
    const lid = root.getObjectByName('chest_lid') ?? null;
    const glowMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.12, 24),
      new THREE.MeshBasicMaterial({
        color: cfg.isGold ? 0xfbbf24 : 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
      })
    );
    glowMesh.rotation.x = -Math.PI / 2;
    glowMesh.position.set(cfg.x, 0.08, cfg.z);
    worldGroup.add(glowMesh);

    chests.push({
      id: cfg.id,
      label: cfg.label,
      position: new THREE.Vector3(cfg.x, 0, cfg.z),
      root,
      lid,
      glowMesh,
      isGold: cfg.isGold,
      grantsKey: cfg.grantsKey,
      stoneReward: cfg.stoneReward,
      pillReward: cfg.pillReward,
      opened: false,
      openProgress: 0,
    });
  }

  // Interactive Healing Shrines (Linh Tuyền Hồi Phục — upgraded with Shrine_Art.glb!)
  for (const sh of blueprint.shrines) {
    const group = new THREE.Group();
    group.position.set(sh.x, 0, sh.z);

    const shrineArt = assets.cloneScenery('Shrine', 2.6, true);
    if (shrineArt) {
      group.add(shrineArt);
    } else {
      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 1.1, 0.45, 8),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.15 })
      );
      pedestal.position.y = 0.22;
      group.add(pedestal);
    }

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45, 0),
      new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x10b981,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      })
    );
    crystal.position.y = shrineArt ? 2.9 : 1.45;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.5, 28),
      new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.09;

    group.add(crystal, ring);
    worldGroup.add(group);
    shrines.push({
      id: sh.id,
      position: new THREE.Vector3(sh.x, 0, sh.z),
      root: group,
      crystal,
      ring,
      used: false,
    });
  }

  // Ancient Buff Altars (Tế Đàn Phong Ấn — upgraded with Shrine_Art.glb!)
  for (const al of blueprint.altars) {
    const color = al.buffKind === 'atk' ? 0xf97316 : al.buffKind === 'crit' ? 0xc084fc : 0x22d3ee;
    const group = new THREE.Group();
    group.position.set(al.x, 0, al.z);

    const shrineArt = assets.cloneScenery('Shrine', 2.8, true);
    if (shrineArt) {
      group.add(shrineArt);
    } else {
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.7, 0.95, 0.85, 6),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.2 })
      );
      base.position.y = 0.42;
      group.add(base);
    }

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.48, 0),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.65,
        roughness: 0.25,
      })
    );
    crystal.position.y = shrineArt ? 3.1 : 1.7;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.05, 1.4, 24),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.09;

    group.add(crystal, ring);
    worldGroup.add(group);
    altars.push({
      id: al.id,
      buffKind: al.buffKind,
      label: al.label,
      position: new THREE.Vector3(al.x, 0, al.z),
      root: group,
      crystal,
      ring,
      activated: false,
    });
  }

  // Biome Environmental Hazards (Bẫy Ngũ Hành)
  for (const hz of blueprint.hazards) {
    const color = hz.kind === 'flame_vent' ? 0xf97316 : hz.kind === 'lightning_obelisk' ? 0xc084fc : 0x38bdf8;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(hz.radius - 0.16, hz.radius, 28),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(hz.x, 0.1, hz.z);
    worldGroup.add(ring);

    const core =
      hz.kind === 'lightning_obelisk'
        ? new THREE.Mesh(
            new THREE.ConeGeometry(0.35, 1.65, 5),
            new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.85 })
          )
        : new THREE.Mesh(
            new THREE.CircleGeometry(hz.radius * 0.92, 28),
            new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.22 })
          );
    if (hz.kind !== 'lightning_obelisk') {
      core.rotation.x = -Math.PI / 2;
      core.position.set(hz.x, 0.08, hz.z);
    } else {
      core.position.set(hz.x, 0.82, hz.z);
    }
    worldGroup.add(core);

    hazards.push({
      id: hz.id,
      kind: hz.kind,
      position: new THREE.Vector3(hz.x, 0, hz.z),
      radius: hz.radius,
      period: hz.period,
      phase: hz.phase,
      damage: hz.damage,
      ring,
      core,
      timer: (hz.phase / (Math.PI * 2)) * hz.period,
      eruptedThisCycle: false,
      tickCooldown: 0,
    });
  }

  // Destructible Crates & Barrels
  for (const ds of blueprint.destructibles) {
    const root = placeProp(ds.propKey, ds.x, 0, ds.z, ds.rotY, 0.95);
    const dsCol: BoxCollider2D = {
      id: `dung-ds-${ds.id}`,
      minX: ds.x - 0.58,
      maxX: ds.x + 0.58,
      minZ: ds.z - 0.58,
      maxZ: ds.z + 0.58,
      minY: -0.4,
      maxY: 1.2,
      active: true,
      walkableTop: true,
      ignoreCamera: true,
    };
    blueprint.colliders.push(dsCol);
    destructibles.push({
      id: ds.id,
      position: new THREE.Vector3(ds.x, 0, ds.z),
      root,
      stoneReward: ds.stoneReward,
      broken: false,
      collider: dsCol,
    });
  }

  // Alternating Male & Female Secret Realm Elders (Odd floors: Female Immortal/Fox Fairy; Even floors: Male Hanfu/Kimono!)
  const isFemaleElder = blueprint.mapId % 2 === 1;
  const elderModelKey: HeroModelKey = isFemaleElder
    ? blueprint.mapId % 4 === 1
      ? 'VrmElderFemale'
      : 'VrmFoxFairy'
    : blueprint.mapId % 4 === 2
      ? 'VrmXianYi'
      : 'VrmChina';
  const elderName = isFemaleElder
    ? elderModelKey === 'VrmFoxFairy'
      ? 'Hồ Nguyệt Tiên Tử (Trưởng Lão Nữ)'
      : 'Bạch Liên Tiên Sư (Trưởng Lão Nữ)'
    : elderModelKey === 'VrmXianYi'
      ? 'Tùng Phong Kiếm Sư (Trưởng Lão Nam · Kimono)'
      : 'Thanh Vân Chưởng Môn (Trưởng Lão Nam · Cổ Phục)';
  const elderClone = assets.cloneCharacter(elderModelKey, isFemaleElder ? 1.72 : 1.78);
  elderClone.root.position.set(blueprint.elderPos.x, 0, blueprint.elderPos.z);
  elderClone.root.rotation.y = -Math.PI * 0.65;
  worldGroup.add(elderClone.root);
  const elderAnimator = new CharacterAnimator(elderClone.model, elderClone.animations, 'upright_female');

  const elderAura = createContactShadowMesh(0.92, 0.58);
  elderAura.position.set(blueprint.elderPos.x, 0.04, blueprint.elderPos.z);
  worldGroup.add(elderAura);
  disposables.push(elderAura.geometry, elderAura.material as THREE.Material);

  // Next-Map Portal (Truyền Tống Trận + Portal.glb!)
  const portalGroup = new THREE.Group();
  portalGroup.position.set(blueprint.portalPos.x, 0, blueprint.portalPos.z);
  const portalArch = assets.cloneScenery('Portal', 5.2, false);
  if (portalArch) portalGroup.add(portalArch);
  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.55, 0.12, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.88 })
  );
  outerRing.position.y = 1.9;
  const innerCore = new THREE.Mesh(
    new THREE.CircleGeometry(1.4, 32),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
  );
  innerCore.position.y = 1.9;
  const portalBase = new THREE.Mesh(
    new THREE.RingGeometry(1.3, 1.85, 32),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
  );
  portalBase.rotation.x = -Math.PI / 2;
  portalBase.position.y = 0.09;
  portalGroup.add(outerRing, innerCore, portalBase);
  portalGroup.visible = false;
  worldGroup.add(portalGroup);

  // Biome 3D Ambient Weather Particle System + Drifting Celestial Clouds
  const particleCount = 190;
  const positions = new Float32Array(particleCount * 3);
  const velocities = new Float32Array(particleCount * 3);
  const spread = 24;
  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * spread * 2;
    positions[i * 3 + 1] = Math.random() * 8.5 + 0.4;
    positions[i * 3 + 2] = (Math.random() - 0.5) * spread * 2;
    velocities[i * 3] = (Math.random() - 0.5) * 0.75;
    velocities[i * 3 + 1] =
      biome.weatherMode === 'fall'
        ? -(1.3 + Math.random() * 1.4)
        : biome.weatherMode === 'rise'
          ? 1.2 + Math.random() * 1.5
          : (Math.random() - 0.5) * 0.55;
    velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.75;
  }
  const weatherGeo = new THREE.BufferGeometry();
  weatherGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const weatherMat = new THREE.PointsMaterial({
    color: biome.weatherColorHex,
    map: createSoftParticleTexture(),
    size: isOutdoor ? 0.28 : 0.22,
    transparent: true,
    opacity: 0.76,
    alphaTest: 0.01,
    depthWrite: false,
  });
  const weatherPoints = new THREE.Points(weatherGeo, weatherMat);
  weatherPoints.frustumCulled = false;
  worldGroup.add(weatherPoints);
  disposables.push(weatherGeo, weatherMat);

  const weather: WeatherParticleSystem = {
    points: weatherPoints,
    velocities,
    mode: biome.weatherMode,
    update: (dt: number, anchor: THREE.Vector3) => {
      const attr = weatherGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < particleCount; i++) {
        const i3 = i * 3;
        arr[i3] += velocities[i3] * dt;
        arr[i3 + 1] += velocities[i3 + 1] * dt;
        arr[i3 + 2] += velocities[i3 + 2] * dt;

        if (arr[i3] - anchor.x > spread) arr[i3] -= spread * 2;
        if (arr[i3] - anchor.x < -spread) arr[i3] += spread * 2;
        if (arr[i3 + 2] - anchor.z > spread) arr[i3 + 2] -= spread * 2;
        if (arr[i3 + 2] - anchor.z < -spread) arr[i3 + 2] += spread * 2;

        if (arr[i3 + 1] < 0.25) arr[i3 + 1] = 8.8;
        if (arr[i3 + 1] > 9.0) arr[i3 + 1] = 0.4;
      }
      attr.needsUpdate = true;
    },
  };

  const minimapRooms = blueprint.rooms.map((r) => ({
    x: r.minX,
    z: r.minZ,
    w: r.maxX - r.minX,
    h: r.maxZ - r.minZ,
    label: r.role,
    color:
      r.role === 'boss'
        ? biome.minimapBossColor
        : r.role === 'miniboss'
          ? '#6b21a8'
          : r.role === 'side_treasure'
            ? '#654321'
            : biome.minimapRoomColor,
  }));

  const sunOffsetVec = new THREE.Vector3(28, isOutdoor ? 52 : 42, 24);
  const updateVisuals = (elapsed: number, playerPos?: THREE.Vector3): void => {
    sharedStyleUniforms.uTime.value = elapsed;
    if (liquidUpdater) {
      liquidUpdater(elapsed, sunOffsetVec.clone().normalize());
    }
    if (playerPos) {
      sharedStyleUniforms.uPlayerPos.value.copy(playerPos);
      grassField?.update(playerPos);
      skyAtmosphere?.update(elapsed, playerPos, sunOffsetVec, 'day');
    }
  };

  const singleElder: ElderInstance = {
    id: `elder-map-${blueprint.mapId}`,
    name: elderName,
    title: `Trưởng Lão Bí Cảnh Tầng #${blueprint.mapId}`,
    gender: isFemaleElder ? 'female' : 'male',
    greeting: `Đệ tử đã tiến vào ${biome.name} (Tầng #${blueprint.mapId}). Hãy tiêu diệt yêu ma, lấy chìa mở cửa Boss!`,
    position: new THREE.Vector3(blueprint.elderPos.x, 0, blueprint.elderPos.z),
    root: elderClone.root,
    animator: elderAnimator,
    auraRing: elderAura,
  };

  return {
    blueprint,
    isOpenWorld: false,
    getGroundHeight: () => 0,
    colliders: blueprint.colliders,
    occluderObjects,
    chests,
    waypoints: [],
    zonePortals: [],
    shrines,
    altars,
    hazards,
    destructibles,
    torches,
    weather,
    updateVisuals,
    setGraphicsQuality: (quality: GraphicsQualityPreset) => {
      grassField?.setQuality(quality);
    },
    elder: {
      position: singleElder.position,
      root: singleElder.root,
      animator: singleElder.animator,
      auraRing: singleElder.auraRing,
    },
    elders: [singleElder],
    bossGate: {
      position: new THREE.Vector3(blueprint.bossGatePos.x, 0, blueprint.bossGatePos.z),
      root: gateRoot,
      sealMesh,
      collider: gateCollider,
      openProgress: 0,
      unlocked: false,
    },
    nextMapPortal: {
      position: new THREE.Vector3(blueprint.portalPos.x, 0, blueprint.portalPos.z),
      group: portalGroup,
      outerRing,
      innerCore,
      active: false,
    },
    minimapRooms,
    dispose: () => {
      scene.remove(worldGroup);
      for (const d of disposables) d.dispose();
      managedLights.length = 0;
    },
  };
}
