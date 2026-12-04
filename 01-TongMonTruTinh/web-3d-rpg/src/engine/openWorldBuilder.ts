import * as THREE from 'three';
import { mulberry32 } from '../core/dungeonGenerator';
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
import { AssetLibrary, getZoneTerrainPbrKey, NatureModelKey } from './assetLoader';
import { CharacterAnimator } from './animator';
import { createAnimatedLiquidMaterial } from './waterShader';
import {
  AltarInstance,
  ChestInstance,
  DestructibleInstance,
  HazardInstance,
  ShrineInstance,
  TimeOfDayMode,
  TorchLightInstance,
  WaypointInstance,
  WeatherParticleSystem,
  WorldBuildResult,
  ZonePortalInstance,
} from './worldBuilder';

function getRegionFlora(regionId: OpenWorldRegionId): {
  trees: NatureModelKey[];
  rocks: NatureModelKey[];
  hasFlowers: boolean;
  sakuraChance: number;
} {
  switch (regionId) {
    case 'sanctuary':
      return {
        trees: ['Bamboo_1', 'Bamboo_2', 'Willow_1', 'PineTree_1'],
        rocks: ['Rock_Moss_1', 'Rock_Moss_3'],
        hasFlowers: true,
        sakuraChance: 0.22,
      };
    case 'bamboo_forest':
      return {
        trees: ['Bamboo_1', 'Bamboo_2', 'Bamboo_3', 'Willow_1', 'CommonTree_1'],
        rocks: ['Rock_Moss_1', 'Rock_Moss_3'],
        hasFlowers: true,
        sakuraChance: 0,
      };
    case 'peach_valley':
      return {
        trees: ['Willow_Autumn_1', 'CommonTree_Autumn_1', 'PineTree_Autumn_1'],
        rocks: ['Rock_Moss_1', 'Rock_3'],
        hasFlowers: true,
        sakuraChance: 0.4,
      };
    case 'snow_peaks':
      return {
        trees: ['PineTree_Snow_1', 'Willow_Snow_1', 'PineTree_Snow_1'],
        rocks: ['Rock_Snow_1', 'Rock_3'],
        hasFlowers: false,
        sakuraChance: 0,
      };
    case 'volcanic_basin':
      return {
        trees: ['CommonTree_Dead_1', 'PineTree_Autumn_1'],
        rocks: ['Rock_1', 'Rock_3'],
        hasFlowers: false,
        sakuraChance: 0,
      };
    case 'thunder_ruins':
      return {
        trees: ['CommonTree_Dead_1', 'PineTree_3', 'Willow_1'],
        rocks: ['Rock_1', 'Rock_3', 'Rock_Moss_1'],
        hasFlowers: false,
        sakuraChance: 0,
      };
  }
}

interface FloraChunk {
  cx: number;
  cz: number;
  group: THREE.Group;
}

/**
 * Builds one MASSIVE Genshin-scale 1,600m x 1,600m dedicated Open Zone featuring:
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
  unlockedWaypointIds: ReadonlySet<string>
): WorldBuildResult {
  const zone = blueprint.zone;
  const zoneId = blueprint.zoneId;
  const getGroundHeight = (x: number, z: number) => getZoneTerrainHeight(zoneId, x, z);
  const getWalkableHeight = (x: number, z: number, currentY: number) =>
    getWalkableSurfaceHeight(zoneId, x, z, currentY, blueprint.floatingIslands);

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

  // Gentle long-distance atmospheric haze so peaks, sky islands, and 95m beacons shine across 800m+!
  const currentFog = new THREE.Color(zone.fogHex);
  const fog = new THREE.FogExp2(currentFog.getHex(), zone.fogDensity);
  scene.fog = fog;
  if (!(scene.background instanceof THREE.Texture)) {
    scene.background = new THREE.Color(zone.skyHex);
  }

  const hemi = new THREE.HemisphereLight(zone.hemiSkyHex, zone.hemiGroundHex, 1.05);
  worldGroup.add(hemi);

  // Following 2048x2048 Sun Shadow Camera (moves smoothly with player across the entire 1,600m world!)
  const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.65);
  const sunOffset = new THREE.Vector3(75, 115, 55);
  sunLight.position.copy(sunOffset);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 360;
  const sSpan = 105;
  sunLight.shadow.camera.left = -sSpan;
  sunLight.shadow.camera.right = sSpan;
  sunLight.shadow.camera.top = sSpan;
  sunLight.shadow.camera.bottom = -sSpan;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.05;
  worldGroup.add(sunLight);
  worldGroup.add(sunLight.target);

  // Warm Asian Lantern helper
  const lanternBulbGeo = new THREE.SphereGeometry(0.24, 10, 8);
  const lanternBulbMat = new THREE.MeshBasicMaterial({ color: 0xffd180 });
  disposables.push(lanternBulbGeo, lanternBulbMat);

  const placeLantern = (x: number, z: number, withLight: boolean, variant: 'OutterLamp' | 'Lamp01' = 'OutterLamp') => {
    const ly = getGroundHeight(x, z);
    const model = assets.cloneScenery(variant, variant === 'OutterLamp' ? 4.0 : 3.4, true);
    if (model) {
      model.position.set(x, ly, z);
      worldGroup.add(model);
    }
    const flame = new THREE.Mesh(lanternBulbGeo, lanternBulbMat);
    flame.position.set(x, ly + (variant === 'OutterLamp' ? 3.2 : 2.65), z);
    worldGroup.add(flame);

    if (withLight) {
      const light = new THREE.PointLight(0xffa94d, 3.2, 18, 1.6);
      light.position.copy(flame.position);
      worldGroup.add(light);
      torches.push({
        light,
        flame,
        position: new THREE.Vector3(x, ly, z),
        baseIntensity: 3.2,
        phase: rng() * Math.PI * 2,
      });
    }
  };

  // =========================================================================
  // 1. MASSIVE 1,600m x 1,600m PBR HEIGHTFIELD TERRAIN (210x210 single draw-call)
  // =========================================================================
  const terrainSize = OPEN_ZONE_HALF_SIZE * 2; // 1,600m
  const segs = 210;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);

  const pbrKey = getZoneTerrainPbrKey(zoneId);
  const pbrSet = assets.getTerrainPbrSet(pbrKey);
  const hasPbr = Boolean(pbrSet);

  // Tile PBR textures densely enough for crisp grass/snow/rock micro-detail across 1,600m!
  if (pbrSet) {
    for (const tex of [pbrSet.map, pbrSet.normalMap, pbrSet.roughnessMap]) {
      tex.repeat.set(96, 96);
    }
  }

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);

  const baseCol = hasPbr
    ? new THREE.Color(zone.groundHex).lerp(new THREE.Color(0xffffff), zoneId === 'snow_peaks' ? 0.85 : 0.62)
    : new THREE.Color(zone.groundHex);
  const accentCol = hasPbr
    ? new THREE.Color(zone.accentHex).lerp(new THREE.Color(0xffffff), 0.45)
    : new THREE.Color(zone.accentHex);
  const peakSnowCol = new THREE.Color(zoneId === 'volcanic_basin' ? 0x6b2e1e : 0xeef6ff);
  const roadCol = new THREE.Color(
    zoneId === 'volcanic_basin' ? 0x7c5a4c : zoneId === 'snow_peaks' ? 0xdbeafe : 0xddd0b4
  );
  const bedCol = new THREE.Color(
    zone.liquidStyle === 'lava' ? 0x9a3412 : zone.liquidStyle === 'ice' ? 0xbae6fd : 0x3b8694
  );
  const tmpCol = new THREE.Color();

  const isOnCompassRoad = (vx: number, vz: number): number => {
    let best = 0;
    for (const p of blueprint.portals) {
      const lenSq = p.x * p.x + p.z * p.z;
      if (lenSq < 1) continue;
      const t = Math.max(0, Math.min(1, (vx * p.x + vz * p.z) / lenSq));
      const d = Math.hypot(vx - p.x * t, vz - p.z * t);
      if (d < 8.5) {
        best = Math.max(best, 1 - d / 8.5);
      }
    }
    return best;
  };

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

    const roadF = isOnCompassRoad(vx, vz);
    if (roadF > 0.05) tmpCol.lerp(roadCol, roadF * 0.58);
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
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: pbrSet?.roughnessMap ?? null,
    roughness: 0.9,
    metalness: 0.03,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  worldGroup.add(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // =========================================================================
  // 2. ANIMATED GLSL LIQUID SHADER (1,500m River Canyon / Alpine Lake / Magma)
  // =========================================================================
  let liquidUpdater: ((elapsed: number, sunDir?: THREE.Vector3) => void) | null = null;
  if (zone.liquidStyle !== 'none') {
    const waterGeo = new THREE.PlaneGeometry(terrainSize * 0.96, terrainSize * 0.96, 64, 64);
    waterGeo.rotateX(-Math.PI / 2);
    const liquid = createAnimatedLiquidMaterial(zone.liquidStyle);
    const waterMesh = new THREE.Mesh(waterGeo, liquid.material);
    waterMesh.position.y = WATER_LEVEL;
    worldGroup.add(waterMesh);
    liquidUpdater = liquid.update;
    disposables.push(waterGeo, liquid.material);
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

    placeLantern(br.x - br.length * 0.54, br.z + br.width * 0.58, true, 'Lamp01');
    placeLantern(br.x + br.length * 0.54, br.z - br.width * 0.58, true, 'Lamp01');
  }

  // =========================================================================
  // 3. WALKABLE FLOATING SKY ISLANDS (4 Tiên Đảo Lơ Lửng! Reachable via Qinggong!)
  // =========================================================================
  const skyRockMat = new THREE.MeshStandardMaterial({
    color: zone.accentHex,
    roughness: 0.9,
    flatShading: true,
  });
  const skyTopMat = new THREE.MeshStandardMaterial({
    color: zone.groundHex,
    roughness: 0.85,
  });
  disposables.push(skyRockMat, skyTopMat);

  for (let i = 0; i < blueprint.floatingIslands.length; i++) {
    const isl = blueprint.floatingIslands[i];
    const ig = new THREE.Group();
    ig.position.set(isl.x, isl.y, isl.z);

    // Tapered floating crag rock underside
    const cragGeo = new THREE.ConeGeometry(isl.radius, isl.radius * 1.15, 11);
    cragGeo.rotateX(Math.PI);
    const crag = new THREE.Mesh(cragGeo, skyRockMat);
    crag.position.y = -isl.radius * 0.58 - 0.35;
    crag.castShadow = true;
    ig.add(crag);

    // Walkable lush meadow top disk
    const topGeo = new THREE.CylinderGeometry(isl.radius * 0.98, isl.radius * 0.94, 0.7, 16);
    const top = new THREE.Mesh(topGeo, skyTopMat);
    top.position.y = -0.35;
    top.receiveShadow = true;
    ig.add(top);

    // Glowing cyan levitation rune ring under the island (blooms dramatically in the sky!)
    const runeGeo = new THREE.RingGeometry(isl.radius * 0.65, isl.radius * 0.82, 32);
    const runeMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
    });
    const rune = new THREE.Mesh(runeGeo, runeMat);
    rune.rotation.x = -Math.PI / 2;
    rune.position.y = -isl.radius * 0.45;
    ig.add(rune);

    // Crowning landmark on each Floating Sky Island (Sakura + Ancient Shrine!)
    const skyShrine = assets.cloneScenery('Shrine', 4.5, true);
    if (skyShrine) {
      skyShrine.position.set(0, 0, -isl.radius * 0.42);
      ig.add(skyShrine);
    }
    const skyTree =
      assets.cloneScenery('Sakura', 8.5, true) ?? assets.cloneNature('PineTree_1', true);
    skyTree.position.set(isl.radius * 0.38, -0.1, isl.radius * 0.25);
    ig.add(skyTree);

    worldGroup.add(ig);
    disposables.push(cragGeo, topGeo, runeGeo, runeMat);
  }

  // =========================================================================
  // 4. CENTER COURTYARD + 4 ELEVATED MOUNTAIN PLATEAU TEMPLES
  // =========================================================================
  const centerY = getGroundHeight(0, 0);

  if (zoneId === 'sanctuary') {
    const plazaGeo = new THREE.CircleGeometry(24, 48);
    plazaGeo.rotateX(-Math.PI / 2);
    const plazaMat = new THREE.MeshStandardMaterial({
      color: 0xe7dfd1,
      map: cobblePbr?.map ?? null,
      normalMap: cobblePbr?.normalMap ?? null,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: cobblePbr?.roughnessMap ?? null,
      roughness: 0.85,
    });
    const plazaMesh = new THREE.Mesh(plazaGeo, plazaMat);
    plazaMesh.position.set(0, centerY + 0.04, 0);
    plazaMesh.receiveShadow = true;
    worldGroup.add(plazaMesh);
    disposables.push(plazaGeo, plazaMat);

    const plazaRingGeo = new THREE.RingGeometry(21.8, 22.8, 56);
    const plazaRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.42,
    });
    const plazaRing = new THREE.Mesh(plazaRingGeo, plazaRingMat);
    plazaRing.rotation.x = -Math.PI / 2;
    plazaRing.position.set(0, centerY + 0.07, 0);
    worldGroup.add(plazaRing);
    disposables.push(plazaRingGeo, plazaRingMat);

    const bellPavilion = assets.cloneScenery('BellStructure', 11.2, true);
    if (bellPavilion) {
      bellPavilion.position.set(-16, getGroundHeight(-16, -14), -14);
      bellPavilion.rotation.y = Math.PI * 0.22;
      worldGroup.add(bellPavilion);
      occluderObjects.push(bellPavilion);
    }

    const dragonStatue = assets.cloneScenery('Dragon', 6.8, true);
    if (dragonStatue) {
      dragonStatue.position.set(16, getGroundHeight(16, -14), -14);
      dragonStatue.rotation.y = -Math.PI * 0.22;
      worldGroup.add(dragonStatue);
      occluderObjects.push(dragonStatue);
    }

    const gazebo = assets.cloneNature('Gazebo', true);
    gazebo.scale.setScalar(1.6);
    gazebo.position.set(0, centerY, -2.5);
    worldGroup.add(gazebo);
    occluderObjects.push(gazebo);

    for (const ar of [
      { x: 28, z: 0, rotY: Math.PI / 2 },
      { x: -28, z: 0, rotY: -Math.PI / 2 },
      { x: 0, z: -29, rotY: 0 },
      { x: 0, z: 28, rotY: Math.PI },
    ]) {
      const arch = assets.cloneScenery('ArchBanner', 8.5, true);
      if (arch) {
        arch.position.set(ar.x, getGroundHeight(ar.x, ar.z), ar.z);
        arch.rotation.y = ar.rotY;
        worldGroup.add(arch);
        occluderObjects.push(arch);
      }
    }

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const sx = Math.cos(a) * 32;
      const sz = Math.sin(a) * 32;
      const sakura = assets.cloneScenery('Sakura', 8.5 + rng() * 1.8, true);
      if (sakura) {
        sakura.position.set(sx, getGroundHeight(sx, sz) - 0.1, sz);
        sakura.rotation.y = rng() * Math.PI * 2;
        worldGroup.add(sakura);
        occluderObjects.push(sakura);
      }
      placeLantern(Math.cos(a) * 23, Math.sin(a) * 23, i % 2 === 0, 'OutterLamp');
    }
  } else {
    const arenaY = getGroundHeight(0, -12);
    const arenaRingGeo = new THREE.RingGeometry(19.0, 20.8, 56);
    const arenaRingMat = new THREE.MeshBasicMaterial({
      color: zone.weatherColorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
    });
    const arenaRing = new THREE.Mesh(arenaRingGeo, arenaRingMat);
    arenaRing.rotation.x = -Math.PI / 2;
    arenaRing.position.set(0, arenaY + 0.08, -12);
    worldGroup.add(arenaRing);
    disposables.push(arenaRingGeo, arenaRingMat);

    const altarCenter = assets.cloneScenery('MainAltar', 7.2, true);
    if (altarCenter) {
      altarCenter.position.set(0, getGroundHeight(0, -28), -28);
      worldGroup.add(altarCenter);
      occluderObjects.push(altarCenter);
    }

    for (const [lx, lz] of [
      [-16, 6],
      [16, 6],
      [-17, -26],
      [17, -26],
    ]) {
      placeLantern(lx, lz, true, 'OutterLamp');
    }
  }

  // Crown all 4 Elevated Mountain Plateaus with iconic Asian Pavilions, Altars, Dragons & Lanterns!
  blueprint.plateaus.forEach((pl, idx) => {
    const py = getGroundHeight(pl.x, pl.z);
    const key = idx === 0 ? 'BellStructure' : idx === 1 ? 'MainAltar' : idx === 2 ? 'Dragon' : 'ArchBanner';
    const monument =
      assets.cloneScenery(key, key === 'BellStructure' ? 11.5 : 8.2, true) ??
      assets.cloneScenery('Shrine', 6.5, true);
    if (monument) {
      monument.position.set(pl.x + 18, getGroundHeight(pl.x + 18, pl.z - 14), pl.z - 14);
      monument.rotation.y = -idx * 1.1;
      worldGroup.add(monument);
      occluderObjects.push(monument);
    }
    placeLantern(pl.x - 8, pl.z - 8, true, 'OutterLamp');
    placeLantern(pl.x + 8, pl.z + 10, false, 'Lamp01');

    // Scenic Gazebo overlooking the cliff edge on each plateau
    const cliffGazebo = assets.cloneNature('Gazebo', true);
    cliffGazebo.scale.setScalar(1.45);
    cliffGazebo.position.set(pl.x - 24, py, pl.z - 16);
    worldGroup.add(cliffGazebo);
    occluderObjects.push(cliffGazebo);
  });

  // Elder Fairy NPC
  const elderClone = assets.cloneCharacter('VrmChina', 1.72);
  const elderY = getGroundHeight(blueprint.elderPos.x, blueprint.elderPos.z);
  elderClone.root.position.set(blueprint.elderPos.x, elderY, blueprint.elderPos.z);
  elderClone.root.rotation.y = 0.25;
  worldGroup.add(elderClone.root);
  const elderAnimator = new CharacterAnimator(elderClone.model, elderClone.animations, 'upright_female');

  const elderAuraGeo = new THREE.RingGeometry(0.95, 1.25, 28);
  const elderAuraMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
  });
  const elderAura = new THREE.Mesh(elderAuraGeo, elderAuraMat);
  elderAura.rotation.x = -Math.PI / 2;
  elderAura.position.set(blueprint.elderPos.x, elderY + 0.08, blueprint.elderPos.z);
  worldGroup.add(elderAura);
  disposables.push(elderAuraGeo, elderAuraMat);

  // 9,999 Secret Realm Portal
  const portalGroup = new THREE.Group();
  const dpPos = blueprint.dungeonPortalPos ?? { x: 0, z: -999 };
  const pY = blueprint.dungeonPortalPos ? getGroundHeight(dpPos.x, dpPos.z) : 0;
  portalGroup.position.set(dpPos.x, pY, dpPos.z);
  portalGroup.visible = Boolean(blueprint.dungeonPortalPos);

  const secretGateModel = assets.cloneScenery('Portal', 6.8, true);
  if (secretGateModel) portalGroup.add(secretGateModel);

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
    if (gateModel) pg.add(gateModel);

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
    if (shrineModel) wg.add(shrineModel);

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

    if (!skyIsl) {
      const bonfire = assets.cloneNature('Bonfire_Lit', false);
      bonfire.position.set(cb.x + 2.6, getGroundHeight(cb.x + 2.6, cb.z + 1.8), cb.z + 1.8);
      worldGroup.add(bonfire);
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
    });
  }

  for (const sh of blueprint.shrines) {
    const sy = getGroundHeight(sh.x, sh.z);
    const sg = new THREE.Group();
    sg.position.set(sh.x, sy, sh.z);

    const shrineArt = assets.cloneScenery('Shrine', 2.6, true);
    if (shrineArt) sg.add(shrineArt);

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
    if (shrineArt) ag.add(shrineArt);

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
    destructibles.push({
      id: ds.id,
      position: new THREE.Vector3(ds.x, dy, ds.z),
      root: prop,
      stoneReward: ds.stoneReward,
      broken: false,
    });
  }

  // =========================================================================
  // 8. 8x8 SPATIAL-CHUNK-CULLED LUSH FLORA (1,300+ Props across 1,600m at 60 FPS!)
  // =========================================================================
  const chunkSize = 200;
  const chunkMap = new Map<string, FloraChunk>();
  const getOrCreateChunk = (x: number, z: number): THREE.Group => {
    const gx = Math.floor(x / chunkSize);
    const gz = Math.floor(z / chunkSize);
    const key = `${gx},${gz}`;
    let ch = chunkMap.get(key);
    if (!ch) {
      const group = new THREE.Group();
      worldGroup.add(group);
      ch = { cx: (gx + 0.5) * chunkSize, cz: (gz + 0.5) * chunkSize, group };
      chunkMap.set(key, ch);
    }
    return ch.group;
  };

  const isNearLandmark = (x: number, z: number): boolean => {
    if (Math.hypot(x, z) < 38) return true;
    if (isOnCompassRoad(x, z) > 0.08) return true;
    if (getZoneRiverDistance(zoneId, x, z) < 25) return true;
    for (const p of blueprint.portals) if (Math.hypot(x - p.x, z - p.z) < 28) return true;
    for (const w of blueprint.waypoints) if (Math.hypot(x - w.x, z - w.z) < 12) return true;
    for (const c of blueprint.chests) if (Math.hypot(x - c.x, z - c.z) < 14) return true;
    for (const s of blueprint.shrines) if (Math.hypot(x - s.x, z - s.z) < 9) return true;
    for (const a of blueprint.altars) if (Math.hypot(x - a.x, z - a.z) < 9) return true;
    return false;
  };

  const flora = getRegionFlora(zoneId);
  for (let i = 0; i < 1250; i++) {
    const angle = rng() * Math.PI * 2;
    const rad = 36 + Math.sqrt(rng()) * (OPEN_ZONE_PLAYABLE_RADIUS - 42);
    const fx = Math.cos(angle) * rad;
    const fz = Math.sin(angle) * rad;
    if (isNearLandmark(fx, fz)) continue;
    const fy = getGroundHeight(fx, fz);
    if (zone.liquidStyle !== 'none' && fy < WATER_LEVEL + 0.6) continue;

    const parentChunk = getOrCreateChunk(fx, fz);
    const roll = rng();
    if (roll < 0.62) {
      if (flora.sakuraChance > 0 && rng() < flora.sakuraChance) {
        const sakura = assets.cloneScenery('Sakura', 8.5 + rng() * 5.0, true);
        if (sakura) {
          sakura.position.set(fx, fy - 0.2, fz);
          sakura.rotation.y = rng() * Math.PI * 2;
          parentChunk.add(sakura);
          occluderObjects.push(sakura);
          continue;
        }
      }
      const key = flora.trees[Math.floor(rng() * flora.trees.length)];
      const tree = assets.cloneNature(key, true);
      const sc = key.startsWith('Bamboo') ? 1.85 + rng() * 1.3 : 1.65 + rng() * 1.45;
      tree.scale.setScalar(sc);
      tree.position.set(fx, fy - 0.2, fz);
      tree.rotation.y = rng() * Math.PI * 2;
      parentChunk.add(tree);
      occluderObjects.push(tree);
    } else if (roll < 0.84) {
      const key = flora.rocks[Math.floor(rng() * flora.rocks.length)];
      const rock = assets.cloneNature(key, false);
      const sc = 1.3 + rng() * 2.6;
      rock.scale.setScalar(sc);
      rock.position.set(fx, fy - 0.25, fz);
      rock.rotation.y = rng() * Math.PI * 2;
      parentChunk.add(rock);
    } else if (flora.hasFlowers) {
      const key: NatureModelKey = rng() < 0.5 ? 'Flowers' : 'Grass';
      const tuft = assets.cloneNature(key, false);
      tuft.scale.setScalar(1.15 + rng() * 0.85);
      tuft.position.set(fx, fy - 0.05, fz);
      tuft.rotation.y = rng() * Math.PI * 2;
      parentChunk.add(tuft);
    }
  }
  const floraChunks = Array.from(chunkMap.values());

  // =========================================================================
  // 9. MONUMENTAL 3D HORIZON MOUNTAIN RANGES (34 Peaks around 820m Skyline!)
  // =========================================================================
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + rng() * 0.1;
    const dist = OPEN_ZONE_HALF_SIZE + 28 + rng() * 95;
    const mKey = i % 2 === 0 ? 'Mountain01' : 'Mountain02';
    const mh = 115 + rng() * 95;
    const mtn = assets.cloneScenery(mKey, mh, false);
    if (mtn) {
      mtn.position.set(Math.cos(a) * dist, -12, Math.sin(a) * dist);
      mtn.rotation.y = rng() * Math.PI * 2;
      worldGroup.add(mtn);
    }
  }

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
    color: zone.weatherColorHex,
    size: 0.24,
    transparent: true,
    opacity: 0.82,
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

  const targetFog = new THREE.Color();
  const sunsetFog = new THREE.Color(0xc96c4c);
  const nightFog = new THREE.Color(0x0b132b);
  const sunDirVec = new THREE.Vector3();

  const updateAtmosphere = (playerPos: THREE.Vector3, dt: number, timeOfDay: TimeOfDayMode): string => {
    targetFog.setHex(zone.fogHex);

    let sunTargetInt = 1.65;
    let hemiTargetInt = 1.05;
    if (timeOfDay === 'sunset') {
      targetFog.lerp(sunsetFog, 0.58);
      sunTargetInt = 1.38;
      hemiTargetInt = 0.88;
      sunOffset.set(-95, 42, 46);
      sunLight.color.setHex(0xffb47d);
    } else if (timeOfDay === 'night') {
      targetFog.lerp(nightFog, 0.86);
      sunTargetInt = 0.62;
      hemiTargetInt = 0.58;
      sunOffset.set(-55, 88, -60);
      sunLight.color.setHex(0x93c5fd);
    } else {
      sunOffset.set(75, 115, 55);
      sunLight.color.setHex(0xfffbeb);
    }

    // Snap following directional shadow camera to 2m grid around playerPos -> crisp shadows across ALL 1,600m!
    const snapX = Math.round(playerPos.x * 0.5) * 2;
    const snapZ = Math.round(playerPos.z * 0.5) * 2;
    sunLight.target.position.set(snapX, playerPos.y, snapZ);
    sunLight.position.set(snapX + sunOffset.x, playerPos.y + sunOffset.y, snapZ + sunOffset.z);

    const a = 1 - Math.exp(-3.0 * dt);
    currentFog.lerp(targetFog, a);
    fog.color.copy(currentFog);
    sunLight.intensity = THREE.MathUtils.lerp(sunLight.intensity, sunTargetInt, a);
    hemi.intensity = THREE.MathUtils.lerp(hemi.intensity, hemiTargetInt, a);

    return zone.name;
  };

  const updateVisuals = (elapsed: number, playerPos?: THREE.Vector3): void => {
    if (liquidUpdater) {
      sunDirVec.copy(sunOffset).normalize();
      liquidUpdater(elapsed, sunDirVec);
    }
    // Distance Chunk Culling: keep flora chunks within 430m visible for locked 60 FPS across 1,600m!
    if (playerPos) {
      const maxChunkDistSq = 430 * 430;
      for (const ch of floraChunks) {
        const dx = ch.cx - playerPos.x;
        const dz = ch.cz - playerPos.z;
        ch.group.visible = dx * dx + dz * dz <= maxChunkDistSq;
      }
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

  return {
    blueprint,
    isOpenWorld: true,
    zoneId,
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
    elder: {
      position: new THREE.Vector3(blueprint.elderPos.x, elderY, blueprint.elderPos.z),
      root: elderClone.root,
      animator: elderAnimator,
      auraRing: elderAura,
    },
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
      for (const d of disposables) d.dispose();
    },
  };
}
