import * as THREE from 'three';
import { DistanceCuller } from '../../engine/world/distanceCuller';
import { mergeRigidParts } from '../../engine/world/staticBatcher';
import { tr } from '../../core/i18n';
import { getOpenWorldRegion, OPEN_WORLD_REGIONS, OpenWorldRegionId, OpenZoneBlueprint, PoiBlueprint } from '../../core/openWorldGenerator';
import { sideXp } from '../../core/enemyScaling';
import {
  HERB_COOLDOWN,
  LAMP_COUNT,
  LAMP_TIME_LIMIT,
  lightLamp,
  RING_RADIUS,
  RING_TIME_LIMIT,
  ringPath,
  rollLampOrder,
  STELES_PER_SCROLL,
  trialReward,
} from '../../core/poiTrials';
import { setFlag } from '../../core/quest/questEngine';
import { IMMORTAL_SCROLLS } from '../../core/skillForge';
import { STELE_LORE, steleDialogueId } from '../../data/zones/lore';
import type { WorldBuildResult } from '../../engine/worldTypes';
import type { GameApp } from '../../game/gameApp';
import type { QuestInteraction } from '../../game/questWorld';
import { disposeOwned, flatDist } from './zoneMechanics/types';

const STELE_FLAG = 'poi:stele:';

interface PoiInstance {
  spec: PoiBlueprint;
  pos: THREE.Vector3;
  root: THREE.Group;
  glow: THREE.MeshBasicMaterial;
  steleIndex?: number;
  lamps?: Array<{ pos: THREE.Vector3; mat: THREE.MeshBasicMaterial }>;
  rings?: THREE.Mesh[];
}

interface LampRun { kind: 'lamps'; poi: PoiInstance; order: number[]; lit: number; time: number; preview: number }
interface RingRun { kind: 'rings'; poi: PoiInstance; next: number; time: number }

const LAMP_OFF = 0x4a4038;
const LAMP_ON = 0xffc66b;

/** Steles, trials and rare herbs scattered over the open zones. Hidden chests go through the normal chest path. */
export class PoiSystem {
  private readonly group = new THREE.Group();
  private readonly culler = new DistanceCuller(this.group);
  private pois: PoiInstance[] = [];
  private zoneId: OpenWorldRegionId = 'sanctuary';
  private run: LampRun | RingRun | null = null;

  constructor(private readonly app: GameApp) {
    app.scene.add(this.group);
  }

  clear(): void {
    disposeOwned(this.pois.map((p) => p.root));
    this.group.clear();
    this.pois = [];
    this.run = null;
  }

  build(world: WorldBuildResult, zoneId: OpenWorldRegionId): void {
    this.clear();
    this.zoneId = zoneId;
    let steles = 0;
    for (const spec of (world.blueprint as OpenZoneBlueprint).pois) {
      if (spec.kind === 'mechanic' || spec.kind === 'hidden_chest') continue;
      const root = new THREE.Group();
      const pos = new THREE.Vector3(spec.x, world.getGroundHeight(spec.x, spec.z), spec.z);
      root.position.copy(pos);
      const glow = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
      const poi: PoiInstance = { spec, pos, root, glow };
      if (spec.kind === 'stele') {
        poi.steleIndex = steles++;
        this.buildStele(poi);
      } else if (spec.kind === 'rare_herb') this.buildHerb(poi);
      else this.buildTrial(poi, world);
      root.userData.noCull = spec.kind === 'rare_herb'; // Its visibility follows the regrowth timer.
      this.group.add(root);
      this.pois.push(poi);
    }
  }

  private stone(color = 0x8b867a): THREE.MeshStandardMaterial {
    return new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  }

  private mesh(root: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, y: number, x = 0, z = 0): THREE.Mesh {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    root.add(m);
    return m;
  }

  private buildStele(p: PoiInstance): void {
    this.mesh(p.root, new THREE.BoxGeometry(2.6, 0.9, 1.9), this.stone(0x6f6b60), 0.3);
    this.mesh(p.root, new THREE.BoxGeometry(1.5, 3.1, 0.42), this.stone(), 2.2);
    this.mesh(p.root, new THREE.CylinderGeometry(0.75, 0.75, 0.42, 20).rotateX(Math.PI / 2), this.stone(), 3.75);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 5; j++) {
        this.mesh(p.root, new THREE.BoxGeometry(0.13, 0.24 + ((i * j) % 3) * 0.05, 0.03), p.glow, 3.2 - j * 0.44, -0.45 + i * 0.3, 0.22).castShadow = false;
      }
    }
    p.root.rotation.y = Math.atan2(-p.pos.x, -p.pos.z);
    if (this.isRead(p)) p.glow.color.setHex(0x475569);
  }

  private buildHerb(p: PoiInstance): void {
    p.glow.color.setHex(0xfde68a);
    const leaf = new THREE.MeshStandardMaterial({ color: 0x2f7d5a, emissive: 0x115e3b, emissiveIntensity: 0.4, roughness: 0.6 });
    for (let i = 0; i < 7; i++) {
      const m = this.mesh(p.root, new THREE.ConeGeometry(0.16, 1.3, 5).translate(0, 0.65, 0), leaf, 0);
      m.rotation.set(0.62, i * 0.9, 0, 'YXZ');
    }
    this.mesh(p.root, new THREE.IcosahedronGeometry(0.28, 1), p.glow, 1.45);
    for (let i = 0; i < 6; i++) this.mesh(p.root, new THREE.SphereGeometry(0.13, 8, 6), p.glow, 1.4, Math.cos(i * 1.047) * 0.36, Math.sin(i * 1.047) * 0.36);
    mergeRigidParts(p.root);
  }

  private buildTrial(p: PoiInstance, world: WorldBuildResult): void {
    this.mesh(p.root, new THREE.CylinderGeometry(1.1, 1.5, 1.1, 8), this.stone(), 0.4);
    if (p.spec.kind === 'trial_lamps') {
      p.glow.color.setHex(LAMP_ON);
      this.mesh(p.root, new THREE.OctahedronGeometry(0.42), p.glow, 1.7);
      p.lamps = Array.from({ length: LAMP_COUNT }, (_, i) => {
        const a = (i / LAMP_COUNT) * Math.PI * 2 + 0.4;
        const x = Math.cos(a) * 6.5;
        const z = Math.sin(a) * 6.5;
        const y = world.getGroundHeight(p.pos.x + x, p.pos.z + z) - p.pos.y;
        const mat = new THREE.MeshBasicMaterial({ color: LAMP_OFF });
        this.mesh(p.root, new THREE.CylinderGeometry(0.18, 0.34, 1.7, 6), this.stone(), y + 0.75, x, z);
        this.mesh(p.root, new THREE.BoxGeometry(0.72, 0.72, 0.72), mat, y + 1.95, x, z);
        this.mesh(p.root, new THREE.ConeGeometry(0.78, 0.46, 4).rotateY(Math.PI / 4), this.stone(0x5b564c), y + 2.55, x, z);
        return { pos: new THREE.Vector3(p.pos.x + x, p.pos.y + y, p.pos.z + z), mat };
      });
    } else {
      this.mesh(p.root, new THREE.TorusGeometry(0.62, 0.1, 8, 24), p.glow, 2);
      p.rings = ringPath().map((r) => {
        const ring = this.mesh(p.root, new THREE.TorusGeometry(RING_RADIUS, 0.16, 8, 36), new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.85 }), r.y, r.x, r.z);
        ring.rotation.y = r.yaw;
        ring.castShadow = false;
        ring.visible = false;
        return ring;
      });
    }
  }

  // --- Interaction ----------------------------------------------------------------------------

  findInteraction(pos: THREE.Vector3): QuestInteraction | null {
    if (this.run?.kind === 'lamps' && this.run.preview <= 0) {
      const run = this.run;
      const lamps = run.poi.lamps!;
      const i = lamps.findIndex((l) => flatDist(pos, l.pos) < 2.4);
      if (i >= 0 && !run.order.slice(0, run.lit).includes(i)) {
        return { label: tr('[E] Thắp đèn', '[E] Light the lamp'), distance: 1, action: () => this.touchLamp(i) };
      }
    }
    for (const p of this.pois) {
      const distance = flatDist(pos, p.pos);
      if (distance > 3.4 || Math.abs(pos.y - p.pos.y) > 4 || this.run) continue;
      if (p.spec.kind === 'stele') return { label: tr('[E] Đọc bia đá cổ', '[E] Read the ancient stele'), distance, action: () => this.readStele(p) };
      if (p.spec.kind === 'rare_herb') {
        if (!this.herbReady(p)) continue;
        return { label: tr('[E] Hái Tiên Thảo', '[E] Gather the Immortal Herb'), distance, action: () => this.gatherHerb(p) };
      }
      const lamps = p.spec.kind === 'trial_lamps';
      return {
        label: lamps ? tr('[E] Thử luyện: Thắp Đèn Theo Thứ Tự', '[E] Trial: Light the Lamps in Order') : tr('[E] Thử luyện: Ngự Phong Xuyên Vòng', '[E] Trial: Soar Through the Rings'),
        distance,
        action: () => (lamps ? this.startLamps(p) : this.startRings(p)),
      };
    }
    return null;
  }

  private journal() {
    return this.app.quests.progress.journal;
  }

  private isRead(p: PoiInstance): boolean {
    return this.app.quests.hasFlag(`${STELE_FLAG}${this.zoneId}:${p.steleIndex}`);
  }

  private readStele(p: PoiInstance): void {
    const index = p.steleIndex! % STELE_LORE[this.zoneId].length;
    if (!this.isRead(p)) {
      setFlag(this.journal(), `${STELE_FLAG}${this.zoneId}:${p.steleIndex}`);
      p.glow.color.setHex(0x475569);
      this.app.quests.collectItem('bia_da_manh', 1, this.app.bus);
      this.app.vfx.spawnBurst(p.pos.clone().setY(p.pos.y + 2.4), 0x7dd3fc, 18);
      const read = this.journal().flags.filter((f) => f.startsWith(STELE_FLAG)).length;
      if (read % STELES_PER_SCROLL === 0) this.grantScroll();
      else {
        const left = STELES_PER_SCROLL - (read % STELES_PER_SCROLL);
        this.app.hud.showToast(tr(`🪨 Mảnh bia thứ ${read}. Còn ${left} mảnh nữa sẽ ngộ ra công pháp.`, `🪨 Fragment ${read}. ${left} more to comprehend a technique.`));
      }
    }
    this.app.story.openDialogue(steleDialogueId(this.zoneId, index));
  }

  private grantScroll(): void {
    const forge = this.app.skillForge;
    const next = IMMORTAL_SCROLLS.find((s) => !forge.unlockedScrolls.includes(s.id));
    if (next) {
      forge.unlockedScrolls.push(next.id);
      this.app.hud.showToast(tr(`📖 Ghép đủ ${STELES_PER_SCROLL} mảnh bia, ngộ ra ${next.name}!`, `📖 Five fragments joined: you comprehend ${next.name}!`));
    } else {
      forge.skillPoints += 3;
      this.app.hud.showToast(tr('📖 Ghép đủ mảnh bia: +3 điểm tu luyện.', '📖 Fragments joined: +3 skill points.'));
    }
    this.app.audio.playBreakthrough();
  }

  private herbReady(p: PoiInstance): boolean {
    return (this.journal().numbers[p.spec.id] ?? 0) <= this.app.playTimeSeconds;
  }

  private gatherHerb(p: PoiInstance): void {
    this.journal().numbers[p.spec.id] = Math.round(this.app.playTimeSeconds + HERB_COOLDOWN);
    this.app.playerAnimator?.playOnce('interact', 0.35, 1.4);
    this.app.audio.playCoinPickup();
    this.app.vfx.spawnBurst(p.pos.clone().setY(p.pos.y + 1), 0xfde68a, 16);
    this.app.quests.collectItem('tien_thao', 1, this.app.bus);
    this.app.hud.showToast(tr('🌼 +1 Tiên Thảo', '🌼 +1 Immortal Herb'));
  }

  // --- Trials ---------------------------------------------------------------------------------

  private startLamps(p: PoiInstance): void {
    const order = rollLampOrder(Math.random);
    this.run = { kind: 'lamps', poi: p, order, lit: 0, time: LAMP_TIME_LIMIT, preview: order.length * 0.75 + 0.4 };
    this.app.hud.showToast(tr('Nhớ thứ tự đèn sáng!', 'Remember the order the lamps glow!'));
  }

  private touchLamp(i: number): void {
    const run = this.run as LampRun;
    const res = lightLamp(run.order, run.lit, i);
    if (res === 'wrong') {
      this.endRun(false, tr('Sai thứ tự, đèn tắt cả.', 'Wrong order, the lamps go dark.'));
      return;
    }
    run.poi.lamps![i].mat.color.setHex(LAMP_ON);
    this.app.audio.playCoinPickup();
    run.lit += 1;
    if (res === 'done') this.endRun(true);
  }

  private startRings(p: PoiInstance): void {
    this.run = { kind: 'rings', poi: p, next: 0, time: RING_TIME_LIMIT };
    p.rings!.forEach((r) => (r.visible = true));
    this.app.hud.showToast(tr('Bay [G] qua từng vòng sáng trước khi hết giờ!', 'Soar [G] through each glowing ring before time runs out!'));
  }

  update(dt: number): void {
    this.culler.update(this.app.playerPos);
    for (const p of this.pois) {
      if (p.spec.kind === 'rare_herb') p.root.visible = this.herbReady(p);
    }
    const run = this.run;
    if (!run) return;
    const lamps = run.kind === 'lamps';
    if (run.kind === 'lamps' && run.preview > 0) {
      run.preview -= dt;
      const step = Math.floor((run.order.length * 0.75 + 0.4 - run.preview) / 0.75);
      run.poi.lamps!.forEach((l, i) => l.mat.color.setHex(run.order[step] === i ? LAMP_ON : LAMP_OFF));
      if (run.preview <= 0) run.poi.lamps!.forEach((l) => l.mat.color.setHex(LAMP_OFF));
      return;
    }
    run.time -= dt;
    if (run.kind === 'rings') {
      const rings = run.poi.rings!;
      rings.forEach((r, i) => {
        const mat = r.material as THREE.MeshBasicMaterial;
        mat.color.setHex(i === run.next ? 0xfde047 : 0x7dd3fc);
        mat.opacity = i === run.next ? 1 : 0.35;
      });
      const at = rings[run.next].getWorldPosition(new THREE.Vector3());
      if (at.distanceTo(this.app.playerPos.clone().setY(this.app.playerPos.y + 1)) < RING_RADIUS + 0.9) {
        rings[run.next].visible = false;
        this.app.audio.playOrbCollect();
        this.app.vfx.spawnBurst(at, 0xfde047, 12);
        run.next += 1;
        if (run.next >= rings.length) {
          this.endRun(true);
          return;
        }
      }
    }
    if (run.time <= 0 || flatDist(this.app.playerPos, run.poi.pos) > 70) {
      this.endRun(false, tr('Hết giờ, thử luyện thất bại.', 'Out of time, the trial failed.'));
      return;
    }
    const total = lamps ? LAMP_TIME_LIMIT : RING_TIME_LIMIT;
    this.app.hud.setMechanicWidget({
      icon: '⏳',
      label: tr('Thử Luyện', 'Trial'),
      value: run.time / total,
      color: '#fde047',
      hint: run.kind === 'lamps' ? tr(`Đèn ${run.lit}/${run.order.length}`, `Lamps ${run.lit}/${run.order.length}`) : tr(`Vòng ${run.next}/${run.poi.rings!.length}`, `Rings ${run.next}/${run.poi.rings!.length}`),
      alert: run.time < 10,
    });
  }

  private endRun(success: boolean, message = ''): void {
    const run = this.run!;
    this.run = null;
    run.poi.rings?.forEach((r) => (r.visible = false));
    if (!success) {
      run.poi.lamps?.forEach((l) => l.mat.color.setHex(LAMP_OFF));
      this.app.hud.showToast(message);
      return;
    }
    const first = !this.app.quests.hasFlag(run.poi.spec.id);
    const r = trialReward(getOpenWorldRegion(this.zoneId).tierLevel, first, sideXp(OPEN_WORLD_REGIONS.findIndex((z) => z.id === this.zoneId)));
    setFlag(this.journal(), run.poi.spec.id);
    this.app.skillForge.skillPoints += r.skillPoints;
    this.app.story.grantQuestBasics({ xp: r.xp, spiritStones: r.stones, pills: first ? 1 : 0 });
    this.app.vfx.spawnShockwave(run.poi.pos, 7, 0xfde047, 0.8);
    this.app.audio.playBreakthrough();
    this.app.bus.emit({ type: 'signal', key: 'poi:trial', count: 1 });
    this.app.hud.showToast(first ? tr('🏮 Vượt thử luyện! +1 điểm tu luyện', '🏮 Trial cleared! +1 skill point') : tr('🏮 Vượt thử luyện lần nữa.', '🏮 Trial cleared again.'));
  }
}
