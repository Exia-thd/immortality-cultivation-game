import * as THREE from 'three';
import { disposeSkeletons } from '../engine/disposal';
import { mergeRigidParts } from '../engine/world/staticBatcher';
import { tr } from '../core/i18n';
import { getZoneTerrainHeight, OpenWorldRegionId, WATER_LEVEL } from '../core/openWorldGenerator';
import { ENCOUNTER_NPC_ID, ESCORT_NPC_ID, getZoneNpcs, HERB_NODES, HERB_RESPAWN_SECONDS, NpcPlacementSpec, NPCS } from '../data/quests/npcs';
import { ENCOUNTER_QUEST_ID, ESCORT_DESTINATION, ESCORT_QUEST_ID } from '../data/quests/quests';
import { CharacterAnimator } from '../engine/animator';
import type { AssetLibrary } from '../engine/assetLoader';
import type { CharacterModelKey } from '../data/assetManifest';
import { createContactShadowMesh } from '../engine/stylizedShaders';
import type { WorldBuildResult } from '../engine/worldTypes';
import type { EnemyEntity } from './enemyController';
import type { ObjectiveMarker, QuestOrchestrator } from './questOrchestrator';

const ESCORT_MAX_HP = 100;
const ESCORT_SPEED = 7.6;
const ENCOUNTER_MIN_DIST = 200;
const ENCOUNTER_CHANCE_PER_MINUTE = 0.15;
const MAX_BEAMS = 3;

interface NpcInstance {
  spec: NpcPlacementSpec;
  root: THREE.Group;
  animator: CharacterAnimator | null;
  badge: THREE.Sprite;
  badgeKind: '!' | '?' | null;
}

interface HerbNode {
  root: THREE.Object3D;
  position: THREE.Vector3;
  respawnAt: number;
}

export interface QuestInteraction {
  label: string;
  distance: number;
  action: () => void;
}

export interface QuestWorldCallbacks {
  onTalk: (npc: NpcPlacementSpec) => void;
  onGatherHerb: (pos: THREE.Vector3) => void;
  onEscortArrived: () => void;
  onEscortLost: () => void;
}

export function getZoneNpcModelKeys(zoneId: OpenWorldRegionId): CharacterModelKey[] {
  return NPCS.filter((n) => n.zoneId === zoneId && n.modelKey).map((n) => n.modelKey as CharacterModelKey);
}

function createBadgeTexture(char: string, color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.font = '900 54px serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 8;
  g.strokeStyle = 'rgba(15,23,42,0.9)';
  g.strokeText(char, 32, 34);
  g.fillStyle = color;
  g.fillText(char, 32, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** NPCs, herb nodes, objective beams, the escort and the random encounter of the current open zone. */
export class QuestWorld {
  private readonly group = new THREE.Group();
  private readonly npcs: NpcInstance[] = [];
  private readonly herbs: HerbNode[] = [];
  private readonly beams: THREE.Mesh[] = [];
  private readonly badgeTex: Record<'!' | '?', THREE.CanvasTexture>;
  private world: WorldBuildResult | null = null;
  private zoneId: OpenWorldRegionId = 'sanctuary';
  private badgeTimer = 0;
  private hour: 'day' | 'sunset' | 'night' | null = null;
  private markers: ObjectiveMarker[] = [];
  escortHp = ESCORT_MAX_HP;

  constructor(
    scene: THREE.Scene,
    private readonly assets: AssetLibrary,
    private readonly quests: QuestOrchestrator,
    private readonly cb: QuestWorldCallbacks
  ) {
    this.badgeTex = { '!': createBadgeTexture('!', '#fbbf24'), '?': createBadgeTexture('?', '#7dd3fc') };
    const beamGeo = new THREE.CylinderGeometry(0.45, 0.45, 60, 12, 1, true);
    beamGeo.translate(0, 30, 0);
    for (let i = 0; i < MAX_BEAMS; i++) {
      const beam = new THREE.Mesh(
        beamGeo,
        new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
      );
      beam.visible = false;
      this.beams.push(beam);
      this.group.add(beam);
    }
    scene.add(this.group);
  }

  clear(): void {
    for (const n of this.npcs) this.removeNpc(n);
    this.npcs.length = 0;
    for (const h of this.herbs) this.group.remove(h.root);
    this.herbs.length = 0;
    for (const b of this.beams) b.visible = false;
    this.markers = [];
    this.world = null;
  }

  build(world: WorldBuildResult, zoneId: OpenWorldRegionId): void {
    this.clear();
    this.world = world;
    this.zoneId = zoneId;
    this.escortHp = ESCORT_MAX_HP;
    for (const spec of getZoneNpcs(zoneId)) {
      if (this.quests.meets(spec.when)) this.placeNpc(spec, spec.x, spec.z);
    }
    if (zoneId === 'sanctuary') {
      for (const node of HERB_NODES) this.placeHerb(node.x, node.z);
    }
    this.badgeTimer = 0;
    this.hour = null;
  }

  setTimeOfDay(hour: 'day' | 'sunset' | 'night'): void {
    if (hour === this.hour) return;
    this.hour = hour;
    for (const n of this.npcs) n.root.visible = !n.spec.hours || n.spec.hours.includes(hour);
  }

  getMarkers(): readonly ObjectiveMarker[] {
    return this.markers;
  }

  findInteraction(playerPos: THREE.Vector3): QuestInteraction | null {
    let best: QuestInteraction | null = null;
    const consider = (distance: number, maxDist: number, label: string, action: () => void) => {
      if (distance < maxDist && (!best || distance < best.distance)) best = { label, distance, action };
    };
    for (const n of this.npcs) {
      if (!n.root.visible) continue;
      const name = tr(n.spec.name.vi, n.spec.name.en);
      const verb = n.spec.modelKey ? tr('Nói chuyện', 'Talk to') : tr('Xem', 'Read');
      consider(playerPos.distanceTo(n.root.position), 3.2, `[E] ${verb} ${name}`, () => this.cb.onTalk(n.spec));
    }
    for (const h of this.herbs) {
      if (!h.root.visible) continue;
      consider(playerPos.distanceTo(h.position), 2.6, tr('[E] Hái Linh Thảo', '[E] Gather Spirit Herb'), () => {
        h.root.visible = false;
        h.respawnAt = HERB_RESPAWN_SECONDS;
        this.cb.onGatherHerb(h.position);
      });
    }
    return best;
  }

  update(dt: number, elapsed: number, playerPos: THREE.Vector3, enemies: readonly EnemyEntity[]): void {
    if (!this.world) return;
    for (const n of this.npcs) {
      n.animator?.update(dt);
      n.badge.position.y = (n.spec.height ?? 2.2) + 0.55 + Math.sin(elapsed * 3) * 0.06;
    }
    for (const h of this.herbs) {
      if (h.root.visible) h.root.rotation.y += dt * 0.6;
      else if ((h.respawnAt -= dt) <= 0) h.root.visible = true;
    }

    this.badgeTimer -= dt;
    if (this.badgeTimer <= 0) {
      this.badgeTimer = 0.4;
      this.refreshBadgesAndMarkers();
    }
    for (let i = 0; i < this.beams.length; i++) {
      const m = this.markers[i];
      const beam = this.beams[i];
      const dist = m ? Math.hypot(m.x - playerPos.x, m.z - playerPos.z) : 0;
      beam.visible = Boolean(m) && dist > 10;
      if (!beam.visible) continue;
      // Keep the shaft readable from afar without filling the screen up close.
      const width = Math.min(5, 1 + dist / 90);
      beam.scale.set(width, 1, width);
      (beam.material as THREE.MeshBasicMaterial).opacity = 0.16 + Math.sin(elapsed * 2.2) * 0.04;
    }

    this.updateEscort(dt, playerPos, enemies);
    this.updateEncounter(dt, playerPos);
  }

  private refreshBadgesAndMarkers(): void {
    for (const n of this.npcs) {
      const kind = n.spec.id === ENCOUNTER_NPC_ID ? '!' : this.quests.npcBadge(n.spec.id);
      if (kind === n.badgeKind) continue;
      n.badgeKind = kind;
      n.badge.visible = kind !== null;
      if (kind) n.badge.material.map = this.badgeTex[kind];
      n.badge.material.needsUpdate = true;
    }
    this.markers = this.quests.pinnedMarkers(this.zoneId);
    const encounter = this.findNpc(ENCOUNTER_NPC_ID);
    if (encounter && this.quests.isActive(ENCOUNTER_QUEST_ID)) {
      this.markers.unshift({ questId: ENCOUNTER_QUEST_ID, zoneId: this.zoneId, x: encounter.root.position.x, z: encounter.root.position.z });
    }
    this.beams.forEach((beam, i) => {
      const m = this.markers[i];
      if (m) beam.position.set(m.x, this.world!.getGroundHeight(m.x, m.z), m.z);
    });
  }

  private updateEscort(dt: number, playerPos: THREE.Vector3, enemies: readonly EnemyEntity[]): void {
    const npc = this.findNpc(ESCORT_NPC_ID);
    if (!npc?.animator) return;
    if (!this.quests.isActive(ESCORT_QUEST_ID)) {
      this.escortHp = ESCORT_MAX_HP;
      npc.animator.updateLocomotion(0);
      return;
    }
    const pos = npc.root.position;
    const dx = playerPos.x - pos.x;
    const dz = playerPos.z - pos.z;
    const dist = Math.hypot(dx, dz);
    const moving = dist > 3.2;
    if (moving) {
      const step = Math.min(dist - 2.6, ESCORT_SPEED * dt);
      pos.x += (dx / dist) * step;
      pos.z += (dz / dist) * step;
      npc.root.rotation.y = Math.atan2(dx, dz);
    }
    pos.y = Math.max(WATER_LEVEL, this.world!.getGroundHeight(pos.x, pos.z));
    npc.animator.updateLocomotion(moving ? 1 : 0);

    for (const e of enemies) {
      if (e.state === 'dead' || e.state === 'patrol') continue;
      if (Math.hypot(e.position.x - pos.x, e.position.z - pos.z) < 3.2) this.escortHp -= dt * 5;
    }
    if (this.escortHp <= 0) {
      this.escortHp = ESCORT_MAX_HP;
      this.returnHome(npc);
      this.cb.onEscortLost();
    } else if (Math.hypot(pos.x - ESCORT_DESTINATION.x, pos.z - ESCORT_DESTINATION.z) < ESCORT_DESTINATION.radius) {
      this.returnHome(npc);
      this.cb.onEscortArrived();
    }
  }

  private returnHome(npc: NpcInstance): void {
    const y = this.world!.getGroundHeight(npc.spec.x, npc.spec.z);
    npc.root.position.set(npc.spec.x, y, npc.spec.z);
    npc.root.rotation.y = npc.spec.rotY;
  }

  private updateEncounter(dt: number, playerPos: THREE.Vector3): void {
    const existing = this.findNpc(ENCOUNTER_NPC_ID);
    if (existing) {
      if (!this.quests.isActive(ENCOUNTER_QUEST_ID)) {
        this.removeNpc(existing);
        this.npcs.splice(this.npcs.indexOf(existing), 1);
      }
      return;
    }
    if (this.zoneId !== 'sanctuary' || Math.hypot(playerPos.x, playerPos.z) < ENCOUNTER_MIN_DIST) return;
    if (Math.random() > (ENCOUNTER_CHANCE_PER_MINUTE / 60) * dt) return;
    this.triggerEncounter(playerPos);
  }

  /** Places the wounded cultivator on dry land near the player and starts the timed quest. */
  triggerEncounter(playerPos: THREE.Vector3): boolean {
    if (this.findNpc(ENCOUNTER_NPC_ID) || !this.quests.canStart(ENCOUNTER_QUEST_ID)) return false;
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      const x = playerPos.x + Math.cos(a) * 24;
      const z = playerPos.z + Math.sin(a) * 24;
      if (getZoneTerrainHeight(this.zoneId, x, z) < WATER_LEVEL + 1) continue;
      this.placeNpc(NPCS.find((n) => n.id === ENCOUNTER_NPC_ID)!, x, z);
      return this.quests.start(ENCOUNTER_QUEST_ID);
    }
    return false;
  }

  private findNpc(id: string): NpcInstance | undefined {
    return this.npcs.find((n) => n.spec.id === id);
  }

  private placeNpc(spec: NpcPlacementSpec, x: number, z: number): void {
    const root = new THREE.Group();
    root.position.set(x, this.world!.getGroundHeight(x, z), z);
    root.rotation.y = spec.rotY;
    let animator: CharacterAnimator | null = null;
    if (spec.modelKey) {
      const cloned = this.assets.cloneCharacter(spec.modelKey, spec.height ?? 1.7);
      root.add(cloned.root);
      animator = new CharacterAnimator(cloned.model, cloned.animations, 'upright_female');
      const shadow = createContactShadowMesh(0.6, 0.5);
      shadow.position.y = 0.04;
      root.add(shadow);
    } else {
      root.add(createBountyBoard());
    }
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.badgeTex['!'], transparent: true, depthWrite: false }));
    badge.scale.setScalar(0.7);
    badge.visible = false;
    root.add(badge);
    this.group.add(root);
    this.npcs.push({ spec, root, animator, badge, badgeKind: null });
  }

  private removeNpc(n: NpcInstance): void {
    this.group.remove(n.root);
    disposeSkeletons(n.root);
    n.badge.material.dispose();
  }

  private placeHerb(x: number, z: number): void {
    const y = getZoneTerrainHeight(this.zoneId, x, z);
    if (y < WATER_LEVEL + 0.5) return;
    const root = new THREE.Group();
    root.add((herbPrototype ??= createHerb()).clone());
    root.position.set(x, y, z);
    this.group.add(root);
    this.herbs.push({ root, position: root.position.clone(), respawnAt: 0 });
  }
}

const herbLeafGeo = new THREE.ConeGeometry(0.09, 0.62, 5).translate(0, 0.31, 0);
const herbBulbGeo = new THREE.IcosahedronGeometry(0.11, 1);
const herbLeafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, emissive: 0x16a34a, emissiveIntensity: 0.35, roughness: 0.7 });
const herbBulbMat = new THREE.MeshStandardMaterial({ color: 0xbbf7d0, emissive: 0x4ade80, emissiveIntensity: 1.6 });

let herbPrototype: THREE.Object3D | null = null;

function createHerb(): THREE.Object3D {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(herbLeafGeo, herbLeafMat);
    leaf.rotation.set(0.5, (i / 5) * Math.PI * 2, 0, 'YXZ');
    g.add(leaf);
  }
  const bulb = new THREE.Mesh(herbBulbGeo, herbBulbMat);
  bulb.position.y = 0.62;
  g.add(bulb);
  mergeRigidParts(g);
  return g;
}

function createBountyBoard(): THREE.Object3D {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x5b3a21, roughness: 0.9 });
  const paper = new THREE.MeshStandardMaterial({ color: 0xe8d9b0, roughness: 1 });
  const add = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, rot = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.rotation.z = rot;
    mesh.castShadow = true;
    g.add(mesh);
  };
  add(0.14, 2.3, 0.14, -0.95, 1.15, 0, wood);
  add(0.14, 2.3, 0.14, 0.95, 1.15, 0, wood);
  add(1.9, 1.15, 0.08, 0, 1.45, 0, wood);
  add(2.3, 0.12, 0.5, 0, 2.32, 0, wood);
  add(0.5, 0.68, 0.02, -0.5, 1.48, 0.06, paper, 0.05);
  add(0.46, 0.6, 0.02, 0.1, 1.42, 0.06, paper, -0.07);
  add(0.42, 0.55, 0.02, 0.62, 1.52, 0.06, paper, 0.03);
  return g;
}
