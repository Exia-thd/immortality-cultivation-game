import * as THREE from 'three';
import { BiomeTheme, DungeonBlueprint, mulberry32, TILE_SIZE } from '../core/dungeonGenerator';
import { OpenWorldRegionId, PortalCompassDir } from '../core/openWorldGenerator';
import { AltarBuffKind, BoxCollider2D, HazardKind } from '../core/types';
import { AssetLibrary, NatureModelKey } from './assetLoader';
import { CharacterAnimator } from './animator';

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
}

export interface TorchLightInstance {
  light: THREE.PointLight;
  flame: THREE.Mesh;
  position: THREE.Vector3;
  baseIntensity: number;
  phase: number;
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
  elder: {
    position: THREE.Vector3;
    root: THREE.Object3D;
    animator: CharacterAnimator;
    auraRing: THREE.Mesh;
  };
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
  trees: NatureModelKey[];
  rocks: NatureModelKey[];
  hasFlowers: boolean;
} {
  switch (style) {
    case 'jade_bamboo':
      return {
        trees: ['Bamboo_1', 'Bamboo_2', 'Bamboo_3', 'PineTree_1', 'Willow_1'],
        rocks: ['Rock_Moss_1', 'Rock_Moss_3', 'Rock_1'],
        hasFlowers: true,
      };
    case 'peach_autumn':
      return {
        trees: ['Willow_Autumn_1', 'CommonTree_Autumn_1', 'PineTree_Autumn_1', 'Bamboo_2'],
        rocks: ['Rock_Moss_1', 'Rock_3'],
        hasFlowers: true,
      };
    case 'snow_peaks':
      return {
        trees: ['PineTree_Snow_1', 'Willow_Snow_1', 'PineTree_Snow_1'],
        rocks: ['Rock_Snow_1', 'Rock_3'],
        hasFlowers: false,
      };
    case 'mist_bamboo':
      return {
        trees: ['Bamboo_1', 'Bamboo_2', 'Bamboo_3', 'Willow_1', 'CommonTree_1'],
        rocks: ['Rock_Moss_1', 'Rock_Moss_3'],
        hasFlowers: true,
      };
    case 'volcano_dead':
      return {
        trees: ['CommonTree_Dead_1', 'PineTree_Autumn_1', 'CommonTree_Dead_1'],
        rocks: ['Rock_1', 'Rock_3'],
        hasFlowers: false,
      };
    default:
      return {
        trees: ['CommonTree_Dead_1', 'PineTree_3', 'Willow_1'],
        rocks: ['Rock_1', 'Rock_3', 'Rock_Moss_1'],
        hasFlowers: false,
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

    const light = new THREE.PointLight(color, intensity, 16, 1.7);
    light.position.set(x, y + 0.8, z);
    worldGroup.add(light);
    managedLights.push(light);

    torches.push({
      light,
      flame,
      position: new THREE.Vector3(x, y, z),
      baseIntensity: intensity,
      phase: Math.random() * Math.PI * 2,
    });
  };

  // =========================================================================
  // BRANCH 1: OUTDOOR XIANXIA MOUNTAIN & FOREST WORLD (Núi Rừng Tiên Cảnh!)
  // =========================================================================
  const cloudGroup = new THREE.Group();
  let gateRoot: THREE.Object3D | null = null;

  if (isOutdoor) {
    const palette = getOutdoorPalette(biome.treeStyle);
    const centerWorldX = (blueprint.bounds.minX + blueprint.bounds.maxX) * 0.5;
    const centerWorldZ = (blueprint.bounds.minZ + blueprint.bounds.maxZ) * 0.5;

    // 1. Vast rolling-style outdoor ground plane stretching to the distant mountains
    const groundGeo = new THREE.PlaneGeometry(340, 340);
    const groundMat = new THREE.MeshStandardMaterial({
      color: biome.groundHex,
      roughness: 0.92,
      metalness: 0.02,
    });
    disposables.push(groundGeo, groundMat);
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.set(centerWorldX, -0.02, centerWorldZ);
    groundMesh.receiveShadow = true;
    worldGroup.add(groundMesh);

    // 2. Natural mountain clearing flagstones & meadow flowers inside every zone
    const pathMat = new THREE.MeshStandardMaterial({
      color: biome.pathHex,
      roughness: 0.88,
      metalness: 0.04,
    });
    const pathGeo = new THREE.PlaneGeometry(3.85, 3.85);
    disposables.push(pathGeo, pathMat);

    for (const r of blueprint.rooms) {
      const cx = (r.minX + r.maxX) * 0.5;
      for (let tx = r.txMin; tx <= r.txMax; tx++) {
        for (let tz = r.tzMin; tz <= r.tzMax; tz++) {
          const wx = tx * TILE_SIZE;
          const wz = tz * TILE_SIZE;
          // Stone plaza flooring for Hub, Sanctums, Bridges & Boss Peak; natural dirt/meadow paths elsewhere
          if (r.role === 'hub' || r.role === 'boss' || r.role === 'bridge' || (tx + tz) % 2 === 0) {
            const tile = new THREE.Mesh(pathGeo, pathMat);
            tile.rotation.x = -Math.PI / 2;
            tile.position.set(wx, 0.02, wz);
            tile.receiveShadow = true;
            worldGroup.add(tile);
          } else if (rng() < 0.35) {
            placeNature(palette.hasFlowers && rng() < 0.45 ? 'Flowers' : 'Grass', wx + (rng() - 0.5) * 2.2, 0, wz + (rng() - 0.5) * 2.2, rng() * Math.PI * 2, 0.85 + rng() * 0.5, false, false);
          }
        }
      }

      // Pillars become natural ancient stone monoliths / bamboo groves!
      r.pillars.forEach((p, idx) => {
        if (r.role === 'boss' || r.role === 'sanctum' || r.role === 'hub') {
          placeProp('pillar_decorated', p.x, 0, p.z, 0, 1.0, false, true);
          if (r.role === 'boss' || idx < 2) {
            addTorch(p.x, 2.8, p.z, 0, r.role === 'boss' ? biome.bossTorchHex : biome.torchColorHex, 18, false);
          }
        } else {
          const rockKey = palette.rocks[idx % palette.rocks.length];
          placeNature(rockKey, p.x, 0, p.z, rng() * Math.PI * 2, 1.15, true, true);
        }
      });

      // Outdoor Xianxia Gazebo Pavilion behind the Hub Fairy NPC + Campfires in Sanctums!
      if (r.role === 'hub') {
        placeNature('Gazebo', 5.2, 0, 1.5, -Math.PI / 4, 1.15, true, true);
        placeNature('Bonfire_Lit', -6.8, 0, 4.2, 0, 1.15, false, false);
        placeProp(biome.bannerKey, -4, 0.4, -5.3, 0, 1, false, true);
        placeProp(biome.bannerKey, 4, 0.4, -5.3, 0, 1, false, true);
      } else if (r.role === 'sanctum' || r.role === 'miniboss') {
        placeNature('Bonfire_Lit', cx, 0, r.minZ + 1.8, 0, 1.1, false, false);
      }
    }

    // 3. Natural Forest & Mountain Boulder Borders along every solid wallSegment (NO brick dungeon walls!)
    for (let i = 0; i < blueprint.wallSegments.length; i++) {
      const seg = blueprint.wallSegments[i];
      if (seg.kind === 'wall_gated') {
        // Boss Peak Sealed Sơn Môn Gate!
        gateRoot = placeProp('wall_gated', seg.x, 0, seg.z, seg.rotY, 1.05, false, true);
        continue;
      }
      if (seg.kind === 'wall_doorway') {
        // Open sunlit mountain pass flanked by graceful trees/bamboos outside the opening!
        const sideOffsetX = seg.rotY === 0 ? 2.35 : 0;
        const sideOffsetZ = seg.rotY === 0 ? 0 : 2.35;
        const treeKey = palette.trees[i % palette.trees.length];
        placeNature(treeKey, seg.x - sideOffsetX, 0, seg.z - sideOffsetZ, rng() * Math.PI * 2, 1.05, true, true);
        placeNature(treeKey, seg.x + sideOffsetX, 0, seg.z + sideOffsetZ, rng() * Math.PI * 2, 1.05, true, true);
        continue;
      }

      // Solid mountain border: Boulder + Tall Tree / Bamboo Cluster (registered as camera occluder!)
      const rockKey = palette.rocks[i % palette.rocks.length];
      placeNature(rockKey, seg.x, 0, seg.z, rng() * Math.PI * 2, 1.25 + rng() * 0.55, true, true);

      if (i % 2 === 0 || seg.isOuter) {
        const treeKey = palette.trees[(i + Math.floor(rng() * palette.trees.length)) % palette.trees.length];
        const scale = treeKey.startsWith('Bamboo') ? 1.55 + rng() * 0.65 : 1.1 + rng() * 0.55;
        placeNature(
          treeKey,
          seg.x + (rng() - 0.5) * 1.1,
          0,
          seg.z + (rng() - 0.5) * 1.1,
          rng() * Math.PI * 2,
          scale,
          true,
          true
        );
      }
      if (i % 3 === 1) {
        placeNature('Bush_1', seg.x + (rng() - 0.5) * 1.4, 0, seg.z + (rng() - 0.5) * 1.4, rng() * Math.PI * 2, 1.1, false, false);
      }
    }

    // 4. Distant Skyline Mountain Ring (22 majestic peaks encircling the valley!)
    const mtnMat = new THREE.MeshStandardMaterial({
      color: biome.mountainHex,
      roughness: 0.94,
      flatShading: true,
    });
    const snowCapMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.85,
      flatShading: true,
    });
    disposables.push(mtnMat, snowCapMat);
    const spanRadius = Math.max(
      55,
      Math.hypot(blueprint.bounds.maxX - blueprint.bounds.minX, blueprint.bounds.maxZ - blueprint.bounds.minZ) * 0.62
    );

    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * Math.PI * 2 + rng() * 0.18;
      const dist = spanRadius + 18 + rng() * 34;
      const h = 26 + rng() * 34;
      const rBase = 16 + rng() * 15;
      const coneGeo = new THREE.ConeGeometry(rBase, h, 7);
      disposables.push(coneGeo);
      const peak = new THREE.Mesh(coneGeo, mtnMat);
      peak.position.set(centerWorldX + Math.cos(ang) * dist, h * 0.45, centerWorldZ + Math.sin(ang) * dist);
      peak.rotation.y = rng() * Math.PI;
      worldGroup.add(peak);

      // Snow cap on jade/snow mountain biomes!
      if (biome.treeStyle === 'snow_peaks' || biome.treeStyle === 'jade_bamboo') {
        const capGeo = new THREE.ConeGeometry(rBase * 0.36, h * 0.34, 7);
        disposables.push(capGeo);
        const cap = new THREE.Mesh(capGeo, snowCapMat);
        cap.position.set(peak.position.x, peak.position.y + h * 0.34, peak.position.z);
        cap.rotation.y = peak.rotation.y;
        worldGroup.add(cap);
      }
    }

    // 5. Drifting Celestial Cloud Sea (Biển Mây Tiên Cảnh)
    const cloudMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: biome.treeStyle === 'volcano_dead' ? 0.14 : 0.28,
      depthWrite: false,
    });
    const cloudGeo = new THREE.SphereGeometry(1, 8, 6);
    disposables.push(cloudMat, cloudGeo);
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const dist = spanRadius * 0.85 + rng() * 26;
      const puff = new THREE.Mesh(cloudGeo, cloudMat);
      puff.scale.set(12 + rng() * 10, 2.2 + rng() * 1.4, 7 + rng() * 6);
      puff.position.set(centerWorldX + Math.cos(ang) * dist, 11 + rng() * 12, centerWorldZ + Math.sin(ang) * dist);
      cloudGroup.add(puff);
    }
    worldGroup.add(cloudGroup);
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
        const pitGlow = new THREE.Mesh(
          new THREE.PlaneGeometry(7.2, 7.2),
          new THREE.MeshBasicMaterial({
            color: r.role === 'boss' ? biome.bossTorchHex : biome.torchColorHex,
            transparent: true,
            opacity: 0.24,
          })
        );
        pitGlow.rotation.x = -Math.PI / 2;
        pitGlow.position.set(midTx * TILE_SIZE, -0.04, midTz * TILE_SIZE);
        worldGroup.add(pitGlow);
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

  // Interactive Healing Shrines (Linh Tuyền Hồi Phục)
  for (const sh of blueprint.shrines) {
    const group = new THREE.Group();
    group.position.set(sh.x, 0, sh.z);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 1.1, 0.45, 8),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.15 })
    );
    pedestal.position.y = 0.22;
    pedestal.receiveShadow = true;
    pedestal.castShadow = true;

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 0),
      new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x10b981,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      })
    );
    crystal.position.y = 1.45;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.45, 28),
      new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.09;

    group.add(pedestal, crystal, ring);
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

  // Ancient Buff Altars (Tế Đàn Phong Ấn)
  for (const al of blueprint.altars) {
    const color = al.buffKind === 'atk' ? 0xf97316 : al.buffKind === 'crit' ? 0xc084fc : 0x22d3ee;
    const group = new THREE.Group();
    group.position.set(al.x, 0, al.z);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.95, 0.85, 6),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.2 })
    );
    base.position.y = 0.42;

    const crystal = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 1.25, 6),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.85,
        roughness: 0.25,
      })
    );
    crystal.position.y = 1.7;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.05, 1.35, 24),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.09;

    group.add(base, crystal, ring);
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
    destructibles.push({
      id: ds.id,
      position: new THREE.Vector3(ds.x, 0, ds.z),
      root,
      stoneReward: ds.stoneReward,
      broken: false,
    });
  }

  // Xianxia Fairy Elder NPC (Tiên Tử Cổ Phục Trung Hoa — VrmChina, upright female posture!)
  const elderClone = assets.cloneCharacter('VrmChina', 1.76);
  elderClone.root.position.set(blueprint.elderPos.x, 0, blueprint.elderPos.z);
  elderClone.root.rotation.y = -Math.PI * 0.65;
  worldGroup.add(elderClone.root);
  const elderAnimator = new CharacterAnimator(elderClone.model, elderClone.animations, 'upright_female');

  const elderAura = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.25, 32),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
  );
  elderAura.rotation.x = -Math.PI / 2;
  elderAura.position.set(blueprint.elderPos.x, 0.08, blueprint.elderPos.z);
  worldGroup.add(elderAura);

  // Next-Map Portal (Truyền Tống Trận)
  const portalGroup = new THREE.Group();
  portalGroup.position.set(blueprint.portalPos.x, 0, blueprint.portalPos.z);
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
    size: isOutdoor ? 0.2 : 0.16,
    transparent: true,
    opacity: 0.76,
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
      if (isOutdoor) {
        cloudGroup.rotation.y += dt * 0.012;
      }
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
    elder: {
      position: new THREE.Vector3(blueprint.elderPos.x, 0, blueprint.elderPos.z),
      root: elderClone.root,
      animator: elderAnimator,
      auraRing: elderAura,
    },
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
