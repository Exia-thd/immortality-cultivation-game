import * as THREE from 'three';
import { tr } from '../core/i18n';
import { WATER_LEVEL, type OpenWorldRegionId } from '../core/openWorldGenerator';
import type { BoxCollider2D } from '../core/types';
import { getZoneResidents, type ResidentSpec } from '../data/quests/village/residents';
import { CharacterAnimator } from '../engine/animator';
import type { AssetLibrary } from '../engine/assetLoader';
import { disposeSkeletons } from '../engine/disposal';
import { createContactShadowMesh } from '../engine/stylizedShaders';
import type { WorldBuildResult } from '../engine/worldTypes';
import { dropCastShadows, updateBystander, type AnimationClock } from './crowdLod';
import { createNameplate, createSpeechBubble, disposeSprite, fitSpeechBubble } from './nameplate';

const PLACE_RADIUS = 95;
const REMOVE_RADIUS = 125;
const PLATE_RADIUS = 26;
const STROLL_SPEED = 1.25;
const BUBBLE_SECONDS = 5.5;

const bubbleAnchor = new THREE.Vector3();

type Hour = 'day' | 'sunset' | 'night';

interface Resident {
  spec: ResidentSpec;
  root: THREE.Group;
  body: THREE.Object3D;
  clock: AnimationClock;
  animator: CharacterAnimator;
  plate: THREE.Sprite;
  bubble: THREE.Sprite | null;
  bubbleLeft: number;
  /** Solid things around their settlement. */
  solids: readonly BoxCollider2D[];
  target: { x: number; z: number } | null;
  rest: number;
  greetIn: number;
  nextLine: number;
}

/** The people of the settlement the player is in: they stroll, stop, greet and go home after dark. */
export class ResidentCrowd {
  readonly group = new THREE.Group();
  private readonly people: Resident[] = [];
  private world: WorldBuildResult | null = null;
  private zoneId: OpenWorldRegionId = 'sanctuary';
  private hour: Hour = 'day';
  private streamIn = 0;

  constructor(private readonly assets: AssetLibrary) {
    this.group.name = 'Residents';
  }

  build(world: WorldBuildResult, zoneId: OpenWorldRegionId): void {
    this.clear();
    this.world = world;
    this.zoneId = zoneId;
  }

  clear(): void {
    while (this.people.length > 0) this.remove(this.people.length - 1);
    this.world = null;
  }

  setHour(hour: Hour): void {
    this.hour = hour;
  }

  /** Nearest person within reach of a chat. */
  nearest(pos: THREE.Vector3, reach: number): { label: string; distance: number; action: () => void } | null {
    let best: Resident | null = null;
    let bestDist = reach;
    for (const r of this.people) {
      const d = r.root.position.distanceTo(pos);
      if (d < bestDist) [best, bestDist] = [r, d];
    }
    if (!best) return null;
    const who = best;
    return { label: `[E] ${tr('Hỏi chuyện', 'Chat with')} ${tr(who.spec.name.vi, who.spec.name.en)}`, distance: bestDist, action: () => this.speak(who, pos) };
  }

  update(dt: number, player: THREE.Vector3): void {
    if (!this.world) return;
    this.streamIn -= dt;
    if (this.streamIn <= 0) {
      this.streamIn = 0.45;
      this.stream(player);
    }
    for (const r of this.people) {
      const dist = Math.hypot(r.root.position.x - player.x, r.root.position.z - player.z);
      r.plate.visible = dist < PLATE_RADIUS && !r.bubble;
      this.stroll(r, dt, dist);
      updateBystander(r.root, r.body, r.animator, r.clock, dist, dt);
      if (r.bubble) {
        if ((r.bubbleLeft -= dt) <= 0) this.hush(r);
      } else if ((r.greetIn -= dt) <= 0) {
        r.greetIn = 14 + Math.random() * 22;
        // One voice at a time, and only when the player is close enough to listen.
        if (dist < 9 && !this.people.some((o) => o.bubble)) this.speak(r, player);
      }
    }
  }

  /** Call once the camera stands where it will draw from. */
  placeBubbles(elapsed: number, camera: THREE.PerspectiveCamera): void {
    for (const r of this.people) {
      if (!r.bubble) continue;
      bubbleAnchor.copy(r.root.position);
      bubbleAnchor.y += r.spec.height + 0.75 + Math.sin(elapsed * 2) * 0.02;
      fitSpeechBubble(r.bubble, bubbleAnchor, camera);
    }
  }

  private stream(player: THREE.Vector3): void {
    const home = (s: ResidentSpec): boolean => this.hour === 'night' && !s.nightOwl;
    for (let i = this.people.length - 1; i >= 0; i--) {
      const { spec, root } = this.people[i];
      const away = Math.hypot(root.position.x - player.x, root.position.z - player.z);
      if (away > REMOVE_RADIUS || (home(spec) && away > 30)) this.remove(i);
    }
    let next: ResidentSpec | null = null;
    let nextDist = PLACE_RADIUS;
    for (const s of getZoneResidents(this.zoneId)) {
      const d = Math.hypot(s.cx - player.x, s.cz - player.z);
      if (d >= nextDist || home(s) || this.people.some((p) => p.spec.id === s.id)) continue;
      next = s;
      nextDist = d;
    }
    // One at a time, so arriving never costs a frame.
    if (next) this.place(next);
  }

  private place(spec: ResidentSpec): void {
    const solids = this.world!.blueprint.colliders.filter((c) => c.maxX > spec.cx - 24 && c.minX < spec.cx + 24 && c.maxZ > spec.cz - 24 && c.minZ < spec.cz + 24);
    const at = this.pickSpot(spec, solids);
    if (!at) return;
    const cloned = this.assets.cloneCharacter(spec.modelKey, spec.height);
    const root = new THREE.Group();
    dropCastShadows(cloned.root);
    root.add(cloned.root);
    const shadow = createContactShadowMesh(0.55, 0.45);
    shadow.position.y = 0.04;
    root.add(shadow);
    const plate = createNameplate(tr(spec.name.vi, spec.name.en), tr(spec.title.vi, spec.title.en), '#d6e4c8');
    plate.position.y = spec.height + 0.42;
    root.add(plate);
    root.position.set(at.x, this.world!.getGroundHeight(at.x, at.z), at.z);
    root.rotation.y = Math.random() * Math.PI * 2;
    this.group.add(root);
    this.people.push({
      spec,
      root,
      body: cloned.root,
      clock: { owed: 0 },
      animator: new CharacterAnimator(cloned.model, cloned.animations, 'upright_female'),
      plate,
      bubble: null,
      bubbleLeft: 0,
      solids,
      target: null,
      rest: Math.random() * 4,
      greetIn: 3 + Math.random() * 12,
      nextLine: Math.floor(Math.random() * spec.lines.length),
    });
  }

  private remove(i: number): void {
    const [r] = this.people.splice(i, 1);
    this.hush(r);
    this.group.remove(r.root);
    disposeSprite(r.plate);
    disposeSkeletons(r.root);
  }

  private speak(r: Resident, player: THREE.Vector3): void {
    this.hush(r);
    const line = r.spec.lines[r.nextLine++ % r.spec.lines.length];
    r.bubble = createSpeechBubble(tr(line.vi, line.en));
    r.bubbleLeft = BUBBLE_SECONDS;
    // Beside the person and not on them: it is placed in world space.
    r.bubble.visible = false;
    this.group.add(r.bubble);
    r.target = null;
    r.rest = BUBBLE_SECONDS;
    r.root.rotation.y = Math.atan2(player.x - r.root.position.x, player.z - r.root.position.z);
  }

  private hush(r: Resident): void {
    if (!r.bubble) return;
    this.group.remove(r.bubble);
    disposeSprite(r.bubble);
    r.bubble = null;
  }

  private stroll(r: Resident, dt: number, playerDist: number): void {
    const pos = r.root.position;
    if (!r.target) {
      r.animator.updateLocomotion(0);
      if ((r.rest -= dt) > 0) return;
      const spot = this.pickSpot(r.spec, r.solids);
      if (spot && this.isWayClear(r.solids, pos, spot)) r.target = spot;
      else r.rest = 0.5;
      return;
    }
    const dx = r.target.x - pos.x;
    const dz = r.target.z - pos.z;
    const left = Math.hypot(dx, dz);
    if (left < 0.25 || playerDist < 1.4) {
      r.target = null;
      r.rest = 3 + Math.random() * 7;
      return;
    }
    const step = Math.min(left, STROLL_SPEED * dt);
    pos.x += (dx / left) * step;
    pos.z += (dz / left) * step;
    pos.y = this.world!.getGroundHeight(pos.x, pos.z);
    const turn = Math.atan2(dx, dz) - r.root.rotation.y;
    r.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 6);
    r.animator.updateLocomotion(0.2);
  }

  private pickSpot(spec: ResidentSpec, solids: readonly BoxCollider2D[]): { x: number; z: number } | null {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = spec.inner + Math.random() * (spec.outer - spec.inner);
      const x = spec.cx + Math.cos(a) * d;
      const z = spec.cz + Math.sin(a) * d;
      if (!isInside(solids, x, z) && this.world!.getGroundHeight(x, z) > WATER_LEVEL + 0.4) return { x, z };
    }
    return null;
  }

  private isWayClear(solids: readonly BoxCollider2D[], from: { x: number; z: number }, to: { x: number; z: number }): boolean {
    const n = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.6);
    for (let i = 1; i <= n; i++) {
      const x = from.x + ((to.x - from.x) * i) / n;
      const z = from.z + ((to.z - from.z) * i) / n;
      if (isInside(solids, x, z) || this.world!.getGroundHeight(x, z) < WATER_LEVEL + 0.3) return false;
    }
    return true;
  }
}

function isInside(solids: readonly BoxCollider2D[], x: number, z: number): boolean {
  return solids.some((c) => x > c.minX - 0.45 && x < c.maxX + 0.45 && z > c.minZ - 0.45 && z < c.maxZ + 0.45);
}
