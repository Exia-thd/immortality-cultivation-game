import * as THREE from 'three';
import { MAIN_COLOR, questColor, SIDE_COLOR } from '../core/quest/questColors';
import type { ObjectiveSpec, QuestType } from '../core/quest/questTypes';
import type { EliteAffix, EnemyKind } from '../core/types';
import type { EnemySpawnBlueprint } from '../core/worldTypes';
import { getZoneVillagers } from '../data/quests/village/villagers';
import { disposeSkeletons } from '../engine/disposal';
import { mergeRigidParts } from '../engine/world/staticBatcher';
import { tr } from '../core/i18n';
import { getZoneSurfaceHeight } from '../core/groundDetail';
import { getZoneTerrainHeight, OpenWorldRegionId, WATER_LEVEL } from '../core/openWorldGenerator';
import { ENCOUNTER_NPC_ID, ESCORT_NPC_ID, getZoneNpcs, HERB_NODES, HERB_RESPAWN_SECONDS, NpcPlacementSpec, NPCS } from '../data/quests/npcs';
import { ENCOUNTER_QUEST_ID, ESCORT_DESTINATION, ESCORT_QUEST_ID } from '../data/quests/quests';
import { CharacterAnimator } from '../engine/animator';
import type { AssetLibrary } from '../engine/assetLoader';
import type { CharacterModelKey } from '../data/assetManifest';
import { createContactShadowMesh } from '../engine/stylizedShaders';
import type { WorldBuildResult } from '../engine/worldTypes';
import type { EnemyEntity } from './enemyController';
import type { ObjectiveMarker, QuestBadge, QuestOrchestrator } from './questOrchestrator';
import { dropCastShadows, lookFrom, updateBystander, type AnimationClock } from './crowdLod';
import { createNameplate, disposeSprite } from './nameplate';
import { createQuestProp, disposeQuestProp } from './questProps';
import { QuestDeeds } from './questDeeds';
import { ResidentCrowd } from './residentCrowd';

const ESCORT_MAX_HP = 100;
const ESCORT_SPEED = 7.6;
const ENCOUNTER_MIN_DIST = 200;
const ENCOUNTER_CHANCE_PER_MINUTE = 0.15;
const MAX_BEAMS = 4;
/** Villagers are put into the scene when the player comes near and taken out again once well past. */
const VILLAGER_PLACE_RADIUS = 170;
const VILLAGER_REMOVE_RADIUS = 230;
/** With no side quest running, the closest person asking for help within this range gets a blue beam. */
const GIVER_BEAM_RADIUS = 450;

interface NpcInstance {
  spec: NpcPlacementSpec;
  root: THREE.Group;
  /** The character itself, or null for a notice board. */
  body: THREE.Object3D | null;
  clock: AnimationClock;
  animator: CharacterAnimator | null;
  badge: THREE.Sprite;
  plate: THREE.Sprite;
  badgeLook: string;
  streamed: boolean;
}

interface QuestProp {
  targetId: string;
  kind: 'clue' | 'incense';
  root: THREE.Group;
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
  /** The player examined a `clue:` target. */
  onExamine: (targetId: string, kind: 'clue' | 'incense', pos: THREE.Vector3) => void;
  /** Enemies waiting to be streamed in; named foes are added here. */
  pendingSpawns: () => EnemySpawnBlueprint[];
  onReinforcements: () => void;
  /** A mark, pack or walk of a quest is done; `key` is what the objective counts. */
  onDeed: (key: string, at: THREE.Vector3) => void;
  onNews: (message: string) => void;
  onEscortArrived: () => void;
  onEscortLost: () => void;
}

export function getZoneNpcModelKeys(zoneId: OpenWorldRegionId): CharacterModelKey[] {
  const keys = [...NPCS.filter((n) => n.zoneId === zoneId), ...getZoneVillagers(zoneId)].flatMap((n) => n.modelKey ?? []);
  return [...new Set<CharacterModelKey>(keys)];
}

const HUNT_RADIUS = 48;
const WAVE_SIZE = 4;
/** Seconds a cleared camp stays quiet before the next pack. */
const WAVE_REST = 4;

/** How many more demons an objective needs, or 0 when it is not about fighting whoever is there. */
export function foesWanted(spec: ObjectiveSpec, done: number): number {
  if (spec.kind === 'kill') return spec.tag ? 0 : spec.count - done;
  if (spec.kind === 'collect') return spec.itemId === 'yeu_dan_ha' ? spec.count : 0;
  return spec.kind === 'signal' && (spec.key === 'skill:hit' || spec.key === 'parry' || spec.key === 'execute') ? spec.count - done : 0;
}

const NEMESIS_AFFIXES: readonly EliteAffix[] = ['cuong_bao', 'thiet_giap', 'toc_hanh', 'huyet_thuc'];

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
  private readonly props: QuestProp[] = [];
  private readonly badgeTex: Record<string, THREE.CanvasTexture>;
  private givers: Array<{ x: number; z: number; color: string; giver: true }> = [];
  private giverTimer = 0;
  private world: WorldBuildResult | null = null;
  private zoneId: OpenWorldRegionId = 'sanctuary';
  private badgeTimer = 0;
  private hour: 'day' | 'sunset' | 'night' | null = null;
  private markers: ObjectiveMarker[] = [];
  private waveRest = 0;
  private waveCount = 0;
  private nearestGiver: { name: string; x: number; z: number } | null = null;
  private readonly residents: ResidentCrowd;
  private readonly deeds: QuestDeeds;
  escortHp = ESCORT_MAX_HP;

  constructor(
    scene: THREE.Scene,
    private readonly assets: AssetLibrary,
    private readonly quests: QuestOrchestrator,
    private readonly cb: QuestWorldCallbacks
  ) {
    this.residents = new ResidentCrowd(assets);
    this.deeds = new QuestDeeds(assets, quests, {
      spawnPack: (questId, x, z, count) => this.spawnPack(questId, x, z, count),
      isPending: (id) => cb.pendingSpawns().some((sp) => sp.id === id),
      onStep: cb.onDeed,
      onNews: cb.onNews,
    });
    this.group.add(this.residents.group, this.deeds.group);
    this.badgeTex = {};
    for (const color of [MAIN_COLOR, SIDE_COLOR]) for (const kind of ['!', '?']) this.badgeTex[kind + color] = createBadgeTexture(kind, color);
    const beamGeo = new THREE.CylinderGeometry(0.45, 0.45, 60, 12, 1, true);
    beamGeo.translate(0, 30, 0);
    for (let i = 0; i < MAX_BEAMS; i++) {
      const beam = new THREE.Mesh(
        beamGeo,
        new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, fog: false })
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
    for (const p of this.props) this.removeProp(p);
    this.props.length = 0;
    for (const b of this.beams) b.visible = false;
    this.markers = [];
    this.givers = [];
    this.nearestGiver = null;
    this.residents.clear();
    this.deeds.clear();
    this.world = null;
  }

  build(world: WorldBuildResult, zoneId: OpenWorldRegionId): void {
    this.clear();
    this.world = world;
    this.zoneId = zoneId;
    this.escortHp = ESCORT_MAX_HP;
    this.residents.build(world, zoneId);
    this.deeds.build(world, zoneId, getZoneNpcModelKeys(zoneId));
    for (const spec of getZoneNpcs(zoneId)) {
      if (this.quests.meets(spec.when)) this.placeNpc(spec, spec.x, spec.z);
    }
    if (zoneId === 'sanctuary') {
      for (const node of HERB_NODES) this.placeHerb(node.x, node.z);
    }
    this.badgeTimer = 0;
    this.giverTimer = 0;
    this.hour = null;
  }

  setTimeOfDay(hour: 'day' | 'sunset' | 'night'): void {
    if (hour === this.hour) return;
    this.hour = hour;
    this.residents.setHour(hour);
    for (const n of this.npcs) n.root.visible = !n.spec.hours || n.spec.hours.includes(hour);
  }

  /** The closest person with a side quest to give, or null while the player already has one to do. */
  getNearestGiver(): { name: string; x: number; z: number } | null {
    return this.nearestGiver;
  }

  /** How a deed of this quest is going, for the tracker. */
  deedStatus(questId: string): string {
    return this.deeds.status(questId);
  }

  getMarkers(): readonly ObjectiveMarker[] {
    return this.markers;
  }

  /** Objectives plus everyone in the zone with a quest to give, for the radar and the map. */
  getMapMarkers(): ReadonlyArray<{ x: number; z: number; color: string; giver?: boolean }> {
    return [...this.givers, ...this.markers];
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
      consider(playerPos.distanceTo(n.root.position), 3.2, `[E] ${verb} ${name}`, () => {
        if (n.streamed) n.root.rotation.y = Math.atan2(playerPos.x - n.root.position.x, playerPos.z - n.root.position.z);
        this.cb.onTalk(n.spec);
      });
    }
    const chat = this.residents.nearest(playerPos, 2.6);
    if (chat) consider(chat.distance, 2.6, chat.label, chat.action);
    for (const p of this.props) {
      const label = p.kind === 'incense' ? tr('[E] Thắp hương', '[E] Light incense') : tr('[E] Xem xét', '[E] Examine');
      consider(playerPos.distanceTo(p.root.position), 3.4, label, () => this.cb.onExamine(p.targetId, p.kind, p.root.position));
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

  update(dt: number, elapsed: number, playerPos: THREE.Vector3, enemies: readonly EnemyEntity[], camera: THREE.Camera): void {
    if (!this.world) return;
    lookFrom(camera);
    for (const n of this.npcs) {
      const away = n.root.position.distanceTo(playerPos);
      updateBystander(n.root, n.body, n.animator, n.clock, away, dt);
      // The mark grows with distance, so it can be spotted from the other side of a village.
      const size = Math.min(4.2, Math.max(0.85, away / 17));
      n.badge.scale.setScalar(size);
      n.badge.position.y = (n.spec.height ?? 2.2) + 0.72 + size / 2 + Math.sin(elapsed * 3) * 0.06;
      n.plate.visible = away < 34;
    }
    for (const h of this.herbs) {
      if (h.root.visible) h.root.rotation.y += dt * 0.6;
      else if ((h.respawnAt -= dt) <= 0) h.root.visible = true;
    }

    this.badgeTimer -= dt;
    if (this.badgeTimer <= 0) {
      this.badgeTimer = 0.4;
      this.streamVillagers(playerPos);
      this.deeds.refresh();
      this.refreshBadgesAndMarkers(playerPos);
      this.refreshProps();
      this.refreshNemeses(enemies);
      this.reinforceHunts(playerPos, enemies);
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
      (beam.material as THREE.MeshBasicMaterial).opacity = 0.3 + Math.sin(elapsed * 2.2) * 0.06;
    }

    this.residents.update(dt, playerPos);
    this.deeds.update(dt, elapsed, playerPos, enemies);
    this.updateEscort(dt, playerPos, enemies);
    this.updateEncounter(dt, playerPos);
  }

  /** After the camera has moved: what has to fit the screen. */
  placeBubbles(elapsed: number, camera: THREE.PerspectiveCamera): void {
    this.residents.placeBubbles(elapsed, camera);
  }

  /** One villager at most per call, so walking into a village never costs a frame. */
  private streamVillagers(playerPos: THREE.Vector3): void {
    for (let i = this.npcs.length - 1; i >= 0; i--) {
      const n = this.npcs[i];
      if (!n.streamed || Math.hypot(n.spec.x - playerPos.x, n.spec.z - playerPos.z) < VILLAGER_REMOVE_RADIUS) continue;
      this.removeNpc(n);
      this.npcs.splice(i, 1);
    }
    let next: NpcPlacementSpec | null = null;
    let nextDist = VILLAGER_PLACE_RADIUS;
    for (const spec of getZoneVillagers(this.zoneId)) {
      const d = Math.hypot(spec.x - playerPos.x, spec.z - playerPos.z);
      if (d >= nextDist || this.findNpc(spec.id)) continue;
      next = spec;
      nextDist = d;
    }
    if (next) this.placeNpc(next, next.x, next.z, true);
  }

  /** Places what active quests want examined in this zone and clears away what is done with. */
  private refreshProps(): void {
    const wanted = new Map<string, { kind: 'clue' | 'incense'; x: number; z: number; type: QuestType }>();
    for (const def of this.quests.activeQuests()) {
      const obj = this.quests.currentObjective(def.id);
      if (obj?.spec.kind !== 'interact' || !obj.spec.targetId.startsWith('clue:') || obj.marker?.zoneId !== this.zoneId) continue;
      wanted.set(obj.spec.targetId, { kind: obj.spec.prop ?? 'clue', x: obj.marker.x, z: obj.marker.z, type: def.type });
    }
    for (let i = this.props.length - 1; i >= 0; i--) {
      if (wanted.delete(this.props[i].targetId)) continue;
      this.removeProp(this.props[i]);
      this.props.splice(i, 1);
    }
    for (const [targetId, w] of wanted) {
      const root = createQuestProp(w.kind, questColor(w.type));
      root.position.set(w.x, this.world!.getGroundHeight(w.x, w.z), w.z);
      this.group.add(root);
      this.props.push({ targetId, kind: w.kind, root });
    }
  }

  private removeProp(p: QuestProp): void {
    this.group.remove(p.root);
    disposeQuestProp(p.root);
  }

  /** Keeps each named foe an active quest is after waiting at its marker, and no others. */
  private refreshNemeses(enemies: readonly EnemyEntity[]): void {
    const pending = this.cb.pendingSpawns();
    const wanted = new Set<string>();
    for (const def of this.quests.activeQuests()) {
      const obj = this.quests.currentObjective(def.id);
      if (obj?.spec.kind !== 'kill' || !obj.spec.tag?.startsWith('nemesis:') || obj.marker?.zoneId !== this.zoneId) continue;
      const id = obj.spec.tag;
      wanted.add(id);
      if (pending.some((sp) => sp.id === id) || enemies.some((e) => e.id === id && e.state !== 'dead')) continue;
      const { x, z } = obj.marker;
      const base = this.localDemon(x, z);
      if (!base) continue;
      const foe = obj.spec.foe;
      pending.push({
        ...base,
        id,
        x,
        z,
        hpScale: base.hpScale * (def.type === 'main' ? 4 : 2.6),
        atkScale: base.atkScale * 1.15,
        rewardScale: base.rewardScale * 2,
        xpScale: (base.xpScale ?? 1) * 2,
        eliteAffix: NEMESIS_AFFIXES[id.length % NEMESIS_AFFIXES.length],
        customName: foe ? tr(foe.vi, foe.en) : undefined,
      });
    }
    for (let i = pending.length - 1; i >= 0; i--) {
      if (pending[i].id.startsWith('nemesis:') && !wanted.has(pending[i].id)) pending.splice(i, 1);
    }
  }

  /** What usually lives around a spot; new foes there are made in its image. */
  private localDemon(x: number, z: number, kind?: EnemyKind): EnemySpawnBlueprint | null {
    let base: EnemySpawnBlueprint | null = null;
    let baseDist = Infinity;
    for (const sp of this.world!.blueprint.enemySpawns) {
      if (sp.kind === 'boss' || sp.kind === 'miniboss' || sp.eliteAffix) continue;
      const d = Math.hypot(sp.x - x, sp.z - z);
      if (d < baseDist) [base, baseDist] = [sp, d];
    }
    if (!base) return null;
    // Called to a camp that sleeps or lies in ambush, they come openly and as ordinary demons.
    const plain = { ...base, held: undefined, bulk: undefined, patrolRadius: undefined };
    return kind ? { ...plain, kind, modelKeyOverride: undefined } : plain;
  }

  /** While a hunt is on, its camp never stays empty: the next pack walks in from the edge. */
  private reinforceHunts(playerPos: THREE.Vector3, enemies: readonly EnemyEntity[]): void {
    const pending = this.cb.pendingSpawns();
    this.waveRest = Math.max(0, this.waveRest - 0.4);
    if (this.waveRest > 0) return;
    for (const def of this.quests.activeQuests()) {
      const obj = this.quests.currentObjective(def.id);
      if (!obj?.marker || obj.marker.zoneId !== this.zoneId) continue;
      const left = foesWanted(obj.spec, this.quests.progress.journal.quests[def.id].progress[obj.id] ?? 0);
      const { x, z } = obj.marker;
      if (left <= 0 || Math.hypot(playerPos.x - x, playerPos.z - z) > HUNT_RADIUS) continue;
      const near = (p: { x: number; z: number }): boolean => Math.hypot(p.x - x, p.z - z) < HUNT_RADIUS;
      if (pending.some(near) || enemies.some((e) => e.state !== 'dead' && near(e.position))) continue;
      const kind = obj.spec.kind === 'kill' ? obj.spec.enemyKind : undefined;
      if (this.spawnPack(def.id, x, z, Math.min(WAVE_SIZE, Math.max(2, left)), kind).length === 0) continue;
      this.waveRest = WAVE_REST;
      this.cb.onReinforcements();
      return;
    }
  }

  /** Demons of the neighbourhood walk in from one side of a spot. */
  private spawnPack(questId: string, x: number, z: number, size: number, kind?: EnemyKind): string[] {
    const base = this.localDemon(x, z, kind);
    if (!base) return [];
    const ids: string[] = [];
    const turn = Math.random() * Math.PI * 2;
    for (let i = 0; i < size; i++) {
      const a = turn + (i / size) * 1.8;
      let d = 17;
      while (d > 1 && getZoneTerrainHeight(this.zoneId, x + Math.cos(a) * d, z + Math.sin(a) * d) < WATER_LEVEL + 0.7) d -= 2;
      const id = `wave:${questId}:${this.waveCount++}`;
      this.cb.pendingSpawns().push({ ...base, id, x: x + Math.cos(a) * d, z: z + Math.sin(a) * d });
      ids.push(id);
    }
    return ids;
  }

  private refreshBadgesAndMarkers(playerPos: THREE.Vector3): void {
    for (const n of this.npcs) {
      const badge: QuestBadge | null = n.spec.id === ENCOUNTER_NPC_ID ? { kind: '!', type: 'encounter' } : this.quests.npcBadge(n.spec.id);
      const look = badge ? badge.kind + questColor(badge.type) : '';
      if (look === n.badgeLook) continue;
      n.badgeLook = look;
      n.badge.visible = badge !== null;
      if (badge) n.badge.material.map = this.badgeTex[look];
      n.badge.material.needsUpdate = true;
    }
    this.markers = this.quests.pinnedMarkers(this.zoneId).flatMap((m) => {
      const at = m.via ? undefined : this.deeds.place(m.questId);
      return at === undefined ? [m] : at ? [{ ...m, x: at.x, z: at.z }] : [];
    });
    const guide = this.quests.guideMarker(this.zoneId);
    if (guide) this.markers.push(guide);
    const near = this.nearestGiver;
    if (!guide && near && Math.hypot(near.x - playerPos.x, near.z - playerPos.z) < GIVER_BEAM_RADIUS) {
      this.markers.push({ questId: '', zoneId: this.zoneId, x: near.x, z: near.z, type: 'side', color: SIDE_COLOR });
    }
    this.giverTimer -= 0.4;
    if (this.giverTimer <= 0) {
      this.giverTimer = 2;
      this.givers = [...getZoneNpcs(this.zoneId).filter((n) => this.quests.meets(n.when)), ...getZoneVillagers(this.zoneId)].flatMap((n) => {
        const badge = this.quests.npcBadge(n.id);
        return badge?.kind === '!' ? [{ x: n.x, z: n.z, color: questColor(badge.type), giver: true as const }] : [];
      });
      const busy = this.quests.activeQuests().some((d) => d.type !== 'main');
      const offer = busy ? undefined : this.quests.villageOffers(this.zoneId, playerPos.x, playerPos.z)[0];
      this.nearestGiver = offer ? { name: tr(offer.npc.name.vi, offer.npc.name.en), x: offer.npc.x, z: offer.npc.z } : null;
    }
    const encounter = this.findNpc(ENCOUNTER_NPC_ID);
    if (encounter && this.quests.isActive(ENCOUNTER_QUEST_ID)) {
      this.markers.unshift({ questId: ENCOUNTER_QUEST_ID, zoneId: this.zoneId, x: encounter.root.position.x, z: encounter.root.position.z, type: 'encounter', color: SIDE_COLOR });
    }
    this.beams.forEach((beam, i) => {
      const m = this.markers[i];
      if (!m) return;
      beam.position.set(m.x, this.world!.getGroundHeight(m.x, m.z), m.z);
      (beam.material as THREE.MeshBasicMaterial).color.set(m.color);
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

  private placeNpc(spec: NpcPlacementSpec, x: number, z: number, streamed = false): void {
    const root = new THREE.Group();
    root.position.set(x, this.world!.getGroundHeight(x, z), z);
    root.rotation.y = spec.rotY;
    let animator: CharacterAnimator | null = null;
    let body: THREE.Object3D | null = null;
    if (spec.modelKey) {
      const cloned = this.assets.cloneCharacter(spec.modelKey, spec.height ?? 1.7);
      body = cloned.root;
      dropCastShadows(body);
      root.add(body);
      animator = new CharacterAnimator(cloned.model, cloned.animations, 'upright_female');
      const shadow = createContactShadowMesh(0.6, 0.5);
      shadow.position.y = 0.04;
      root.add(shadow);
    } else {
      root.add(createBountyBoard());
    }
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.badgeTex[`!${SIDE_COLOR}`], transparent: true, depthWrite: false }));
    badge.scale.setScalar(0.7);
    badge.visible = false;
    root.add(badge);
    const plate = createNameplate(tr(spec.name.vi, spec.name.en), tr(spec.title.vi, spec.title.en), '#fde68a');
    plate.position.y = (spec.height ?? 2.4) + 0.42;
    root.add(plate);
    this.group.add(root);
    this.npcs.push({ spec, root, body, clock: { owed: 0 }, animator, badge, plate, badgeLook: '', streamed });
  }

  private removeNpc(n: NpcInstance): void {
    this.group.remove(n.root);
    disposeSkeletons(n.root);
    n.badge.material.dispose();
    disposeSprite(n.plate);
  }

  private placeHerb(x: number, z: number): void {
    const y = getZoneSurfaceHeight(this.zoneId, x, z);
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
