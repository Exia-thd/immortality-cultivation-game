import * as THREE from 'three';
import { buildLandmark } from './world/landmarks';
import { BAMBOO_CLUMP_KEYS, getBambooClump, isBambooClumpKey } from './world/bamboo';
import { createRidgeRing } from './world/ridgeRing';
import { disposeWorldGroup } from './disposal';
import { separateMaterialKinds } from './shaderStability';
import { StaticBatcher } from './world/staticBatcher';
import { createTrailNetwork } from './world/trailMask';
import { getSolidColliderSurfaceHeight } from '../core/collision';
import { mulberry32 } from '../core/dungeonGenerator';
import { BoxCollider2D } from '../core/types';
import {
  getWalkableSurfaceHeight,
  getZoneRiverDistance,
  getZoneTerrainHeight,
  OPEN_ZONE_HALF_SIZE,
  OPEN_ZONE_PLAYABLE_RADIUS,
  OpenWorldRegionId,
  OpenZoneBlueprint,
  WATER_LEVEL,
} from '../core/openWorldGenerator';
import { getZoneNpcs } from '../data/quests/npcs';
import { AssetLibrary } from './assetLoader';
import { getZoneTerrainPbrKey, NatureModelKey, SceneryModelKey } from '../data/assetManifest';
import { CharacterAnimator } from './animator';
import { AquaticLifeSystem, createAquaticFishSchools } from './aquaticLife';
import { createProgressiveChunkedFlora, FloraPlacement } from './instancedFlora';
import { createInstancedGrassField } from './instancedGrass';
import { applyOutdoorAtmosphere, createAtmosphereState, resolveAtmosphere } from './atmosphere';
import { setColorGrade } from './postEffects';
import { createSkyAtmosphere } from './skyAtmosphere';
import { DistanceCuller } from './world/distanceCuller';
import { createFloraImpostors } from './world/floraImpostors';
import { createCloudSea, type CloudPuff } from './world/cloudSea';
import {
  applySlopeTerrainShader,
  createContactShadowMesh,
  createSoftParticleTexture,
  sharedStyleUniforms,
} from './stylizedShaders';
import { createAnimatedLiquidMaterial } from './waterShader';
import {
  AltarInstance,
  ChestInstance,
  DestructibleInstance,
  GraphicsQualityPreset,
  HazardInstance,
  ShrineInstance,
  TimeOfDayMode,
  TorchLightInstance,
  WaypointInstance,
  WeatherParticleSystem,
  WorldBuildResult,
  ZonePortalInstance,
} from './worldTypes';

function getRegionFlora(regionId: OpenWorldRegionId): {
  trees: NatureModelKey[];
  studioTrees: SceneryModelKey[];
  studioAccents: SceneryModelKey[];
  studioRocks: SceneryModelKey[];
  rocks: NatureModelKey[];
  hasFlowers: boolean;
  sakuraChance: number;
} {
  switch (regionId) {
    case 'sanctuary':
      return {
        trees: ['Bamboo_1', 'Bamboo_2'],
        studioTrees: ['PhFirTree', 'PhForestTree'],
        studioAccents: ['PhFern', 'PhShrub02', 'PhShrub03', 'PhMoss', 'PhStump'],
        studioRocks: ['PhRockMoss01', 'PhRockMoss02'],
        rocks: ['Rock_Moss_1', 'Rock_Moss_3'],
        hasFlowers: true,
        sakuraChance: 0.14,
      };
    case 'bamboo_forest':
      return {
        trees: ['Bamboo_1', 'Bamboo_2', 'Bamboo_3'],
        studioTrees: ['PhFirTree', 'PhForestTree'],
        studioAccents: ['PhFern', 'PhShrub02', 'PhShrub04', 'PhMoss', 'PhDeadTrunk', 'PhStump'],
        studioRocks: ['PhRockMoss01', 'PhRockMoss02'],
        rocks: ['Rock_Moss_1', 'Rock_Moss_3'],
        hasFlowers: true,
        sakuraChance: 0,
      };
    case 'peach_valley':
      return {
        trees: ['Willow_Autumn_1'],
        studioTrees: ['PhForestTree', 'PhFirTree'],
        studioAccents: ['PhFern', 'PhShrub02', 'PhShrub03', 'PhShrubSorrel', 'PhMoss'],
        studioRocks: ['PhRockMoss01', 'PhRockMoss02'],
        rocks: ['Rock_Moss_1', 'Rock_3'],
        hasFlowers: true,
        sakuraChance: 0.34,
      };
    case 'snow_peaks':
      return {
        trees: ['PineTree_Snow_1'],
        studioTrees: ['PhFirTree'],
        studioAccents: ['CrystalCluster'],
        studioRocks: ['PhRock07', 'PhRock09'],
        rocks: ['Rock_Snow_1', 'Rock_3'],
        hasFlowers: false,
        sakuraChance: 0,
      };
    case 'volcanic_basin':
      return {
        trees: ['CommonTree_Dead_1'],
        studioTrees: ['PhQuiverTree'],
        studioAccents: ['PhDeadTrunk', 'CrystalCluster'],
        studioRocks: ['PhRock07', 'PhRock09'],
        rocks: ['Rock_1', 'Rock_3'],
        hasFlowers: false,
        sakuraChance: 0,
      };
    case 'thunder_ruins':
      return {
        trees: ['CommonTree_Dead_1'],
        studioTrees: ['PhFirTree', 'PhQuiverTree'],
        studioAccents: ['PhFern', 'PhDeadTrunk', 'PhStump', 'CrystalCluster'],
        studioRocks: ['PhRockMoss01', 'PhRock07'],
        rocks: ['Rock_1', 'Rock_3', 'Rock_Moss_1'],
        hasFlowers: false,
        sakuraChance: 0,
      };
  }
}

/** Bank heights around the water plane (-4 m..+4 m in the red channel), used for shoreline foam. */
function createShoreMap(getGroundHeight: (x: number, z: number) => number, worldSize: number): THREE.DataTexture {
  const res = 512;
  const data = new Uint8Array(res * res);
  for (let j = 0; j < res; j++) {
    for (let i = 0; i < res; i++) {
      const h = getGroundHeight(((i + 0.5) / res - 0.5) * worldSize, ((j + 0.5) / res - 0.5) * worldSize) - WATER_LEVEL;
      data[j * res + i] = THREE.MathUtils.clamp(Math.round((h / 8 + 0.5) * 255), 0, 255);
    }
  }
  const map = new THREE.DataTexture(data, res, res, THREE.RedFormat);
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

/**
 * Builds one 1,600m x 1,600m dedicated Open Zone featuring:
 * - 210x210 PBR-textured ridged mountain & canyon terrain (Diffuse + Normal + Roughness)
 * - 4 Scenic Mountain Plateaus with Asian Pavilions, Shrines & Unlockable Waypoints
 * - 4 Walkable Floating Sky Islands (Tiên Đảo Lơ Lửng!) reachable via Qinggong Flight
 * - 8x8 Spatial-Chunk-Culled 1,300+ Trees, Bamboos, Sakura & Boulders for locked 60 FPS!
 * - Following 2048x2048 Directional Sun Shadow Frustum tracking the player across the 1.6 km world!
 */
export function buildOpenZone(
  scene: THREE.Scene,
  assets: AssetLibrary,
  blueprint: OpenZoneBlueprint,
  unlockedWaypointIds: ReadonlySet<string>,
  renderer?: THREE.WebGLRenderer
): WorldBuildResult {
  const zone = blueprint.zone;
  const zoneId = blueprint.zoneId;
  const colliders: BoxCollider2D[] = blueprint.colliders;
  const getGroundHeight = (x: number, z: number) => getZoneTerrainHeight(zoneId, x, z);
  const getWalkableHeight = (x: number, z: number, currentY: number) => {
    const baseH = getWalkableSurfaceHeight(zoneId, x, z, currentY, blueprint.floatingIslands);
    return getSolidColliderSurfaceHeight(x, z, currentY, colliders, baseH);
  };

  // Protected clear points (player spawn, elders, portal centers, waypoints) so no stray rock/tree collider traps the hero!
  const clearPoints: Array<{ x: number; z: number; r: number }> = [
    { x: blueprint.playerSpawn.x, z: blueprint.playerSpawn.z, r: 3.4 },
    ...blueprint.elders.map((e) => ({ x: e.x, z: e.z, r: 2.8 })),
    ...getZoneNpcs(blueprint.zoneId).map((n) => ({ x: n.x, z: n.z, r: 2.4 })),
    ...(blueprint.dungeonPortalPos ? [{ x: blueprint.dungeonPortalPos.x, z: blueprint.dungeonPortalPos.z, r: 3.2 }] : []),
    ...blueprint.portals.map((p) => ({ x: p.x, z: p.z, r: 3.8 })),
  ];
  const overlapsClearPoint = (cx: number, cz: number, halfX: number, halfZ: number): boolean => {
    for (let i = 0; i < clearPoints.length; i++) {
      const cp = clearPoints[i];
      if (Math.abs(cx - cp.x) < halfX + cp.r && Math.abs(cz - cp.z) < halfZ + cp.r) return true;
    }
    return false;
  };

  const addBoxCollider = (
    id: string,
    cx: number,
    cz: number,
    halfX: number,
    halfZ: number,
    minY: number,
    maxY: number,
    opts?: { walkableTop?: boolean; ignoreCamera?: boolean; skipClearCheck?: boolean }
  ): BoxCollider2D | null => {
    const hx = Math.max(0.22, halfX);
    const hz = Math.max(0.22, halfZ);
    if (!opts?.skipClearCheck && overlapsClearPoint(cx, cz, hx, hz)) return null;
    const col: BoxCollider2D = {
      id,
      minX: cx - hx,
      maxX: cx + hx,
      minZ: cz - hz,
      maxZ: cz + hz,
      minY,
      maxY,
      active: true,
      walkableTop: opts?.walkableTop,
      ignoreCamera: opts?.ignoreCamera,
    };
    colliders.push(col);
    return col;
  };

  const tmpMeshBox = new THREE.Box3();
  const tmpMeshSize = new THREE.Vector3();
  const tmpMeshCenter = new THREE.Vector3();
  const addMeshCollider = (
    obj: THREE.Object3D,
    id: string,
    insetXZ = 0.8,
    opts?: { walkableTop?: boolean; ignoreCamera?: boolean; maxHalf?: number; topScale?: number; skipClearCheck?: boolean }
  ): BoxCollider2D | null => {
    let rootObj: THREE.Object3D = obj;
    while (rootObj.parent) rootObj = rootObj.parent;
    rootObj.updateMatrixWorld(true);
    tmpMeshBox.setFromObject(obj);
    if (tmpMeshBox.isEmpty()) return null;
    tmpMeshBox.getSize(tmpMeshSize);
    tmpMeshBox.getCenter(tmpMeshCenter);
    const maxH = opts?.maxHalf ?? 14;
    const hx = Math.min(maxH, Math.max(0.32, tmpMeshSize.x * 0.5 * insetXZ));
    const hz = Math.min(maxH, Math.max(0.32, tmpMeshSize.z * 0.5 * insetXZ));
    const topY = tmpMeshBox.min.y + tmpMeshSize.y * (opts?.topScale ?? 0.92);
    return addBoxCollider(id, tmpMeshCenter.x, tmpMeshCenter.z, hx, hz, tmpMeshBox.min.y - 0.5, topY, opts);
  };

  const addGatePillarCollidersFromMesh = (
    obj: THREE.Object3D,
    idPrefix: string,
    cx: number,
    cz: number,
    rotY: number,
    spanRatio = 0.36
  ): void => {
    const savedRotY = obj.rotation.y;
    obj.rotation.y = 0;
    let rootObj: THREE.Object3D = obj;
    while (rootObj.parent) rootObj = rootObj.parent;
    rootObj.updateMatrixWorld(true);
    tmpMeshBox.setFromObject(obj);
    obj.rotation.y = savedRotY;
    rootObj.updateMatrixWorld(true);
    if (tmpMeshBox.isEmpty()) return;
    tmpMeshBox.getSize(tmpMeshSize);
    const spanAxisX = tmpMeshSize.x >= tmpMeshSize.z;
    const span = spanAxisX ? tmpMeshSize.x : tmpMeshSize.z;
    const halfSpan = Math.max(1.4, span * spanRatio);
    const pillarHalf = Math.min(1.25, Math.max(0.55, span * 0.095));
    const minY = tmpMeshBox.min.y - 0.5;
    const maxY = tmpMeshBox.max.y;
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    for (const side of [-1, 1]) {
      const lx = spanAxisX ? halfSpan * side : 0;
      const lz = spanAxisX ? 0 : halfSpan * side;
      const px = cx + lx * cos + lz * sin;
      const pz = cz - lx * sin + lz * cos;
      addBoxCollider(`${idPrefix}-p${side > 0 ? 'r' : 'l'}`, px, pz, pillarHalf, pillarHalf, minY, maxY, {
        skipClearCheck: true,
      });
    }
    // Overhead beam/lintel collider so flying heroes cannot clip through the top crossbar either
    const beamMinY = tmpMeshBox.min.y + tmpMeshSize.y * 0.72;
    const cRot = Math.abs(cos);
    const sRot = Math.abs(sin);
    const beamHalfX = Math.max(0.5, (tmpMeshSize.x * cRot + tmpMeshSize.z * sRot) * 0.45);
    const beamHalfZ = Math.max(0.5, (tmpMeshSize.x * sRot + tmpMeshSize.z * cRot) * 0.45);
    addBoxCollider(`${idPrefix}-lintel`, cx, cz, beamHalfX, beamHalfZ, beamMinY, maxY, {
      walkableTop: true,
      skipClearCheck: true,
    });
  };

  const worldGroup = new THREE.Group();
  worldGroup.name = `OpenZone_${zoneId}`;
  scene.add(worldGroup);

  const rng = mulberry32(blueprint.seed + 531);
  const occluderObjects: THREE.Object3D[] = [];
  const chests: ChestInstance[] = [];
  const waypoints: WaypointInstance[] = [];
  const zonePortals: ZonePortalInstance[] = [];
  const shrines: ShrineInstance[] = [];
  const altars: AltarInstance[] = [];
  const hazards: HazardInstance[] = [];
  const destructibles: DestructibleInstance[] = [];
  const torches: TorchLightInstance[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const palette = zone.palette;
  const atmo = resolveAtmosphere(palette, 'day', 0, createAtmosphereState());
  const atmoTarget = createAtmosphereState();
  const fog = new THREE.FogExp2(palette.sky.horizon, palette.fogDensity);
  setColorGrade(palette.grade);
  Object.assign(sharedStyleUniforms.uFoliageTint.value, new THREE.Color(palette.foliage.tint));
  sharedStyleUniforms.uFoliageTintAmount.value = palette.foliage.tintAmount;
  scene.fog = fog;
  if (!(scene.background instanceof THREE.Texture)) {
    scene.background = new THREE.Color(palette.sky.zenith);
  }

  const hemi = new THREE.HemisphereLight(palette.light.ambientSky, palette.light.ambientGround, 0.52);
  worldGroup.add(hemi);

  // Cinematic Golden-Afternoon Sun + a tight ±20 m shadow box (2 cm per texel, enough for legs and blades)
  const sunLight = new THREE.DirectionalLight(palette.light.sun, palette.light.sunIntensity);
  const sunOffset = new THREE.Vector3(86, 62, 54);
  sunLight.position.copy(sunOffset);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 260;
  const sSpan = 20;
  sunLight.shadow.camera.left = -sSpan;
  sunLight.shadow.camera.right = sSpan;
  sunLight.shadow.camera.top = sSpan;
  sunLight.shadow.camera.bottom = -sSpan;
  sunLight.shadow.bias = -0.00028;
  sunLight.shadow.normalBias = 0.032;
  worldGroup.add(sunLight);
  worldGroup.add(sunLight.target);

  const statics = new StaticBatcher();
  // Warm Asian Lantern helper
  const lanternBulbGeo = new THREE.SphereGeometry(0.24, 10, 8);
  const lanternBulbMat = new THREE.MeshBasicMaterial({ color: 0xffd180 });
  disposables.push(lanternBulbGeo, lanternBulbMat);

  let lanternIdx = 0;
  const placeLantern = (x: number, z: number, withLight: boolean, variant: 'OutterLamp' | 'Lamp01' = 'OutterLamp') => {
    const ly = getGroundHeight(x, z);
    // Never place lanterns underwater inside rivers or ponds!
    if (zone.liquidStyle !== 'none' && ly < WATER_LEVEL + 0.45) return;
    const model = assets.cloneScenery(variant, variant === 'OutterLamp' ? 4.0 : 3.4, true);
    if (model) {
      model.position.set(x, ly, z);
      worldGroup.add(model);
      addMeshCollider(model, `lantern-${lanternIdx++}`, 0.78, {
        walkableTop: true,
        ignoreCamera: true,
        maxHalf: 1.4,
      });
      statics.add(model);
    }
    const flame = new THREE.Mesh(lanternBulbGeo, lanternBulbMat);
    flame.position.set(x, ly + (variant === 'OutterLamp' ? 3.2 : 2.65), z);
    worldGroup.add(flame);

    if (withLight) {
      torches.push({
        flame,
        position: flame.position.clone(),
        baseIntensity: 3.2,
        phase: rng() * Math.PI * 2,
        color: 0xffa94d,
      });
    }
  };

  // =========================================================================
  // 1. MASSIVE 2,000m x 2,000m PBR HEIGHTFIELD TERRAIN (184x184 single draw-call)
  // =========================================================================
  const terrainSize = OPEN_ZONE_HALF_SIZE * 2; // 2,000m
  const segs = 184;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);

  const pbrKey = getZoneTerrainPbrKey(zoneId);
  const pbrSet = assets.getTerrainPbrSet(pbrKey);
  const hasPbr = Boolean(pbrSet);

  // Tile PBR textures densely enough for crisp grass/snow/rock micro-detail across 2,000m!
  if (pbrSet) {
    for (const tex of [pbrSet.map, pbrSet.normalMap, pbrSet.roughnessMap]) {
      tex.repeat.set(160, 160);
    }
  }

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  /** Height of the drawn terrain triangles, which are ~11 m wide and differ from the height function. */
  const terrainMeshHeight = (x: number, z: number): number => {
    const gx = THREE.MathUtils.clamp(((x + terrainSize / 2) / terrainSize) * segs, 0, segs - 0.001);
    const gz = THREE.MathUtils.clamp(((z + terrainSize / 2) / terrainSize) * segs, 0, segs - 0.001);
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const fx = gx - ix;
    const fz = gz - iz;
    const h = (cx: number, cz: number): number => posAttr.getY(cz * (segs + 1) + cx);
    const near = h(ix + 1, iz);
    const far = h(ix, iz + 1);
    return fx + fz <= 1
      ? h(ix, iz) + (near - h(ix, iz)) * fx + (far - h(ix, iz)) * fz
      : h(ix + 1, iz + 1) + (far - h(ix + 1, iz + 1)) * (1 - fx) + (near - h(ix + 1, iz + 1)) * (1 - fz);
  };
  const colors = new Float32Array(posAttr.count * 3);

  const baseCol = hasPbr
    ? new THREE.Color(palette.terrain.ground).lerp(new THREE.Color(0xffffff), zoneId === 'snow_peaks' ? 0.88 : 0.78)
    : new THREE.Color(palette.terrain.ground);
  const accentCol = hasPbr
    ? new THREE.Color(palette.terrain.accent).lerp(new THREE.Color(0xffffff), 0.62)
    : new THREE.Color(palette.terrain.accent);
  const peakSnowCol = new THREE.Color(palette.terrain.peak);
  const roadCol = new THREE.Color(palette.terrain.road);
  const bedCol = new THREE.Color(palette.terrain.riverbed);
  const tmpCol = new THREE.Color();

  const trails = createTrailNetwork(
    blueprint.portals.map((p) => [[0, 0], [p.x, p.z]] as const),
    blueprint.paths,
    terrainSize
  );
  const isOnCompassRoad = trails.strength;
  disposables.push(trails.mask);

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const vy = getGroundHeight(vx, vz);
    posAttr.setY(i, vy);

    const dist = Math.hypot(vx, vz);
    const micro = Math.sin(vx * 0.08) * Math.cos(vz * 0.08) * 0.05;
    tmpCol.copy(baseCol);

    // Rich elevation strata: green valleys -> rocky cliffs -> misty/snowy alpine ridges!
    if (vy > 6) {
      const rockF = THREE.MathUtils.clamp((vy - 6) / 18, 0, 0.72);
      tmpCol.lerp(accentCol, rockF);
    }
    if (vy > 26) {
      const peakF = THREE.MathUtils.clamp((vy - 26) / 22, 0, 0.65);
      tmpCol.lerp(peakSnowCol, peakF);
    }

    if (dist < 32) {
      const plazaF = 1 - Math.max(0, (dist - 18) / 14);
      tmpCol.lerp(roadCol, plazaF * 0.42);
    }

    const rDist = getZoneRiverDistance(zoneId, vx, vz);
    if (rDist < 24 && dist > 42) {
      const rf = Math.max(0, 1 - rDist / 24);
      tmpCol.lerp(bedCol, rf * 0.68);
    }

    if (dist > OPEN_ZONE_PLAYABLE_RADIUS - 22) {
      tmpCol.lerp(accentCol, Math.min(0.7, (dist - (OPEN_ZONE_PLAYABLE_RADIUS - 22)) / 50));
    }

    colors[i * 3] = Math.min(1, Math.max(0, tmpCol.r + micro));
    colors[i * 3 + 1] = Math.min(1, Math.max(0, tmpCol.g + micro));
    colors[i * 3 + 2] = Math.min(1, Math.max(0, tmpCol.b + micro));
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: pbrSet?.map ?? null,
    normalMap: pbrSet?.normalMap ?? null,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: pbrSet?.roughnessMap ?? null,
    roughness: 0.92,
    metalness: 0.02,
  });
  // Slope-aware Anti-Tiling Stratified Terrain Shader!
  applySlopeTerrainShader(terrainMat, {
    cliffHex: palette.terrain.cliff,
    meadowHex: palette.terrain.meadow,
    shoreHex: palette.terrain.shore,
    peakHex: palette.terrain.peak,
    waterLevel: WATER_LEVEL,
    hasWater: zone.liquidStyle !== 'none',
    trail: { mask: trails.mask, colorHex: roadCol.getHex(), worldSize: terrainSize },
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  worldGroup.add(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // =========================================================================
  // 1B. Instanced wind-swaying grass meadow (1 draw call)
  // =========================================================================
  const grassField = createInstancedGrassField({
    zoneId,
    hasWater: zone.liquidStyle !== 'none',
    getGroundHeight,
    isBlockedForGrass: (gx, gz) => {
      if (Math.hypot(gx, gz) < 23) return true; // Keep central stone plaza clean
      if (isOnCompassRoad(gx, gz) > 0.28) return true; // Keep compass roads clean
      if (zone.liquidStyle !== 'none' && getZoneRiverDistance(zoneId, gx, gz) < 16) return true;
      return false;
    },
  });
  worldGroup.add(grassField.mesh);
  disposables.push(grassField);

  // =========================================================================
  // 1C. PAINTED SKY CLOUD DOME, CELESTIAL SUN/MOON HALO & SPIRIT MOTES
  // =========================================================================
  const skyAtmosphere = createSkyAtmosphere(palette.particle);
  worldGroup.add(skyAtmosphere.group);
  disposables.push(skyAtmosphere);

  // =========================================================================
  // 2. ANIMATED GLSL LIQUID SHADER (1,500m River Canyon / Alpine Lake / Magma)
  // =========================================================================
  let liquidMesh: THREE.Mesh | null = null;
  let liquidUpdater: ((elapsed: number, sunDir?: THREE.Vector3) => void) | null = null;
  let aquaticFish: AquaticLifeSystem | null = null;
  if (zone.liquidStyle !== 'none') {
    const waterGeo = new THREE.PlaneGeometry(terrainSize * 0.96, terrainSize * 0.96, 64, 64);
    waterGeo.rotateX(-Math.PI / 2);
    const shoreMap = zone.liquidStyle === 'water' ? createShoreMap(getGroundHeight, terrainSize) : null;
    if (shoreMap) disposables.push(shoreMap);
    const liquid = createAnimatedLiquidMaterial(zone.liquidStyle, shoreMap ? { map: shoreMap, worldSize: terrainSize } : undefined);
    const waterMesh = new THREE.Mesh(waterGeo, liquid.material);
    waterMesh.position.y = WATER_LEVEL;
    worldGroup.add(waterMesh);
    liquidMesh = waterMesh;
    liquidUpdater = liquid.update;
    disposables.push(waterGeo, liquid.material);

    if (zone.liquidStyle === 'water') {
      aquaticFish = createAquaticFishSchools({
        seed: blueprint.seed,
        bridges: blueprint.bridges,
        getGroundHeight,
        waterLevel: WATER_LEVEL,
        targetCount: 58,
      });
      worldGroup.add(aquaticFish.group);
      disposables.push(aquaticFish);
    }
  }

  // 4 Grand Lantern-Lit Bridges spanning the sweeping canyon rivers
  const cobblePbr = assets.getTerrainPbrSet('cobblestone_pavement');
  const bridgeDeckMat = new THREE.MeshStandardMaterial({
    color: zone.liquidStyle === 'lava' ? 0x6b5b54 : 0xd6c3a5,
    map: cobblePbr?.map ?? null,
    normalMap: cobblePbr?.normalMap ?? null,
    roughnessMap: cobblePbr?.roughnessMap ?? null,
    roughness: 0.82,
  });
  const bridgeRailMat = new THREE.MeshStandardMaterial({
    color: zone.liquidStyle === 'lava' ? 0x7c2d12 : 0x991b1b,
    roughness: 0.55,
    metalness: 0.12,
  });
  const goldCapMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.32,
    metalness: 0.72,
  });
  disposables.push(bridgeDeckMat, bridgeRailMat, goldCapMat);

  for (const br of blueprint.bridges) {
    const bg = new THREE.Group();
    bg.position.set(br.x, 0.75, br.z);
    bg.rotation.y = br.rotY;

    const deckGeo = new THREE.BoxGeometry(br.length, 0.4, br.width);
    const deck = new THREE.Mesh(deckGeo, bridgeDeckMat);
    deck.receiveShadow = true;
    deck.castShadow = true;
    bg.add(deck);
    disposables.push(deckGeo);

    for (const side of [-1, 1]) {
      const railGeo = new THREE.BoxGeometry(br.length, 0.18, 0.22);
      const rail = new THREE.Mesh(railGeo, bridgeRailMat);
      rail.position.set(0, 1.0, side * (br.width * 0.46));
      bg.add(rail);
      disposables.push(railGeo);

      for (let p = -br.length * 0.46; p <= br.length * 0.47; p += br.length * 0.23) {
        const postGeo = new THREE.BoxGeometry(0.32, 1.25, 0.32);
        const post = new THREE.Mesh(postGeo, bridgeRailMat);
        post.position.set(p, 0.54, side * (br.width * 0.46));
        bg.add(post);

        const capGeo = new THREE.SphereGeometry(0.2, 8, 6);
        const cap = new THREE.Mesh(capGeo, goldCapMat);
        cap.position.set(p, 1.24, side * (br.width * 0.46));
        bg.add(cap);
        disposables.push(postGeo, capGeo);
      }
    }
    worldGroup.add(bg);

    // Solid side railings along each bridge so the player doesn't walk straight through the red rails!
    const bCosR = Math.cos(br.rotY);
    const bSinR = Math.sin(br.rotY);
    const railSteps = Math.max(4, Math.round(br.length / 4.2));
    for (const side of [-1, 1]) {
      const localZ = side * (br.width * 0.48);
      for (let s = 0; s < railSteps; s++) {
        const localX = -br.length * 0.46 + ((s + 0.5) / railSteps) * (br.length * 0.92);
        const rx = br.x + localX * bCosR + localZ * bSinR;
        const rz = br.z - localX * bSinR + localZ * bCosR;
        addBoxCollider(`${br.id}-rail-${side > 0 ? 'a' : 'b'}-${s}`, rx, rz, 0.45, 0.45, 0.2, 2.1, {
          ignoreCamera: true,
          skipClearCheck: true,
        });
      }
    }

    const bCos = Math.cos(br.rotY);
    const bSin = Math.sin(br.rotY);
    const lx1 = -br.length * 0.54;
    const lz1 = br.width * 0.58;
    placeLantern(br.x + lx1 * bCos - lz1 * bSin, br.z + lx1 * bSin + lz1 * bCos, true, 'Lamp01');
    placeLantern(br.x - lx1 * bCos + lz1 * bSin, br.z - lx1 * bSin - lz1 * bCos, true, 'Lamp01');
  }

  // 3. WALKABLE MULTI-TIER FLOATING SKY ISLANDS (2K Photogrammetry Mossy Rock PBR + Real Cliff Skirts!)
  const mossyRockPbr = assets.getTerrainPbrSet('mossy_rock') ?? cobblePbr;
  const stoneTilesPbr = assets.getTerrainPbrSet('stone_tiles_02') ?? cobblePbr;
  const skyRockMat = new THREE.MeshStandardMaterial({
    color: palette.terrain.accent,
    map: mossyRockPbr?.map ?? null,
    normalMap: mossyRockPbr?.normalMap ?? null,
    normalScale: new THREE.Vector2(1.3, 1.3),
    roughnessMap: mossyRockPbr?.roughnessMap ?? null,
    roughness: 0.90,
    metalness: 0.04,
  });
  const skyTopMat = new THREE.MeshStandardMaterial({
    color: palette.terrain.ground,
    map: pbrSet?.map ?? null,
    normalMap: pbrSet?.normalMap ?? null,
    roughnessMap: pbrSet?.roughnessMap ?? null,
    roughness: 0.88,
  });
  const waterfallMat = new THREE.MeshBasicMaterial({
    color: zone.liquidStyle === 'lava' ? 0xf97316 : zone.liquidStyle === 'ice' ? 0xe0f2fe : 0x67e8f9,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  disposables.push(skyRockMat, skyTopMat, waterfallMat);

  for (let i = 0; i < blueprint.floatingIslands.length; i++) {
    const isl = blueprint.floatingIslands[i];
    const ig = new THREE.Group();
    ig.position.set(isl.x, isl.y, isl.z);

    // Tapered floating crag rock core + Photogrammetry cliff skirts around rim
    const cragGeo = new THREE.ConeGeometry(isl.radius * 0.92, isl.radius * 1.05, 11);
    cragGeo.rotateX(Math.PI);
    const crag = new THREE.Mesh(cragGeo, skyRockMat);
    crag.position.y = -isl.radius * 0.55 - 0.35;
    crag.castShadow = true;
    ig.add(crag);

    const islandRocks = getRegionFlora(zoneId).studioRocks;
    for (let r = 0; r < 6; r++) {
      const ra = (r / 6) * Math.PI * 2 + i * 0.4;
      const cliffRock = assets.cloneScenery(islandRocks[r % islandRocks.length], isl.radius * 0.44, false);
      if (cliffRock) {
        cliffRock.position.set(Math.cos(ra) * isl.radius * 0.68, -isl.radius * 0.36, Math.sin(ra) * isl.radius * 0.68);
        cliffRock.rotation.set(0.22, ra, 0.14);
        ig.add(cliffRock);
        statics.add(cliffRock);
      }
    }

    // Walkable lush meadow top disk
    const topGeo = new THREE.CylinderGeometry(isl.radius * 0.98, isl.radius * 0.92, 0.8, 18);
    const top = new THREE.Mesh(topGeo, skyTopMat);
    top.position.y = -0.4;
    top.receiveShadow = true;
    ig.add(top);

    // Subtle carved stone rim ring under floating island (replaces flat bright neon ring)
    const runeGeo = new THREE.RingGeometry(isl.radius * 0.72, isl.radius * 0.80, 32);
    const runeMat = new THREE.MeshBasicMaterial({
      color: zone.liquidStyle === 'lava' ? 0xd97706 : 0x7dd3fc,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    const rune = new THREE.Mesh(runeGeo, runeMat);
    rune.rotation.x = -Math.PI / 2;
    rune.position.y = -isl.radius * 0.44;
    ig.add(rune);

    // Shimmering vertical Spirit Waterfall ribbon cascading off the edge of the sky island!
    const fallGeo = new THREE.PlaneGeometry(3.2, isl.y * 0.68);
    const fallMesh = new THREE.Mesh(fallGeo, waterfallMat);
    fallMesh.position.set(isl.radius * 0.95, -isl.y * 0.34, 0);
    fallMesh.rotation.y = Math.PI * 0.5;
    ig.add(fallMesh);

    // Regional landmark atop each Floating Sky Island (3D Y-bounded so ground below is unaffected!)
    const skyShrine = assets.cloneScenery('Shrine', 4.5, true);
    if (skyShrine) {
      skyShrine.position.set(0, 0, -isl.radius * 0.42);
      ig.add(skyShrine);
      addBoxCollider(`sky-shrine-${i}`, isl.x, isl.z - isl.radius * 0.42, 1.25, 1.25, isl.y - 0.5, isl.y + 4.4, {
        walkableTop: true,
        skipClearCheck: true,
      });
    }
    const skyTreeKey: SceneryModelKey =
      zoneId === 'volcanic_basin'
        ? 'PhQuiverTree'
        : zoneId === 'snow_peaks' || zoneId === 'thunder_ruins'
          ? 'PhFirTree'
          : 'PhForestTree';
    const skyTree =
      assets.cloneScenery(skyTreeKey, 8.8, true) ??
      assets.cloneNature('PineTree_1', true);
    skyTree.position.set(isl.radius * 0.38, -0.1, isl.radius * 0.25);
    ig.add(skyTree);
    statics.add(skyTree);
    addBoxCollider(
      `sky-tree-${i}`,
      isl.x + isl.radius * 0.38,
      isl.z + isl.radius * 0.25,
      0.72,
      0.72,
      isl.y - 0.5,
      isl.y + 8.5,
      { ignoreCamera: true, skipClearCheck: true }
    );

    worldGroup.add(ig);
    // Solid underside crag body so flying heroes cannot clip through floating sky islands from below
    addBoxCollider(
      `sky-body-${i}`,
      isl.x,
      isl.z,
      isl.radius * 0.72,
      isl.radius * 0.72,
      isl.y - isl.radius * 0.95,
      isl.y - 0.25,
      { skipClearCheck: true }
    );
    disposables.push(cragGeo, topGeo, runeGeo, runeMat, fallGeo);
  }

  // =========================================================================
  // 4. CENTER SAFE CAMP / SANCTUARY + BOSS SANCTUM + 4 REGIONAL PLATEAUS
  // =========================================================================
  const centerY = getGroundHeight(0, 0);

  if (zoneId === 'sanctuary') {
    const plazaGeo = new THREE.CircleGeometry(24, 48);
    plazaGeo.rotateX(-Math.PI / 2);
    const plazaMap = stoneTilesPbr?.map ? stoneTilesPbr.map.clone() : null;
    const plazaNorm = stoneTilesPbr?.normalMap ? stoneTilesPbr.normalMap.clone() : null;
    const plazaRough = stoneTilesPbr?.roughnessMap ? stoneTilesPbr.roughnessMap.clone() : null;
    for (const t of [plazaMap, plazaNorm, plazaRough]) {
      if (t) {
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(14, 14);
        t.needsUpdate = true;
        disposables.push(t);
      }
    }
    const plazaMat = new THREE.MeshStandardMaterial({
      color: 0xd8d2c6,
      map: plazaMap,
      normalMap: plazaNorm,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: plazaRough,
      roughness: 0.80,
      metalness: 0.05,
    });
    const plazaMesh = new THREE.Mesh(plazaGeo, plazaMat);
    plazaMesh.position.set(0, centerY + 0.04, 0);
    plazaMesh.receiveShadow = true;
    worldGroup.add(plazaMesh);
    disposables.push(plazaGeo, plazaMat);

    // Carved ancient stone curb bordering the Sanctuary courtyard (replaces flat neon cyan RingGeometry!)
    const plazaRingGeo = new THREE.RingGeometry(22.4, 24.1, 64);
    const plazaRingMat = new THREE.MeshStandardMaterial({
      color: 0x6b665d,
      map: plazaMap,
      normalMap: plazaNorm,
      roughness: 0.84,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const plazaRing = new THREE.Mesh(plazaRingGeo, plazaRingMat);
    plazaRing.rotation.x = -Math.PI / 2;
    plazaRing.position.set(0, centerY + 0.075, 0);
    plazaRing.receiveShadow = true;
    worldGroup.add(plazaRing);
    disposables.push(plazaRingGeo, plazaRingMat);

    const bellPavilion = assets.cloneScenery('BellStructure', 11.2, true);
    if (bellPavilion) {
      bellPavilion.position.set(-16, getGroundHeight(-16, -14), -14);
      bellPavilion.rotation.y = Math.PI * 0.22;
      worldGroup.add(bellPavilion);
      occluderObjects.push(bellPavilion);
      addGatePillarCollidersFromMesh(bellPavilion, 'sanc-bell', -16, -14, Math.PI * 0.22, 0.35);
    }

    const dragonStatue = assets.cloneScenery('Dragon', 6.8, true);
    if (dragonStatue) {
      const dy = getGroundHeight(16, -14);
      const plinthGeo = new THREE.CylinderGeometry(4.4, 5.2, 2.6, 8);
      const plinthMat = new THREE.MeshStandardMaterial({ color: 0x9a9384, map: stoneTilesPbr?.map ?? null, roughness: 0.85 });
      const plinth = new THREE.Mesh(plinthGeo, plinthMat);
      plinth.position.set(16, dy + 0.9, -14);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      worldGroup.add(plinth);
      disposables.push(plinthGeo, plinthMat);
      addBoxCollider('sanc-dragon-plinth', 16, -14, 3.9, 3.9, dy - 0.5, dy + 2.2, { walkableTop: true, skipClearCheck: true });
      dragonStatue.position.set(16, dy + 2.2, -14);
      dragonStatue.rotation.y = -Math.PI * 0.22;
      worldGroup.add(dragonStatue);
      occluderObjects.push(dragonStatue);
      addMeshCollider(dragonStatue, 'sanc-dragon', 0.72, { walkableTop: true, skipClearCheck: true });
    }

    const gazebo = assets.cloneNature('Gazebo', true);
    gazebo.scale.setScalar(1.6);
    gazebo.position.set(0, centerY, -2.5);
    worldGroup.add(gazebo);
    occluderObjects.push(gazebo);
    addMeshCollider(gazebo, 'sanc-gazebo', 0.88, { walkableTop: true, ignoreCamera: true, skipClearCheck: true });

    // Grand Arches aligned with Sanctuary's actual Compass Highways (East -> Bamboo Forest, North -> Peach Valley)
    for (const [arIdx, ar] of [
      { x: 28, z: 0, rotY: Math.PI / 2 },
      { x: 0, z: -29, rotY: 0 },
    ].entries()) {
      const arch = assets.cloneScenery('ArchBanner', 8.5, true);
      if (arch) {
        const ay = getGroundHeight(ar.x, ar.z);
        arch.position.set(ar.x, ay, ar.z);
        arch.rotation.y = ar.rotY;
        worldGroup.add(arch);
        occluderObjects.push(arch);
        addGatePillarCollidersFromMesh(arch, `sanc-arch-${arIdx}`, ar.x, ar.z, ar.rotY, 0.36);
      }
    }

    // Realistic Photogrammetry Sacred Grove ring around Sanctuary courtyard (Ancient Pines, Forest Trees, Mossy Boulders & Ferns!)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const sx = Math.cos(a) * 31.5;
      const sz = Math.sin(a) * 31.5;
      const treeKey: SceneryModelKey = i % 3 === 0 ? 'PhFirTree' : i % 3 === 1 ? 'PhForestTree' : 'Sakura';
      const treeH = treeKey === 'PhFirTree' ? 11.2 + rng() * 2.2 : treeKey === 'PhForestTree' ? 9.6 + rng() * 2.0 : 8.5 + rng() * 1.6;
      const tree = assets.cloneScenery(treeKey, treeH, true);
      if (tree) {
        const ty = getGroundHeight(sx, sz) - 0.15;
        tree.position.set(sx, ty, sz);
        tree.rotation.y = rng() * Math.PI * 2;
        worldGroup.add(tree);
        occluderObjects.push(tree);
        addBoxCollider(`sanc-grove-tree-${i}`, sx, sz, 0.78, 0.78, ty - 0.5, ty + treeH * 0.9, { ignoreCamera: true });
      }

      // Grounded photogrammetry mossy boulders, ferns & shrubs framing the courtyard curb
      const rx = Math.cos(a + 0.14) * 26.2;
      const rz = Math.sin(a + 0.14) * 26.2;
      const rockKey: SceneryModelKey = i % 2 === 0 ? 'PhRockMoss01' : 'PhRockMoss02';
      const rock = assets.cloneScenery(rockKey, 1.65 + rng() * 0.9, true);
      if (rock) {
        rock.position.set(rx, getGroundHeight(rx, rz) - 0.12, rz);
        rock.rotation.y = rng() * Math.PI * 2;
        worldGroup.add(rock);
        addMeshCollider(rock, `sanc-grove-rock-${i}`, 0.78, { walkableTop: true, topScale: 0.84 });
      }
      const fx = Math.cos(a - 0.13) * 25.4;
      const fz = Math.sin(a - 0.13) * 25.4;
      const foliageKey: SceneryModelKey = i % 2 === 0 ? 'PhFern' : 'PhShrub02';
      const foliage = assets.cloneScenery(foliageKey, foliageKey === 'PhFern' ? 1.15 : 1.75, false);
      if (foliage) {
        foliage.position.set(fx, getGroundHeight(fx, fz) - 0.05, fz);
        foliage.rotation.y = rng() * Math.PI * 2;
        worldGroup.add(foliage);
      }
      placeLantern(Math.cos(a) * 23, Math.sin(a) * 23, i % 2 === 0, 'OutterLamp');
    }

    // Photogrammetry carved stone fire pit by the Sanctuary entrance
    const firePit = assets.cloneScenery('PhFirePit', 0.92, true);
    if (firePit) {
      firePit.position.set(-10.5, getGroundHeight(-10.5, 14.5) - 0.02, 14.5);
      worldGroup.add(firePit);
      addMeshCollider(firePit, 'sanc-firepit', 0.82, { walkableTop: true, ignoreCamera: true, skipClearCheck: true });
    }
  } else {
    // Sub-Zone 1: Cozy Safe Camp Plaza around Central Spawn (NO boss ambushing spawn!)
    // The paving follows the ground; a flat disc was cut through by every bump.
    const campGeo = new THREE.RingGeometry(0.01, 18, 48, 14);
    campGeo.rotateX(-Math.PI / 2);
    const campPos = campGeo.attributes.position;
    for (let i = 0; i < campPos.count; i++) {
      const wx = campPos.getX(i);
      const wz = campPos.getZ(i) + 10;
      campPos.setY(i, Math.max(getGroundHeight(wx, wz), terrainMeshHeight(wx, wz)) + 0.05);
    }
    campGeo.computeVertexNormals();
    const campMat = new THREE.MeshStandardMaterial({
      color: zoneId === 'volcanic_basin' ? 0x6b4b3e : zoneId === 'snow_peaks' ? 0x8d9bab : 0xdccbb2,
      map: cobblePbr?.map ?? null,
      normalMap: cobblePbr?.normalMap ?? null,
      roughnessMap: cobblePbr?.roughnessMap ?? null,
      roughness: 0.86,
    });
    campMat.defines = { ...campMat.defines, NO_SNOW: '' }; // swept paving
    const campMesh = new THREE.Mesh(campGeo, campMat);
    campMesh.position.set(0, 0, 10);
    campMesh.receiveShadow = true;
    worldGroup.add(campMesh);
    disposables.push(campGeo, campMat);

    const campGazebo = assets.cloneNature('Gazebo', true);
    const campGy = getGroundHeight(0, 2);
    campGazebo.scale.setScalar(1.42);
    campGazebo.position.set(0, campGy, 2);
    worldGroup.add(campGazebo);
    occluderObjects.push(campGazebo);
    addMeshCollider(campGazebo, 'camp-gazebo', 0.88, { walkableTop: true, ignoreCamera: true, skipClearCheck: true });

    const campFire = assets.cloneNature('Bonfire_Lit', false);
    const campFy = getGroundHeight(5.5, 13);
    campFire.position.set(5.5, campFy, 13);
    worldGroup.add(campFire);
    addBoxCollider('camp-bonfire', 5.5, 13, 0.72, 0.72, campFy - 0.5, campFy + 1.1, { walkableTop: true, ignoreCamera: true });

    for (const [lx, lz] of [
      [-14, 22],
      [14, 22],
      [-14, -4],
      [14, -4],
    ]) {
      placeLantern(lx, lz, true, 'OutterLamp');
    }

    // Sub-Zone 3: Dedicated Dramatic World Boss Sanctum on its own Elevated Plateau!
    if (zone.bossPos) {
      const bx = zone.bossPos.x;
      const bz = zone.bossPos.z;
      const by = getGroundHeight(bx, bz);
      const arenaRingGeo = new THREE.RingGeometry(19.2, 20.6, 56);
      const arenaRingMat = new THREE.MeshStandardMaterial({
        color: 0x5c3636,
        map: cobblePbr?.map ?? null,
        normalMap: cobblePbr?.normalMap ?? null,
        roughness: 0.84,
        side: THREE.DoubleSide,
      });
      const arenaRing = new THREE.Mesh(arenaRingGeo, arenaRingMat);
      arenaRing.rotation.x = -Math.PI / 2;
      arenaRing.position.set(bx, by + 0.08, bz);
      arenaRing.receiveShadow = true;
      worldGroup.add(arenaRing);
      disposables.push(arenaRingGeo, arenaRingMat);

      const altarBoss = assets.cloneScenery('MainAltar', 7.8, true);
      if (altarBoss) {
        altarBoss.position.set(bx, getGroundHeight(bx, bz - 18), bz - 18);
        worldGroup.add(altarBoss);
        occluderObjects.push(altarBoss);
        addMeshCollider(altarBoss, 'boss-main-altar', 0.72, { walkableTop: true, skipClearCheck: true });
      }
      for (const [ox, oz] of [
        [-16, -12],
        [16, -12],
        [-16, 14],
        [16, 14],
      ]) {
        placeLantern(bx + ox, bz + oz, true, 'OutterLamp');
      }
    }
  }

  // Crown all 4 Unique Regional Mountain Plateaus with themed landmarks
  blueprint.plateaus.forEach((pl, idx) => {
    const py = getGroundHeight(pl.x, pl.z);
    const monument =
      assets.cloneScenery(pl.monument, pl.monument === 'BellStructure' ? 11.2 : 8.2, true) ??
      assets.cloneScenery('Shrine', 6.5, true);
    if (monument) {
      const my = getGroundHeight(pl.x + 18, pl.z - 14);
      monument.position.set(pl.x + 18, my, pl.z - 14);
      monument.rotation.y = -idx * 1.1;
      worldGroup.add(monument);
      occluderObjects.push(monument);
      if (pl.monument === 'ArchBanner' || pl.monument === 'BellStructure') {
        addGatePillarCollidersFromMesh(monument, `pl-gate-${idx}`, pl.x + 18, pl.z - 14, -idx * 1.1, 0.35);
      } else {
        addMeshCollider(monument, `pl-monument-${idx}`, 0.72, { walkableTop: true, skipClearCheck: true });
      }
    }
    placeLantern(pl.x - 8, pl.z - 8, true, 'OutterLamp');
    placeLantern(pl.x + 8, pl.z + 10, false, 'Lamp01');

    const cliffGazebo = assets.cloneNature('Gazebo', true);
    cliffGazebo.scale.setScalar(1.38);
    cliffGazebo.position.set(pl.x - 22, py, pl.z - 14);
    worldGroup.add(cliffGazebo);
    occluderObjects.push(cliffGazebo);
    addMeshCollider(cliffGazebo, `pl-gazebo-${idx}`, 0.88, { walkableTop: true, ignoreCamera: true, skipClearCheck: true });
  });

  const landmarkGlows: THREE.MeshBasicMaterial[] = [];
  for (const lm of blueprint.landmarks) {
    const built = buildLandmark(assets, lm.prefab);
    // Rest on the lowest ground under the footprint so nothing floats on a slope.
    let ly = getGroundHeight(lm.x, lm.z);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ly = Math.min(ly, getGroundHeight(lm.x + Math.cos(a) * 7, lm.z + Math.sin(a) * 7) + 1.2);
    }
    const rotY = lm.rotY ?? 0;
    built.root.position.set(lm.x, ly, lm.z);
    built.root.rotation.y = rotY;
    worldGroup.add(built.root);
    occluderObjects.push(built.root);
    if (built.glow) landmarkGlows.push(built.glow);
    disposables.push(built);
    built.solids.forEach((s, i) => {
      addBoxCollider(`${lm.id}-${i}`, lm.x + s.x, lm.z + s.z, s.halfX, s.halfZ, ly + s.minY, ly + s.maxY, {
        walkableTop: true,
        skipClearCheck: true,
      });
    });
  }

  // Regional Male & Female Elders (Sanctuary features BOTH Female Immortal & Male Hanfu Elder!)
  const elderInstances = blueprint.elders.map((spec) => {
    const cloned = assets.cloneCharacter(spec.modelKey, spec.gender === 'male' ? 1.78 : 1.72);
    const ey = getGroundHeight(spec.x, spec.z);
    cloned.root.position.set(spec.x, ey, spec.z);
    cloned.root.rotation.y = spec.rotY;
    worldGroup.add(cloned.root);
    addBoxCollider(`elder-${spec.id}`, spec.x, spec.z, 0.36, 0.36, ey - 0.3, ey + 1.8, {
      ignoreCamera: true,
      skipClearCheck: true,
    });
    const animator = new CharacterAnimator(cloned.model, cloned.animations, 'upright_female');

    // Grounded realistic Contact Shadow decal under Elders (replaces garish flat neon yellow/pink RingGeometry!)
    const auraRing = createContactShadowMesh(0.92, 0.58);
    auraRing.position.set(spec.x, ey + 0.04, spec.z);
    worldGroup.add(auraRing);
    disposables.push(auraRing.geometry, auraRing.material as THREE.Material);

    return {
      id: spec.id,
      name: spec.name,
      title: spec.title,
      gender: spec.gender,
      greeting: spec.greeting,
      position: new THREE.Vector3(spec.x, ey, spec.z),
      root: cloned.root,
      animator,
      auraRing,
    };
  });
  const primaryElder = elderInstances[0];

  // 9,999 Secret Realm Portal
  const portalGroup = new THREE.Group();
  const dpPos = blueprint.dungeonPortalPos ?? { x: 0, z: -999 };
  const pY = blueprint.dungeonPortalPos ? getGroundHeight(dpPos.x, dpPos.z) : 0;
  portalGroup.position.set(dpPos.x, pY, dpPos.z);
  portalGroup.visible = Boolean(blueprint.dungeonPortalPos);

  const secretGateModel = assets.cloneScenery('Portal', 6.8, true);
  if (secretGateModel) {
    portalGroup.add(secretGateModel);
    if (blueprint.dungeonPortalPos) {
      addMeshCollider(secretGateModel, 'secret-portal', 0.86, { walkableTop: true, skipClearCheck: true });
    }
  }

  const outerRingGeo = new THREE.TorusGeometry(2.2, 0.16, 12, 36);
  const outerRingMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.9,
  });
  const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
  outerRing.position.y = 2.85;
  portalGroup.add(outerRing);

  const innerCoreGeo = new THREE.CircleGeometry(1.95, 28);
  const innerCoreMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  });
  const innerCore = new THREE.Mesh(innerCoreGeo, innerCoreMat);
  innerCore.position.y = 2.85;
  portalGroup.add(innerCore);
  worldGroup.add(portalGroup);
  disposables.push(outerRingGeo, outerRingMat, innerCoreGeo, innerCoreMat);

  // =========================================================================
  // 5. TOWERING SƠN MÔN ZONE PORTALS (Portal.glb + 95m Sky Beacons!)
  // =========================================================================
  for (const zp of blueprint.portals) {
    const zy = getGroundHeight(zp.x, zp.z);
    const pg = new THREE.Group();
    pg.position.set(zp.x, zy, zp.z);
    pg.rotation.y = zp.rotY;

    const gateModel = assets.cloneScenery('Portal', 11.5, true);
    if (gateModel) {
      pg.add(gateModel);
      addMeshCollider(gateModel, `zportal-${zp.id}`, 0.82, { walkableTop: true, skipClearCheck: true });
    }

    const zpRingGeo = new THREE.TorusGeometry(3.4, 0.22, 12, 36);
    const zpRingMat = new THREE.MeshStandardMaterial({
      color: zp.colorHex,
      emissive: zp.colorHex,
      emissiveIntensity: 2.1,
    });
    const zpRing = new THREE.Mesh(zpRingGeo, zpRingMat);
    zpRing.position.y = 4.6;
    pg.add(zpRing);

    const zpCoreGeo = new THREE.CircleGeometry(3.05, 28);
    const zpCoreMat = new THREE.MeshBasicMaterial({
      color: zp.colorHex,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
    });
    const zpCore = new THREE.Mesh(zpCoreGeo, zpCoreMat);
    zpCore.position.y = 4.6;
    pg.add(zpCore);

    // 95m monumental sky beacon visible across half a kilometer!
    const beaconGeo = new THREE.CylinderGeometry(0.55, 2.2, 95, 12, 1, true);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: zp.colorHex,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.y = 48;
    pg.add(beacon);

    worldGroup.add(pg);
    disposables.push(zpRingGeo, zpRingMat, zpCoreGeo, zpCoreMat, beaconGeo, beaconMat);

    // Highway guide lanterns leading out from center toward every Zone Gate!
    const perpX = -Math.sin(zp.rotY);
    const perpZ = Math.cos(zp.rotY);
    placeLantern(zp.x + perpX * 6.5, zp.z + perpZ * 6.5, true, 'OutterLamp');
    placeLantern(zp.x - perpX * 6.5, zp.z - perpZ * 6.5, true, 'OutterLamp');
    for (const frac of [0.22, 0.48, 0.74]) {
      placeLantern(zp.x * frac + perpX * 7.2, zp.z * frac + perpZ * 7.2, false, 'Lamp01');
      placeLantern(zp.x * frac - perpX * 7.2, zp.z * frac - perpZ * 7.2, false, 'Lamp01');
    }

    zonePortals.push({
      id: zp.id,
      toZone: zp.toZone,
      direction: zp.direction,
      label: zp.label,
      position: new THREE.Vector3(zp.x, zy, zp.z),
      arrivalPos: new THREE.Vector3(zp.arrivalX, 0, zp.arrivalZ),
      colorHex: zp.colorHex,
      group: pg,
      ring: zpRing,
      core: zpCore,
    });
  }

  // =========================================================================
  // 6. 5 TELEPORT WAYPOINTS (with 38m Cyan/Crimson Spotting Beacons!)
  // =========================================================================
  for (const wp of blueprint.waypoints) {
    const wy = getGroundHeight(wp.x, wp.z);
    const unlocked = wp.unlockedByDefault || unlockedWaypointIds.has(wp.id);
    const wg = new THREE.Group();
    wg.position.set(wp.x, wy, wp.z);

    const shrineModel = assets.cloneScenery('Shrine', 3.6, true);
    if (shrineModel) {
      wg.add(shrineModel);
      addBoxCollider(`wp-${wp.id}`, wp.x, wp.z, 0.85, 0.85, wy - 0.5, wy + 3.6, {
        walkableTop: true,
        ignoreCamera: true,
        skipClearCheck: true,
      });
    }

    const crysGeo = new THREE.OctahedronGeometry(0.6, 0);
    const crysMat = new THREE.MeshStandardMaterial({
      color: unlocked ? 0x22d3ee : 0xf43f5e,
      emissive: unlocked ? 0x0ea5e9 : 0xbe123c,
      emissiveIntensity: unlocked ? 1.9 : 1.15,
      roughness: 0.15,
    });
    const crys = new THREE.Mesh(crysGeo, crysMat);
    crys.position.y = 4.0;
    wg.add(crys);

    const ringGeo = new THREE.RingGeometry(1.85, 2.25, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: unlocked ? 0x38bdf8 : 0xf43f5e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.1;
    wg.add(ring);

    const wpBeamGeo = new THREE.CylinderGeometry(0.18, 0.7, 38, 8, 1, true);
    const wpBeamMat = new THREE.MeshBasicMaterial({
      color: unlocked ? 0x38bdf8 : 0xf43f5e,
      transparent: true,
      opacity: 0.11,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const wpBeam = new THREE.Mesh(wpBeamGeo, wpBeamMat);
    wpBeam.position.y = 19.5;
    wg.add(wpBeam);

    worldGroup.add(wg);
    disposables.push(crysGeo, crysMat, ringGeo, ringMat, wpBeamGeo, wpBeamMat);

    waypoints.push({
      id: wp.id,
      regionId: wp.regionId,
      name: wp.name,
      position: new THREE.Vector3(wp.x, wy, wp.z),
      root: wg,
      crystal: crys,
      ring,
      unlocked,
    });
  }

  // =========================================================================
  // 7. CHESTS (GROUND CAMPS + FLOATING SKY ISLANDS), SHRINES, ALTARS, HAZARDS
  // =========================================================================
  const campSealMap = new Map<string, string[]>();
  for (const cc of blueprint.campChests) campSealMap.set(cc.chestId, cc.guardIds);

  for (const cb of blueprint.chests) {
    // Check if this chest sits atop a Floating Sky Island!
    const skyIsl = blueprint.floatingIslands.find((isl) => Math.hypot(cb.x - isl.x, cb.z - isl.z) < 4);
    const cy = skyIsl ? skyIsl.y : getGroundHeight(cb.x, cb.z);

    const chestRoot = assets.cloneProp(cb.isGold ? 'chest_gold' : 'chest');
    chestRoot.scale.setScalar(1.18);
    chestRoot.position.set(cb.x, cy, cb.z);
    chestRoot.rotation.y = cb.rotY;
    worldGroup.add(chestRoot);
    addBoxCollider(`chest-${cb.id}`, cb.x, cb.z, 0.65, 0.65, cy - 0.4, cy + 1.1, {
      walkableTop: true,
      ignoreCamera: true,
      skipClearCheck: true,
    });

    if (!skyIsl && !cb.hidden) {
      const bfx = cb.x + 2.6;
      const bfz = cb.z + 1.8;
      const bfy = getGroundHeight(bfx, bfz);
      if (zone.liquidStyle === 'none' || bfy >= WATER_LEVEL + 0.55) {
        const bonfire = assets.cloneNature('Bonfire_Lit', false);
        bonfire.position.set(bfx, bfy, bfz);
        worldGroup.add(bonfire);
        addBoxCollider(`camp-fire-${cb.id}`, bfx, bfz, 0.65, 0.65, bfy - 0.4, bfy + 1.05, {
          walkableTop: true,
          ignoreCamera: true,
        });
      }
    }

    let lid: THREE.Object3D | null = null;
    chestRoot.traverse((obj: THREE.Object3D) => {
      if (!lid && obj.name.toLowerCase().includes('lid')) lid = obj;
    });

    const sealedIds = campSealMap.get(cb.id);
    const glowGeo = new THREE.RingGeometry(1.0, 1.45, 22);
    const glowMat = new THREE.MeshBasicMaterial({
      color: sealedIds && sealedIds.length > 0 ? 0xf43f5e : cb.isGold ? 0xfbbf24 : 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const glowMesh = new THREE.Mesh(glowGeo, glowMat);
    glowMesh.rotation.x = -Math.PI / 2;
    glowMesh.position.set(cb.x, cy + 0.08, cb.z);
    worldGroup.add(glowMesh);
    disposables.push(glowGeo, glowMat);

    chests.push({
      id: cb.id,
      label: cb.label,
      position: new THREE.Vector3(cb.x, cy, cb.z),
      root: chestRoot,
      lid,
      glowMesh,
      isGold: cb.isGold,
      grantsKey: cb.grantsKey,
      stoneReward: cb.stoneReward,
      pillReward: cb.pillReward,
      opened: false,
      openProgress: 0,
      sealedByIds: sealedIds,
      hidden: cb.hidden,
    });
  }

  for (const sh of blueprint.shrines) {
    const sy = getGroundHeight(sh.x, sh.z);
    const sg = new THREE.Group();
    sg.position.set(sh.x, sy, sh.z);

    const shrineArt = assets.cloneScenery('Shrine', 2.6, true);
    if (shrineArt) {
      sg.add(shrineArt);
      addBoxCollider(`shrine-${sh.id}`, sh.x, sh.z, 0.78, 0.78, sy - 0.4, sy + 2.6, {
        walkableTop: true,
        ignoreCamera: true,
      });
    }

    const crystalGeo = new THREE.OctahedronGeometry(0.42, 0);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.75,
    });
    const crystal = new THREE.Mesh(crystalGeo, crystalMat);
    crystal.position.y = 2.95;
    sg.add(crystal);

    const ringGeo = new THREE.RingGeometry(1.15, 1.5, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.7,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    sg.add(ring);

    worldGroup.add(sg);
    disposables.push(crystalGeo, crystalMat, ringGeo, ringMat);
    shrines.push({ id: sh.id, position: new THREE.Vector3(sh.x, sy, sh.z), root: sg, crystal, ring, used: false });
  }

  for (const al of blueprint.altars) {
    const ay = getGroundHeight(al.x, al.z);
    const ag = new THREE.Group();
    ag.position.set(al.x, ay, al.z);
    const colHex = al.buffKind === 'atk' ? 0xf97316 : al.buffKind === 'crit' ? 0xc084fc : 0x22d3ee;

    const shrineArt = assets.cloneScenery('Shrine', 2.8, true);
    if (shrineArt) {
      ag.add(shrineArt);
      addBoxCollider(`altar-${al.id}`, al.x, al.z, 0.82, 0.82, ay - 0.4, ay + 2.8, {
        walkableTop: true,
        ignoreCamera: true,
      });
    }

    const crystalGeo = new THREE.OctahedronGeometry(0.48, 0);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: colHex,
      emissive: colHex,
      emissiveIntensity: 1.85,
    });
    const crystal = new THREE.Mesh(crystalGeo, crystalMat);
    crystal.position.y = 3.15;
    ag.add(crystal);

    const ringGeo = new THREE.RingGeometry(1.25, 1.6, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: colHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    ag.add(ring);

    worldGroup.add(ag);
    disposables.push(crystalGeo, crystalMat, ringGeo, ringMat);
    altars.push({
      id: al.id,
      buffKind: al.buffKind,
      label: al.label,
      position: new THREE.Vector3(al.x, ay, al.z),
      root: ag,
      crystal,
      ring,
      activated: false,
    });
  }

  for (const hz of blueprint.hazards) {
    const hy = getGroundHeight(hz.x, hz.z);
    const colHex = hz.kind === 'flame_vent' ? 0xf97316 : hz.kind === 'lightning_obelisk' ? 0xc084fc : 0x38bdf8;
    const ringGeo = new THREE.RingGeometry(hz.radius * 0.76, hz.radius, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: colHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.36,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(hz.x, hy + 0.09, hz.z);
    worldGroup.add(ring);

    const coreGeo =
      hz.kind === 'lightning_obelisk'
        ? new THREE.OctahedronGeometry(0.55, 0)
        : new THREE.CylinderGeometry(0.6, 0.8, 0.3, 12);
    const coreMat = new THREE.MeshStandardMaterial({
      color: colHex,
      emissive: colHex,
      emissiveIntensity: 1.35,
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.set(hz.x, hy + (hz.kind === 'lightning_obelisk' ? 1.4 : 0.16), hz.z);
    worldGroup.add(core);
    if (hz.kind === 'lightning_obelisk') {
      addBoxCollider(`hz-${hz.id}`, hz.x, hz.z, 0.55, 0.55, hy - 0.4, hy + 2.2, { ignoreCamera: true });
    }
    disposables.push(ringGeo, ringMat, coreGeo, coreMat);

    hazards.push({
      id: hz.id,
      kind: hz.kind,
      position: new THREE.Vector3(hz.x, hy, hz.z),
      radius: hz.radius,
      period: hz.period,
      phase: hz.phase,
      damage: hz.damage,
      ring,
      core,
      timer: hz.phase % hz.period,
      eruptedThisCycle: false,
      tickCooldown: 0,
    });
  }

  for (const ds of blueprint.destructibles) {
    const dy = getGroundHeight(ds.x, ds.z);
    const prop = assets.cloneProp(ds.propKey);
    prop.scale.setScalar(1.05);
    prop.position.set(ds.x, dy, ds.z);
    prop.rotation.y = ds.rotY;
    worldGroup.add(prop);
    const dsCol =
      addBoxCollider(`ds-${ds.id}`, ds.x, ds.z, 0.62, 0.62, dy - 0.4, dy + 1.25, {
        walkableTop: true,
        ignoreCamera: true,
      }) ?? undefined;
    destructibles.push({
      id: ds.id,
      position: new THREE.Vector3(ds.x, dy, ds.z),
      root: prop,
      stoneReward: ds.stoneReward,
      broken: false,
      collider: dsCol,
    });
  }

  // =========================================================================
  // 8. GPU-INSTANCED LUSH FLORA & HORIZON MOUNTAINS (~22 Draw Calls TOTAL!)
  // =========================================================================
  const isNearLandmark = (x: number, z: number): boolean => {
    if (Math.hypot(x, z) < 38) return true;
    if (isOnCompassRoad(x, z) > 0.08) return true;
    if (getZoneRiverDistance(zoneId, x, z) < 25) return true;
    for (const p of blueprint.portals) if (Math.hypot(x - p.x, z - p.z) < 28) return true;
    for (const w of blueprint.waypoints) if (Math.hypot(x - w.x, z - w.z) < 12) return true;
    for (const c of blueprint.chests) if (Math.hypot(x - c.x, z - c.z) < 14) return true;
    for (const s of blueprint.shrines) if (Math.hypot(x - s.x, z - s.z) < 9) return true;
    for (const a of blueprint.altars) if (Math.hypot(x - a.x, z - a.z) < 9) return true;
    for (const l of blueprint.landmarks) if (Math.hypot(x - l.x, z - l.z) < 24) return true;
    for (const p of blueprint.pois) if (Math.hypot(x - p.x, z - p.z) < 9) return true;
    return false;
  };

  const flora = getRegionFlora(zoneId);
  const floraPlacements: FloraPlacement[] = [];

  /** One tall clump: a single solid stalk, the rest can be pushed through. */
  const placeBambooClump = (x: number, z: number): void => {
    floraPlacements.push({
      key: BAMBOO_CLUMP_KEYS[Math.floor(rng() * BAMBOO_CLUMP_KEYS.length)],
      x,
      y: getGroundHeight(x, z) - 0.3,
      z,
      rotY: rng() * Math.PI * 2,
      scale: 0.75 + rng() * 0.5,
      castShadow: true,
    });
  };

  // Scenic Mid-Ground Ring (36m..185m around Sanctuary/Spawn): dense lush photogrammetry forest, cliffs, mossy boulders & ferns
  // so surrounding hills look rich, wooded, and cinematic from the very first frame!
  for (let i = 0; i < 180; i++) {
    const angle = (i / 180) * Math.PI * 2 + (rng() - 0.5) * 0.14;
    const rad = 35 + rng() * 148;
    const fx = Math.cos(angle) * rad;
    const fz = Math.sin(angle) * rad;
    if (isNearLandmark(fx, fz)) continue;
    if (zone.bossPos && Math.hypot(fx - zone.bossPos.x, fz - zone.bossPos.z) < 24) continue;
    const fy = getGroundHeight(fx, fz);
    if (zone.liquidStyle !== 'none' && fy < WATER_LEVEL + 0.6) continue;

    const r = rng();
    if (r < 0.52) {
      const sKey =
        flora.sakuraChance > 0 && rng() < flora.sakuraChance * 0.75
          ? 'Sakura'
          : flora.studioTrees[Math.floor(rng() * flora.studioTrees.length)];
      const h = sKey === 'PhFirTree' ? 11.5 + rng() * 6.0 : sKey === 'PhForestTree' ? 10.0 + rng() * 5.2 : 8.5 + rng() * 3.8;
      floraPlacements.push({
        key: `scenery:${sKey}`,
        x: fx,
        y: fy - 0.25,
        z: fz,
        rotY: rng() * Math.PI * 2,
        scale: h,
        castShadow: rad < 75,
      });
    } else if (r < 0.78) {
      const rKey = flora.studioRocks[Math.floor(rng() * flora.studioRocks.length)];
      floraPlacements.push({
        key: `scenery:${rKey}`,
        x: fx,
        y: fy - 0.22,
        z: fz,
        rotY: rng() * Math.PI * 2,
        scale: 1.8 + rng() * 2.0,
        castShadow: false,
      });
    } else if (flora.studioAccents.length > 0) {
      const acc = flora.studioAccents[Math.floor(rng() * flora.studioAccents.length)];
      floraPlacements.push({
        key: `scenery:${acc}`,
        x: fx,
        y: fy - 0.06,
        z: fz,
        rotY: rng() * Math.PI * 2,
        scale: acc.startsWith('PhShrub') ? 1.8 + rng() * 1.4 : acc === 'PhFern' ? 1.2 + rng() * 0.8 : 1.1 + rng() * 0.9,
        castShadow: false,
      });
    }
  }

  // Biome-Clustered Realistic Photogrammetry Flora (cards beyond the near ring keep this cheap)
  for (let i = 0; i < 5200; i++) {
    const angle = rng() * Math.PI * 2;
    const rad = 30 + Math.sqrt(rng()) * (OPEN_ZONE_PLAYABLE_RADIUS - 34);
    const fx = Math.cos(angle) * rad;
    const fz = Math.sin(angle) * rad;
    if (isNearLandmark(fx, fz)) continue;
    if (zone.bossPos && Math.hypot(fx - zone.bossPos.x, fz - zone.bossPos.z) < 25) continue;
    const fy = getGroundHeight(fx, fz);
    if (zone.liquidStyle !== 'none' && fy < WATER_LEVEL + 0.6) continue;

    // Smooth 2D biome grove wave: > 0.12 = dense forest grove, < -0.25 = mossy boulder & fern clearing!
    const groveNoise =
      Math.sin(fx * 0.022 + blueprint.seed * 0.01) * Math.cos(fz * 0.024) +
      Math.sin((fx + fz) * 0.015) * 0.45;
    const treeThreshold = groveNoise > 0.12 ? 0.82 : groveNoise < -0.25 ? 0.16 : 0.5;

    const roll = rng();
    if (roll < treeThreshold) {
      if (flora.sakuraChance > 0 && rng() < flora.sakuraChance) {
        floraPlacements.push({
          key: 'scenery:Sakura',
          x: fx,
          y: fy - 0.2,
          z: fz,
          rotY: rng() * Math.PI * 2,
          scale: 8.5 + rng() * 4.2,
          castShadow: true,
        });
        continue;
      }
      // Prefer true Poly Haven Photogrammetry trees (PhFirTree / PhForestTree / PhQuiverTree) for realistic landscapes!
      const useBambooChance = zoneId === 'bamboo_forest' ? 0.86 : zoneId === 'sanctuary' ? 0.24 : 0.12;
      if (flora.studioTrees.length > 0 && rng() >= useBambooChance) {
        const sKey = flora.studioTrees[Math.floor(rng() * flora.studioTrees.length)];
        const h =
          sKey === 'PhFirTree'
            ? 9.5 + rng() * 5.8
            : sKey === 'PhForestTree'
              ? 8.5 + rng() * 4.8
              : 6.5 + rng() * 4.0;
        floraPlacements.push({
          key: `scenery:${sKey}`,
          x: fx,
          y: fy - 0.22,
          z: fz,
          rotY: rng() * Math.PI * 2,
          scale: h,
          castShadow: true,
        });
        continue;
      }
      const key = flora.trees[Math.floor(rng() * flora.trees.length)];
      const sc = 1.65 + rng() * 1.35;
      if (key.startsWith('Bamboo')) {
        placeBambooClump(fx, fz);
        continue;
      }
      floraPlacements.push({
        key: `nature:${key}`,
        x: fx,
        y: fy - 0.2,
        z: fz,
        rotY: rng() * Math.PI * 2,
        scale: sc,
        castShadow: true,
      });
    } else if (roll < 0.72) {
      // Closed 360° Solid Photogrammetry Boulders, Granite Rocks & Rugged Xianxia Crags (zero hollow open-back shells!)
      const rKey = flora.studioRocks[Math.floor(rng() * flora.studioRocks.length)];
      const sc = 1.5 + rng() * 1.9;
      floraPlacements.push({
        key: `scenery:${rKey}`,
        x: fx,
        y: fy - 0.2,
        z: fz,
        rotY: rng() * Math.PI * 2,
        scale: sc,
        castShadow: false,
      });
    } else if (flora.studioAccents.length > 0) {
      // Photogrammetry Ferns, Woodland Shrubs, Moss Clusters, Fallen Logs & Stumps!
      const acc = flora.studioAccents[Math.floor(rng() * flora.studioAccents.length)];
      const sc =
        acc === 'CrystalCluster'
          ? 2.4 + rng() * 2.4
          : acc === 'PhDeadTrunk'
            ? 1.5 + rng() * 1.2
            : acc === 'PhStump'
              ? 1.1 + rng() * 0.8
              : acc.startsWith('PhShrub')
                ? 1.45 + rng() * 1.35
                : acc === 'PhFern'
                  ? 0.95 + rng() * 0.75
                  : 0.65 + rng() * 0.55;
      floraPlacements.push({
        key: `scenery:${acc}`,
        x: fx,
        y: fy - 0.06,
        z: fz,
        rotY: rng() * Math.PI * 2,
        scale: sc,
        castShadow: false,
      });
    }
  }

  // Three layered mountain ranges outside the playable area.
  const ridges = createRidgeRing(blueprint.seed, palette);
  worldGroup.add(ridges.mesh);
  disposables.push(ridges);

  // The bamboo zone gets real groves you lose sight in, with clearings between them.
  if (zoneId === 'bamboo_forest') {
    for (let i = 0; i < 6500; i++) {
      const angle = rng() * Math.PI * 2;
      const rad = 45 + Math.sqrt(rng()) * (OPEN_ZONE_PLAYABLE_RADIUS - 60);
      const fx = Math.cos(angle) * rad;
      const fz = Math.sin(angle) * rad;
      const grove = Math.sin(fx * 0.019 + 1.3) * Math.cos(fz * 0.017) + Math.sin((fx - fz) * 0.011) * 0.6;
      if (grove < -0.1 || isNearLandmark(fx, fz) || getGroundHeight(fx, fz) < WATER_LEVEL + 0.6) continue;
      if (zone.bossPos && Math.hypot(fx - zone.bossPos.x, fz - zone.bossPos.z) < 25) continue;
      placeBambooClump(fx, fz);
    }
  }

  // Generate exact 3D solid colliders ONLY for valid, rendered playable trees, boulders, crags, crystals, logs & stumps!
  // (Skips any missing/unloaded prototype so an invisible collider can NEVER exist without its 3D mesh!)
  type ProtoMetrics = { w: number; h: number; d: number; cx: number; cz: number } | null;
  const protoSizeCache = new Map<string, ProtoMetrics>();
  const getProtoSize = (rawKey: string): ProtoMetrics => {
    if (protoSizeCache.has(rawKey)) return protoSizeCache.get(rawKey) ?? null;
    let proto: THREE.Object3D | null = null;
    if (rawKey.startsWith('scenery:')) {
      proto = assets.cloneScenery(rawKey.slice('scenery:'.length) as SceneryModelKey, 1.0, false);
    } else if (isBambooClumpKey(rawKey)) {
      proto = getBambooClump(rawKey);
    } else if (rawKey.startsWith('nature:')) {
      proto = assets.cloneNature(rawKey.slice('nature:'.length) as NatureModelKey, false);
    }
    let res: ProtoMetrics = null;
    if (proto) {
      proto.updateMatrixWorld(true);
      tmpMeshBox.setFromObject(proto);
      if (!tmpMeshBox.isEmpty()) {
        tmpMeshBox.getSize(tmpMeshSize);
        tmpMeshBox.getCenter(tmpMeshCenter);
        res = {
          w: tmpMeshSize.x,
          h: tmpMeshSize.y,
          d: tmpMeshSize.z,
          cx: tmpMeshCenter.x,
          cz: tmpMeshCenter.z,
        };
      }
    }
    protoSizeCache.set(rawKey, res);
    return res;
  };

  let floraColIdx = 0;
  for (let i = 0; i < floraPlacements.length; i++) {
    const fp = floraPlacements[i];
    if (fp.noCollider) continue;
    if (
      fp.key === 'scenery:PhFern' ||
      fp.key === 'scenery:PhMoss' ||
      fp.key.startsWith('scenery:PhShrub')
    ) {
      continue;
    }

    const sz = getProtoSize(fp.key);
    if (!sz) continue;

    const cosY = Math.cos(fp.rotY);
    const sinY = Math.sin(fp.rotY);
    // A clump's solid stalk stands on its origin, not at the centre of its leaves.
    const isBamboo = isBambooClumpKey(fp.key);
    const worldCx = isBamboo ? fp.x : fp.x + (sz.cx * cosY + sz.cz * sinY) * fp.scale;
    const worldCz = isBamboo ? fp.z : fp.z + (-sz.cx * sinY + sz.cz * cosY) * fp.scale;

    const isTree =
      fp.key === 'scenery:PhFirTree' ||
      fp.key === 'scenery:PhForestTree' ||
      fp.key === 'scenery:PhQuiverTree' ||
      fp.key === 'scenery:Sakura' ||
      fp.key.startsWith('nature:Bamboo') ||
      fp.key.startsWith('nature:Willow') ||
      fp.key.startsWith('nature:PineTree') ||
      fp.key.startsWith('nature:CommonTree');

    if (isTree) {
      const realH = Math.max(3.5, sz.h * fp.scale);
      const trunkHalf = isBamboo
        ? 0.3
        : Math.min(0.95, Math.max(0.38, fp.scale * 0.056));
      addBoxCollider(`flora-tree-${floraColIdx++}`, worldCx, worldCz, trunkHalf, trunkHalf, fp.y - 0.5, fp.y + realH * 0.92, {
        ignoreCamera: true,
      });
    } else {
      // Solid 360° boulders, granite rocks, crags, crystals, dead trunks & stumps (tight rounded-rock inset!)
      const rawW = Math.max(0.6, sz.w * fp.scale);
      const rawD = Math.max(0.6, sz.d * fp.scale);
      const realH = Math.max(0.7, sz.h * fp.scale);
      const cRot = Math.abs(cosY);
      const sRot = Math.abs(sinY);
      const inset = 0.68;
      const halfX = Math.min(10, Math.max(0.42, (rawW * cRot + rawD * sRot) * 0.5 * inset));
      const halfZ = Math.min(10, Math.max(0.42, (rawW * sRot + rawD * cRot) * 0.5 * inset));
      addBoxCollider(
        `flora-rock-${floraColIdx++}`,
        worldCx,
        worldCz,
        halfX,
        halfZ,
        fp.y - 1.5,
        fp.y + realH * 0.84,
        {
          walkableTop: true,
          ignoreCamera: realH < 2.6,
        }
      );
    }
  }

  // Cloud banks hide the foot of the rim mountains and drift below every sky island.
  const puffs: CloudPuff[] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2 + rng() * 0.08;
    const dist = OPEN_ZONE_PLAYABLE_RADIUS + 70 + rng() * 230;
    puffs.push({ x: Math.cos(a) * dist, y: 14 + rng() * 34, z: Math.sin(a) * dist, size: 210 + rng() * 200 });
  }
  for (const isl of blueprint.floatingIslands) {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + rng();
      puffs.push({
        x: isl.x + Math.cos(a) * isl.radius * 1.1,
        y: isl.y - 13 - rng() * 7,
        z: isl.z + Math.sin(a) * isl.radius * 1.1,
        size: isl.radius * (1.5 + rng()),
      });
    }
  }
  const cloudSea = createCloudSea(puffs, palette.cloudSea);
  worldGroup.add(cloudSea.mesh);
  disposables.push(cloudSea);

  // Small ground cover vanishes at a distance; everything taller is replaced by cards.
  const isGroundCover = (key: string): boolean => /PhFern|PhMoss|PhShrub|PhStump/.test(key);
  const isPlantKey = (key: string): boolean => /Tree|Sakura|Bamboo|Willow/.test(key);
  const impostors = renderer
    ? createFloraImpostors(
        renderer,
        [...new Set(floraPlacements.map((p) => p.key))].filter((k) => !isGroundCover(k)),
        (key) =>
          getBambooClump(key) ??
          (key.startsWith('scenery:')
            ? assets.cloneScenery(key.slice(8) as SceneryModelKey, 1.0, false)
            : assets.cloneNature(key.slice(7) as NatureModelKey, false)),
        isPlantKey
      )
    : null;
  if (impostors) disposables.push(impostors);

  const instancedFlora = createProgressiveChunkedFlora(
    floraPlacements,
    (rawKey) => {
      if (rawKey.startsWith('scenery:')) {
        const sk = rawKey.slice('scenery:'.length) as SceneryModelKey;
        const casts =
          sk === 'Sakura' ||
          sk === 'PhFirTree' ||
          sk === 'PhForestTree' ||
          sk === 'PhQuiverTree' ||
          sk.startsWith('ArtTree') ||
          sk === 'AbmTree01' ||
          sk === 'AeroTree01' ||
          sk === 'HoloTree01';
        return assets.cloneScenery(sk, 1.0, casts);
      }
      if (isBambooClumpKey(rawKey)) return getBambooClump(rawKey);
      const nk = rawKey.slice('nature:'.length) as NatureModelKey;
      return assets.cloneNature(nk, false);
    },
    100,
    impostors
  );
  worldGroup.add(instancedFlora.group);
  disposables.push(instancedFlora);

  // =========================================================================
  // 10. WEATHER PARTICLES & FOLLOWING SUN SHADOW ATMOSPHERE
  // =========================================================================
  const particleCount = 220;
  const spread = 38;
  const positions = new Float32Array(particleCount * 3);
  const velocities = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * spread * 2;
    positions[i * 3 + 1] = Math.random() * 14 + 0.5;
    positions[i * 3 + 2] = (Math.random() - 0.5) * spread * 2;
    velocities[i * 3] = (Math.random() - 0.5) * 0.9;
    velocities[i * 3 + 1] = -0.7;
    velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.9;
  }
  const weatherGeo = new THREE.BufferGeometry();
  weatherGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const weatherMat = new THREE.PointsMaterial({
    color: palette.particle,
    map: createSoftParticleTexture(),
    size: 0.30,
    transparent: true,
    opacity: 0.78,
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
    mode: zone.weatherMode,
    update: (dt: number, anchor: THREE.Vector3) => {
      const attr = weatherGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < particleCount; i++) {
        const i3 = i * 3;
        const vy = zone.weatherMode === 'fall' ? -1.9 : zone.weatherMode === 'rise' ? 1.6 : Math.sin(i + anchor.x) * 0.35;
        arr[i3] += velocities[i3] * dt;
        arr[i3 + 1] += vy * dt;
        arr[i3 + 2] += velocities[i3 + 2] * dt;

        if (arr[i3] - anchor.x > spread) arr[i3] -= spread * 2;
        if (arr[i3] - anchor.x < -spread) arr[i3] += spread * 2;
        if (arr[i3 + 2] - anchor.z > spread) arr[i3 + 2] -= spread * 2;
        if (arr[i3 + 2] - anchor.z < -spread) arr[i3 + 2] += spread * 2;
        if (arr[i3 + 1] < anchor.y - 2) arr[i3 + 1] = anchor.y + 13.5;
        if (arr[i3 + 1] > anchor.y + 14.5) arr[i3 + 1] = anchor.y + 0.5;
      }
      attr.needsUpdate = true;
    },
  };

  const sunDirVec = new THREE.Vector3();
  let lastTimeOfDay: TimeOfDayMode = 'day';

  const updateAtmosphere = (playerPos: THREE.Vector3, dt: number, timeOfDay: TimeOfDayMode): string => {
    lastTimeOfDay = timeOfDay;
    resolveAtmosphere(palette, timeOfDay, sharedStyleUniforms.uTribulationDarkness.value, atmoTarget);
    if (timeOfDay === 'sunset') sunOffset.set(-95, 36, 46);
    else if (timeOfDay === 'night') sunOffset.set(-55, 78, -60);
    else sunOffset.set(86, 62, 54);

    // Snap following directional shadow camera to 2m grid around playerPos -> crisp shadows across ALL 1,600m!
    const snapX = Math.round(playerPos.x * 0.5) * 2;
    const snapZ = Math.round(playerPos.z * 0.5) * 2;
    sunLight.target.position.set(snapX, playerPos.y, snapZ);
    sunLight.position.set(snapX + sunOffset.x, playerPos.y + sunOffset.y, snapZ + sunOffset.z);

    const a = 1 - Math.exp(-3.0 * dt);
    for (const key of ['zenith', 'horizon', 'glow', 'sun', 'rim', 'shadowTint'] as const) atmo[key].lerp(atmoTarget[key], a);
    for (const key of ['tint', 'sunIntensity', 'ambientIntensity'] as const) {
      atmo[key] = THREE.MathUtils.lerp(atmo[key], atmoTarget[key], a);
    }
    fog.color.copy(atmo.horizon);
    sunLight.color.copy(atmo.sun);
    sharedStyleUniforms.uHorizonColor.value.copy(atmo.horizon);
    sharedStyleUniforms.uRimColor.value.copy(atmo.rim);
    sharedStyleUniforms.uSunDir.value.copy(sunOffset).normalize();
    sharedStyleUniforms.uPlayerPos.value.copy(playerPos);
    skyAtmosphere.setPalette(atmo);
    applyOutdoorAtmosphere(atmo, sharedStyleUniforms.uSunDir.value, palette.foliage.snow);
    cloudSea.setLight(sunLight.color, timeOfDay === 'night' ? 0.32 : 0.95, atmo.horizon);
    result.godRays = palette.godRays * (timeOfDay === 'night' ? 0.25 : 1);
    sunLight.intensity = atmo.sunIntensity;
    hemi.intensity = 0.52 * atmo.ambientIntensity;
    const glowTarget = timeOfDay === 'night' ? 1.5 : timeOfDay === 'sunset' ? 1.15 : 0.8;
    for (const g of landmarkGlows) g.color.setScalar(THREE.MathUtils.lerp(g.color.r, glowTarget, a));

    return zone.name;
  };

  const staticBatch = statics.build(worldGroup);
  disposables.push(staticBatch);
  const kindTwins = separateMaterialKinds(worldGroup);
  disposables.push({ dispose: () => kindTwins.forEach((m) => m.dispose()) });
  const culler = new DistanceCuller(worldGroup);
  let lastVisualElapsed = 0;
  const updateVisuals = (elapsed: number, playerPos?: THREE.Vector3): void => {
    const dtVisual = Math.min(0.05, Math.max(0.001, elapsed - lastVisualElapsed));
    lastVisualElapsed = elapsed;
    sharedStyleUniforms.uTime.value = elapsed;
    if (liquidUpdater) {
      sunDirVec.copy(sunOffset).normalize();
      liquidUpdater(elapsed, sunDirVec);
    }
    if (aquaticFish) {
      aquaticFish.update(dtVisual, elapsed, playerPos);
    }
    if (playerPos) {
      sharedStyleUniforms.uPlayerPos.value.copy(playerPos);
      grassField.update(playerPos);
      culler.update(playerPos);
      instancedFlora.update(playerPos);
      skyAtmosphere.update(elapsed, playerPos, sunOffset, lastTimeOfDay);
    }
  };

  const dummyGate = new THREE.Group();
  const dummySealGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  const dummySealMat = new THREE.MeshBasicMaterial({ visible: false });
  const dummySeal = new THREE.Mesh(dummySealGeo, dummySealMat);
  disposables.push(dummySealGeo, dummySealMat);

  const minimapRooms = [
    {
      x: -OPEN_ZONE_PLAYABLE_RADIUS,
      z: -OPEN_ZONE_PLAYABLE_RADIUS,
      w: OPEN_ZONE_PLAYABLE_RADIUS * 2,
      h: OPEN_ZONE_PLAYABLE_RADIUS * 2,
      label: zoneId,
      color: zone.minimapColor,
    },
  ];

  const result: WorldBuildResult = {
    blueprint,
    isOpenWorld: true,
    zoneId,
    liquidStyle: zone.liquidStyle,
    waterLevel: WATER_LEVEL,
    setLiquidLevel: (y: number) => {
      result.waterLevel = y;
      if (liquidMesh) liquidMesh.position.y = y;
    },
    getGroundHeight,
    getWalkableHeight,
    colliders: blueprint.colliders,
    occluderObjects,
    chests,
    waypoints,
    zonePortals,
    shrines,
    altars,
    hazards,
    destructibles,
    torches,
    weather,
    updateAtmosphere,
    updateVisuals,
    setGraphicsQuality: (quality: GraphicsQualityPreset) => {
      grassField.setQuality(quality);
      if (quality === 'fast') instancedFlora.setViewDistance(520, 90);
      else if (quality === 'balanced') instancedFlora.setViewDistance(760, 130);
      else instancedFlora.setViewDistance(1000, 210);
      // Only cast shadows from nearby trees (< 145m) in Ultra mode; Balanced/Fast keep crisp shadows on Hero, Enemies & Landmarks!
      instancedFlora.setShadowsEnabled(quality === 'ultra');
      const targetSize = quality === 'fast' ? 1024 : quality === 'balanced' ? 2048 : 3072;
      if (sunLight.shadow.mapSize.x !== targetSize) {
        sunLight.shadow.mapSize.set(targetSize, targetSize);
        if (sunLight.shadow.map) {
          sunLight.shadow.map.dispose();
          sunLight.shadow.map = null;
        }
      }
    },
    elder: {
      position: primaryElder.position,
      root: primaryElder.root,
      animator: primaryElder.animator,
      auraRing: primaryElder.auraRing,
    },
    elders: elderInstances,
    bossGate: {
      position: new THREE.Vector3(0, 0, -999),
      root: dummyGate,
      sealMesh: dummySeal,
      collider: { id: 'ow-no-gate', minX: 0, maxX: 0, minZ: 0, maxZ: 0, active: false },
      openProgress: 1,
      unlocked: true,
    },
    nextMapPortal: {
      position: new THREE.Vector3(dpPos.x, pY, dpPos.z),
      group: portalGroup,
      outerRing,
      innerCore,
      active: Boolean(blueprint.dungeonPortalPos),
    },
    minimapRooms,
    dispose: () => {
      scene.remove(worldGroup);
      disposeWorldGroup(worldGroup);
      for (const d of disposables) d.dispose();
    },
  };
  return result;
}
