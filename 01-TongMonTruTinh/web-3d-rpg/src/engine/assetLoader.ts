import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { cloneRig } from './rigClone';
import { assignShadowMaterial } from './shaderStability';
import { clusterDecimate } from './meshDecimate';
import { applyFoliageWindShader } from './stylizedShaders';
import { addCharacterOutline, disposeOutlineBatches, toonifyCharacterMesh } from './toonCharacter';
import {
  type CharacterModelKey,
  type SharedAnimKey,
  type DungeonModelKey,
  type NatureModelKey,
  CHARACTER_PATHS,
  ANIM_PATHS,
  DUNGEON_PATHS,
  NATURE_PATHS,
  type SceneryModelKey,
  SCENERY_PATHS,
  type TerrainPbrKey,
  getGroundLayerKeys,
} from '../data/assetManifest';
import type { OpenWorldRegionId } from '../core/openWorldGenerator';
import { packGroundLayers } from './world/groundLayers';
import { applyStonePaint } from './world/stonePaint';
import {
  VRM_HUMAN_TO_MIXAMO,
  type MixamoRestPoseData,
  normalizeBoneName,
  extractMixamoRestPose,
  type RetargetOptions,
  extractBindPoseOffsets,
  retargetClipForModel,
} from './retarget';

export interface TerrainPbrSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

export interface HdriEnvSet {
  skyTexture: THREE.Texture;
  envMap: THREE.Texture;
}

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

interface SharedAnimData {
  clip: THREE.AnimationClip;
  restPose: MixamoRestPoseData;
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
async function fixCharacterMaterialsAsync(root: THREE.Object3D, isAnimeHero = false, faceAxis: 1 | -1 = 1): Promise<void> {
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
    toonifyCharacterMesh(mesh, isAnimeHero ? 0.42 : 0.3, faceAxis);
  }
}

/** Scanned rocks and trunks ship with 20-50k triangles; leaf cards are left alone. */
function decimateScan(mesh: THREE.Mesh, mats: readonly THREE.Material[], isPlant: boolean): void {
  const vertices = mesh.geometry.attributes.position?.count ?? 0;
  if (vertices < 2500) return;
  const isBark = mats.some((m) => /trunk|bark|wood|branch/i.test(m.name));
  const isCutOut = mats.some((m) => m.transparent || m.alphaTest > 0 || /leaf|leaves|twig|needle|fern|shrub|moss/i.test(m.name));
  if (isCutOut && !isBark && isPlant) return;
  if (isPlant && !isBark) return;
  mesh.geometry = clusterDecimate(mesh.geometry, isPlant ? 320 : 34);
}

/** Gives every material of a rock, or only the one called `only`, the stone colour of the zone. */
function paintStones(rock: THREE.Object3D, only?: string): void {
  const seen = new Set<THREE.Material>();
  rock.traverse((o) => {
    const { material } = o as THREE.Mesh;
    for (const m of Array.isArray(material) ? material : material ? [material] : []) {
      if (seen.has(m) || (only && m.name !== only)) continue;
      seen.add(m);
      applyStonePaint(m);
    }
  });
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
  private readonly imageLoader = new THREE.ImageLoader();
  private groundLayers: { zoneId: OpenWorldRegionId; texture: THREE.DataArrayTexture } | null = null;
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
          if (key.startsWith('Rock_')) paintStones(gltf.scene, 'Rock');
          this.natureCache.set(key, gltf.scene);
        } catch (err) {
          console.warn(`[AssetLibrary] Failed nature prop "${key}":`, err);
        } finally {
          bump(key);
        }
      })
    );

    await Promise.all([loadCoreChars, loadAnims, loadDungeon, loadNature]);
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
          if (/^Ph(Rock|Boulder)/.test(k)) paintStones(gltf.scene);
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

  /** Packs the ground images of a zone into one array texture; only the last zone's stays loaded. */
  async loadGroundLayers(zoneId: OpenWorldRegionId): Promise<void> {
    if (this.groundLayers?.zoneId === zoneId) return;
    const images = await Promise.all(
      getGroundLayerKeys(zoneId).map((key) =>
        Promise.all(['diff', 'nor', 'rough'].map((part) => this.imageLoader.loadAsync(`/textures/terrain/${key}_${part}.jpg`)))
      )
    ).catch((err: unknown) => {
      console.warn(`[AssetLibrary] Failed ground layers of "${zoneId}":`, err);
      return null;
    });
    if (!images) return;
    this.groundLayers?.texture.dispose();
    this.groundLayers = { zoneId, texture: packGroundLayers(images) };
  }

  getGroundLayers(zoneId: OpenWorldRegionId): THREE.DataArrayTexture | null {
    return this.groundLayers?.zoneId === zoneId ? this.groundLayers.texture : null;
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

  private evictedModels: THREE.Object3D[] = [];

  /** Drops the oldest character models not in keepKeys; `flushEvictedCharacters` frees their GPU memory. */
  trimCharacterCache(keepKeys: ReadonlySet<CharacterModelKey>, maxCached = 8): void {
    if (this.charCache.size <= maxCached) return;
    for (const [key, cached] of this.charCache.entries()) {
      if (this.charCache.size <= maxCached) break;
      if (keepKeys.has(key) || this.customCharBackup.has(key)) continue;
      this.evictedModels.push(cached.scene);
      this.charCache.delete(key);
      this.charMetricsCache.delete(key);
      this.retargetedAnimCache.delete(key);
    }
  }

  /**
   * Frees models dropped by `trimCharacterCache` once no clone in `scene` draws them any more.
   * Disposing earlier makes three.js upload the same data again and then lose track of it.
   */
  flushEvictedCharacters(scene: THREE.Object3D): void {
    if (this.evictedModels.length === 0) return;
    const inUse = new Set<THREE.BufferGeometry>();
    scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) inUse.add((o as THREE.Mesh).geometry);
    });
    this.evictedModels = this.evictedModels.filter((model) => {
      let used = false;
      model.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && inUse.has((o as THREE.Mesh).geometry)) used = true;
      });
      if (used) return true;
      disposeOutlineBatches(model);
      model.traverse((obj) => {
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
      return false;
    });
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
    await fixCharacterMaterialsAsync(gltf.scene, true, vrmSpec === 'vrm0' ? -1 : 1);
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
        await fixCharacterMaterialsAsync(
          scene,
          key.startsWith('Vrm') || key.startsWith('Sf') || key === 'VRoid',
          vrmSpec === 'vrm0' ? -1 : 1
        );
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
        if (isPhotogrammetry) decimateScan(mesh, mats, enableWindFoliage);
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

    const cloned = cloneRig(cached.scene);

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

    addCharacterOutline(cloned, cached.scene);
    cloned.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) assignShadowMaterial(o as THREE.SkinnedMesh);
    });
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
