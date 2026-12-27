import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tr } from '../core/i18n';
import type { OpenWorldRegionId } from '../core/openWorldGenerator';
import { hash2 } from '../core/wilds';
import type { Deed, Spot } from '../core/quest/deeds';
import { questColor } from '../core/quest/questColors';
import type { QuestDef, QuestObjective } from '../core/quest/questTypes';
import type { CharacterModelKey } from '../data/assetManifest';
import { CharacterAnimator } from '../engine/animator';
import type { AssetLibrary } from '../engine/assetLoader';
import { disposeSkeletons } from '../engine/disposal';
import { createContactShadowMesh } from '../engine/stylizedShaders';
import type { WorldBuildResult } from '../engine/worldTypes';
import { dropCastShadows, updateBystander, type AnimationClock } from './crowdLod';
import type { EnemyEntity } from './enemyController';
import { createNameplate, disposeSprite } from './nameplate';
import type { QuestOrchestrator } from './questOrchestrator';
import { createQuestProp, disposeQuestProp } from './questProps';

const MARK_REACH = 4.5;
/** Seconds without finding the next mark before the light shows it after all. */
const TRAIL_HINT = 12;
const PRINT_GAP = 2.2;
const GUARD_START = 14;
const GUARD_RING = 5.5;
/** Leaving a deed this far behind starts it over. */
const GIVE_UP = 90;
const REST = 4;
const WALK_SPEED = 4.5;
const WALK_COMPANY = 16;
const AMBUSH_AT = [0.3, 0.7];
const FULL = 100;

export interface DeedHost {
  /** Sends demons in from around a spot and returns their ids. */
  spawnPack(questId: string, x: number, z: number, count: number): string[];
  isPending(id: string): boolean;
  /** One mark, pack or walk is done. */
  onStep(key: string, at: THREE.Vector3): void;
  onNews(message: string): void;
}

interface Live {
  questId: string;
  objectiveId: string;
  main: boolean;
  color: string;
  deed: Deed;
  key: string;
  start: Spot;
  hp: number;
  rest: number;
  /** Ids of the demons sent in last that have not fallen yet. */
  pack: Set<string>;
  packOut: boolean;
  /** Marks or packs done when the shapes on the ground were laid out. */
  laidFor: number;
  idle: number;
  shapes: THREE.Object3D[];
  walker: Walker | null;
}

interface Walker {
  root: THREE.Group;
  body: THREE.Object3D;
  animator: CharacterAnimator;
  plate: THREE.Sprite;
  clock: AnimationClock;
  ambushes: number;
}

/** A mark on the ground and a spark above it, which tall grass cannot hide. */
function withSpark(ground: THREE.BufferGeometry, size: number, height: number): THREE.BufferGeometry {
  const spark = new THREE.OctahedronGeometry(size).scale(0.7, 1.4, 0.7).translate(0, height, 0);
  return mergeGeometries([ground.toNonIndexed(), spark]);
}

const printGeo = withSpark(new THREE.CircleGeometry(0.2, 10).scale(0.75, 1.5, 1).rotateX(-Math.PI / 2), 0.09, 0.95);
const markGeo = withSpark(new THREE.RingGeometry(0.9, 1.15, 28).rotateX(-Math.PI / 2), 0.26, 1.5);
/** Tall incense sticks with a glowing tip. */
const stakeGeo = mergeGeometries([
  new THREE.CylinderGeometry(0.018, 0.018, 0.9, 4).translate(0, 0.45, 0).toNonIndexed(),
  new THREE.OctahedronGeometry(0.075).scale(0.8, 1.6, 0.8).translate(0, 0.98, 0),
]);

/** Trails, sieges and escorts of the active quests in the current zone. */
export class QuestDeeds {
  readonly group = new THREE.Group();
  private readonly live = new Map<string, Live>();
  private readonly leaving: Array<{ walker: Walker; left: number }> = [];
  private world: WorldBuildResult | null = null;
  private zoneId: OpenWorldRegionId = 'sanctuary';
  private models: CharacterModelKey[] = [];

  constructor(private readonly assets: AssetLibrary, private readonly quests: QuestOrchestrator, private readonly host: DeedHost) {}

  build(world: WorldBuildResult, zoneId: OpenWorldRegionId, models: CharacterModelKey[]): void {
    this.clear();
    this.world = world;
    this.zoneId = zoneId;
    this.models = models;
  }

  clear(): void {
    for (const l of this.live.values()) this.drop(l);
    this.live.clear();
    for (const l of this.leaving) this.removeWalker(l.walker);
    this.leaving.length = 0;
    this.world = null;
  }

  /** Where the light of a quest should stand; undefined when the quest has no deed here, null to show none. */
  place(questId: string): Spot | null | undefined {
    const l = this.live.get(questId);
    if (!l) return undefined;
    if (l.deed.kind === 'trail') {
      const i = this.done(l);
      return i > 0 && l.idle < TRAIL_HINT ? null : l.deed.spots[Math.min(i, l.deed.spots.length - 1)];
    }
    if (l.deed.kind === 'walk' && l.walker) return l.idle > 0 ? { x: l.walker.root.position.x, z: l.walker.root.position.z } : l.deed.to;
    return l.start;
  }

  /** A few words for the tracker, or an empty string. */
  status(questId: string): string {
    const l = this.live.get(questId);
    if (!l) return '';
    if (l.deed.kind === 'trail') return this.done(l) > 0 && l.idle < TRAIL_HINT ? tr('👣 Đi theo dấu chân', '👣 Follow the footprints') : '';
    if (l.deed.kind === 'guard') return l.packOut || l.hp < FULL ? `❤ ${Math.ceil(l.hp)}%` : '';
    if (l.idle > 0) return l.walker && this.ratio(l) > 0 ? tr('Đang chờ ngươi', 'Waiting for you') : '';
    return `❤ ${Math.ceil(l.hp)}%`;
  }

  /** Takes up new deeds and clears away finished ones. */
  refresh(): void {
    const wanted = new Set<string>();
    for (const def of this.quests.activeQuests()) {
      const obj = this.quests.currentObjective(def.id);
      if (!obj?.deed || obj.marker?.zoneId !== this.zoneId) continue;
      wanted.add(def.id);
      const known = this.live.get(def.id);
      if (known?.objectiveId === obj.id) continue;
      if (known) this.drop(known);
      this.live.set(def.id, this.begin(def, obj, obj.deed));
    }
    for (const [id, l] of this.live) {
      if (wanted.has(id)) continue;
      this.drop(l);
      this.live.delete(id);
    }
  }

  update(dt: number, elapsed: number, player: THREE.Vector3, enemies: readonly EnemyEntity[]): void {
    if (!this.world) return;
    for (const l of [...this.live.values()]) {
      this.followPack(l, player, enemies);
      if (l.deed.kind === 'trail') this.updateTrail(l, l.deed.spots, dt, elapsed, player);
      else if (l.deed.kind === 'guard') this.updateGuard(l, dt, player, enemies);
      else this.updateWalk(l, l.deed.to, dt, player, enemies);
    }
    for (let i = this.leaving.length - 1; i >= 0; i--) {
      const l = this.leaving[i];
      l.left -= dt;
      updateBystander(l.walker.root, l.walker.body, l.walker.animator, l.walker.clock, l.walker.root.position.distanceTo(player), dt);
      if (l.left > 0) continue;
      this.removeWalker(l.walker);
      this.leaving.splice(i, 1);
    }
  }

  // --------------------------------------------------------------------------------------------

  private begin(def: QuestDef, obj: QuestObjective, deed: Deed): Live {
    const { x, z } = obj.marker!;
    return {
      questId: def.id,
      objectiveId: obj.id,
      main: def.type === 'main',
      color: questColor(def.type),
      deed,
      key: obj.spec.kind === 'signal' ? obj.spec.key : '',
      start: { x, z },
      hp: FULL,
      rest: 0,
      pack: new Set(),
      packOut: false,
      laidFor: -1,
      idle: 0,
      shapes: [],
      walker: null,
    };
  }

  private done(l: Live): number {
    return this.quests.progress.journal.quests[l.questId]?.progress[l.objectiveId] ?? 0;
  }

  private at(x: number, z: number, up = 0): THREE.Vector3 {
    return new THREE.Vector3(x, this.world!.getGroundHeight(x, z) + up, z);
  }

  private send(l: Live, x: number, z: number, count: number): void {
    l.pack = new Set(this.host.spawnPack(l.questId, x, z, count));
    l.packOut = true;
  }

  /** Strikes the fallen off the list. Demons that vanished while the player was near count as fallen too. */
  private followPack(l: Live, player: THREE.Vector3, enemies: readonly EnemyEntity[]): void {
    if (l.pack.size === 0) return;
    const centre = l.walker?.root.position ?? l.start;
    for (const id of l.pack) {
      const foe = enemies.find((e) => e.id === id);
      if (foe && foe.state !== 'dead') {
        // They come for the place or the person, not for the spot they appeared at.
        foe.homePos.set(centre.x, foe.homePos.y, centre.z);
      } else if (foe || !this.host.isPending(id)) l.pack.delete(id);
    }
    if (Math.hypot(player.x - centre.x, player.z - centre.z) > GIVE_UP) l.pack.clear();
  }

  /** Harm per second from demons around a spot: much from those left alone, little from those busy with the player. */
  private harm(x: number, z: number, reach: number, enemies: readonly EnemyEntity[]): number {
    let sum = 0;
    for (const e of enemies) {
      if (e.state === 'dead' || Math.hypot(e.position.x - x, e.position.z - z) > reach) continue;
      sum += e.state === 'patrol' ? 4.5 : 0.8;
    }
    return sum;
  }

  private step(l: Live, at: THREE.Vector3): void {
    this.host.onStep(l.key, at);
  }

  // --- Trail ----------------------------------------------------------------------------------

  private updateTrail(l: Live, spots: readonly Spot[], dt: number, elapsed: number, player: THREE.Vector3): void {
    const i = this.done(l);
    if (i >= spots.length) return;
    if (l.laidFor !== i) {
      this.wipe(l);
      l.laidFor = i;
      l.idle = 0;
      this.layMark(l, spots[i]);
      if (i > 0) this.layPrints(l, spots[i - 1], spots[i]);
    }
    l.idle += dt;
    l.shapes[0].scale.setScalar(1 + Math.sin(elapsed * 3) * 0.08);
    if (Math.hypot(player.x - spots[i].x, player.z - spots[i].z) > MARK_REACH) return;
    if (l.main && i === spots.length - 2) {
      this.send(l, spots[i].x, spots[i].z, 2);
      this.host.onNews(tr('⚔️ Có kẻ phục sẵn trên dấu vết!', '⚔️ Someone was waiting along the trail!'));
    }
    this.step(l, this.at(spots[i].x, spots[i].z, 0.6));
  }

  private layMark(l: Live, p: Spot): void {
    const mark = new THREE.Mesh(markGeo, glow(l.color));
    mark.position.copy(this.at(p.x, p.z, 0.14));
    this.show(l, mark);
  }

  private layPrints(l: Live, from: Spot, to: Spot): void {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const length = Math.hypot(dx, dz) || 1;
    const count = Math.max(2, Math.floor((length - 2) / PRINT_GAP));
    const prints = new THREE.InstancedMesh(printGeo, glow(l.color), count);
    const pose = new THREE.Object3D();
    pose.rotation.y = Math.atan2(dx, dz);
    for (let i = 0; i < count; i++) {
      const along = (1.2 + i * PRINT_GAP) / length;
      const side = i % 2 ? 0.24 : -0.24;
      pose.position.copy(this.at(from.x + dx * along + (dz / length) * side, from.z + dz * along - (dx / length) * side, 0.1));
      pose.updateMatrix();
      prints.setMatrixAt(i, pose.matrix);
    }
    this.show(l, prints);
  }

  // --- Guard ----------------------------------------------------------------------------------

  private updateGuard(l: Live, dt: number, player: THREE.Vector3, enemies: readonly EnemyEntity[]): void {
    const { x, z } = l.start;
    if (l.laidFor < 0) {
      l.laidFor = 0;
      this.layRing(l, x, z);
    }
    const away = Math.hypot(player.x - x, player.z - z);
    if (away > GIVE_UP) {
      l.packOut = false;
      l.hp = FULL;
      return;
    }
    l.rest = Math.max(0, l.rest - dt);
    if (!l.packOut) {
      if (l.rest > 0 || away > GUARD_START || l.pack.size > 0) return;
      const wave = this.done(l) + 1;
      const waves = l.deed.kind === 'guard' ? l.deed.waves : 1;
      this.send(l, x, z, l.main ? 3 : 2);
      this.host.onNews(tr(`⚔️ Đợt ${wave}/${waves}: giữ vòng sáng!`, `⚔️ Wave ${wave}/${waves}: hold the ring!`));
      return;
    }
    if (l.pack.size === 0) {
      l.packOut = false;
      l.rest = REST;
      l.hp = Math.min(FULL, l.hp + 40);
      this.step(l, this.at(x, z, 1));
      return;
    }
    l.hp -= this.harm(x, z, GUARD_RING, enemies) * dt;
    if (l.hp > 0) return;
    // The demons still there have to be beaten before the next try begins.
    l.hp = FULL;
    this.quests.restartObjective(l.questId);
    this.host.onNews(tr('Vòng sáng vỡ rồi! Làm lại từ đợt đầu.', 'The ring broke! Start again from the first wave.'));
    l.packOut = false;
    l.rest = REST * 2;
  }

  private layRing(l: Live, x: number, z: number): void {
    const brazier = createQuestProp('incense', l.color);
    brazier.position.copy(this.at(x, z));
    this.show(l, brazier);
    const count = 26;
    const ring = new THREE.InstancedMesh(stakeGeo, glow(l.color), count);
    const pose = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      pose.position.copy(this.at(x + Math.cos(a) * GUARD_RING, z + Math.sin(a) * GUARD_RING));
      pose.updateMatrix();
      ring.setMatrixAt(i, pose.matrix);
    }
    this.show(l, ring);
  }

  // --- Walk -----------------------------------------------------------------------------------

  private ratio(l: Live): number {
    if (l.deed.kind !== 'walk' || !l.walker) return 0;
    const p = l.walker.root.position;
    const { to } = l.deed;
    return 1 - Math.hypot(to.x - p.x, to.z - p.z) / (Math.hypot(to.x - l.start.x, to.z - l.start.z) || 1);
  }

  private updateWalk(l: Live, to: Spot, dt: number, player: THREE.Vector3, enemies: readonly EnemyEntity[]): void {
    const w = (l.walker ??= this.createWalker(l));
    if (!w) return;
    const pos = w.root.position;
    const away = Math.hypot(player.x - pos.x, player.z - pos.z);
    updateBystander(w.root, w.body, w.animator, w.clock, away, dt);
    if (away > GIVE_UP && this.ratio(l) > 0.01) this.sendBack(l, w);
    const danger = enemies.some((e) => e.state !== 'dead' && Math.hypot(e.position.x - pos.x, e.position.z - pos.z) < 10);
    const company = away < WALK_COMPANY;
    // Above zero while they stand waiting for the player.
    l.idle = company ? 0 : 1;
    const walking = company && !danger && l.pack.size === 0;
    w.animator.updateLocomotion(walking ? 0.6 : 0);
    if (walking) {
      const dx = to.x - pos.x;
      const dz = to.z - pos.z;
      const left = Math.hypot(dx, dz);
      if (left < 1.5) {
        w.animator.playOnce('cheer', 0.8, 1.1);
        this.leaving.push({ walker: w, left: 7 });
        l.walker = null;
        this.host.onNews(tr('Tới nơi an toàn!', 'Safe at last!'));
        this.step(l, pos.clone().setY(pos.y + 1));
        this.live.delete(l.questId);
        return;
      }
      const step = Math.min(left, WALK_SPEED * dt);
      pos.x += (dx / left) * step;
      pos.z += (dz / left) * step;
      w.root.rotation.y = Math.atan2(dx, dz);
      pos.y = this.world!.getGroundHeight(pos.x, pos.z);
      if (w.ambushes < AMBUSH_AT.length && this.ratio(l) >= AMBUSH_AT[w.ambushes]) {
        w.ambushes++;
        this.send(l, pos.x, pos.z, l.main ? 3 : 2);
        this.host.onNews(tr('⚔️ Bị chặn đường! Bảo vệ người đi cùng.', '⚔️ Ambush! Protect your companion.'));
      }
    }
    l.hp -= this.harm(pos.x, pos.z, 3.2, enemies) * dt;
    if (l.hp > 0) return;
    this.host.onNews(tr('Người đi cùng bị thương, đã chạy về chỗ cũ.', 'Your companion was hurt and ran back.'));
    this.sendBack(l, w);
  }

  private sendBack(l: Live, w: Walker): void {
    w.root.position.copy(this.at(l.start.x, l.start.z));
    w.ambushes = 0;
    l.hp = FULL;
    l.pack.clear();
  }

  private createWalker(l: Live): Walker | null {
    if (l.deed.kind !== 'walk' || this.models.length === 0) return null;
    const { who, to } = l.deed;
    const height = l.deed.height ?? 1.65;
    const model = this.models[Math.floor(hash2(Math.round(l.start.x), Math.round(l.start.z), 77) * this.models.length)];
    const cloned = this.assets.cloneCharacter(model, height);
    dropCastShadows(cloned.root);
    const root = new THREE.Group();
    const shadow = createContactShadowMesh(0.6, 0.5);
    shadow.position.y = 0.04;
    const plate = createNameplate(tr(who.vi, who.en), tr('Đi cùng', 'Companion'), l.color);
    plate.position.y = height + 0.5;
    root.add(cloned.root, shadow, plate);
    root.position.copy(this.at(l.start.x, l.start.z));
    root.rotation.y = Math.atan2(to.x - l.start.x, to.z - l.start.z);
    this.group.add(root);
    return { root, body: cloned.root, animator: new CharacterAnimator(cloned.model, cloned.animations, 'upright_female'), plate, clock: { owed: 0 }, ambushes: 0 };
  }

  private removeWalker(w: Walker): void {
    this.group.remove(w.root);
    disposeSkeletons(w.root);
    disposeSprite(w.plate);
  }

  // --------------------------------------------------------------------------------------------

  private show(l: Live, o: THREE.Object3D): void {
    l.shapes.push(o);
    this.group.add(o);
  }

  private wipe(l: Live): void {
    for (const o of l.shapes) {
      this.group.remove(o);
      if (o instanceof THREE.InstancedMesh) o.dispose();
      else if (o instanceof THREE.Group) disposeQuestProp(o);
    }
    l.shapes.length = 0;
  }

  private drop(l: Live): void {
    this.wipe(l);
    if (l.walker) this.removeWalker(l.walker);
    l.walker = null;
  }
}

const glows = new Map<string, THREE.MeshBasicMaterial>();

function glow(color: string): THREE.MeshBasicMaterial {
  let m = glows.get(color);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
    glows.set(color, m);
  }
  return m;
}
