import * as THREE from 'three';
import { DistanceCuller } from '../../engine/world/distanceCuller';
import { mergeRigidParts } from '../../engine/world/staticBatcher';
import { tr } from '../../core/i18n';
import { OpenWorldRegionId, OpenZoneBlueprint, PoiBlueprint } from '../../core/openWorldGenerator';
import { HERB_COOLDOWN, STELES_PER_SCROLL } from '../../core/poiTrials';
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
}

/** Steles and rare herbs scattered over the open zones. Trials have TrialSystem, hidden chests the normal chest path. */
export class PoiSystem {
  private readonly group = new THREE.Group();
  private readonly culler = new DistanceCuller(this.group);
  private pois: PoiInstance[] = [];
  private zoneId: OpenWorldRegionId = 'sanctuary';

  constructor(private readonly app: GameApp) {
    app.scene.add(this.group);
  }

  clear(): void {
    disposeOwned(this.pois.map((p) => p.root));
    this.group.clear();
    this.pois = [];
  }

  build(world: WorldBuildResult, zoneId: OpenWorldRegionId): void {
    this.clear();
    this.zoneId = zoneId;
    let steles = 0;
    for (const spec of (world.blueprint as OpenZoneBlueprint).pois) {
      if (spec.kind !== 'stele' && spec.kind !== 'rare_herb') continue;
      const root = new THREE.Group();
      const pos = new THREE.Vector3(spec.x, world.getGroundHeight(spec.x, spec.z), spec.z);
      root.position.copy(pos);
      const glow = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
      const poi: PoiInstance = { spec, pos, root, glow };
      if (spec.kind === 'stele') {
        poi.steleIndex = steles++;
        this.buildStele(poi);
      } else this.buildHerb(poi);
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

  // --- Interaction ----------------------------------------------------------------------------

  findInteraction(pos: THREE.Vector3): QuestInteraction | null {
    for (const p of this.pois) {
      const distance = flatDist(pos, p.pos);
      if (distance > 3.4 || Math.abs(pos.y - p.pos.y) > 4) continue;
      if (p.spec.kind === 'stele') return { label: tr('[E] Đọc bia đá cổ', '[E] Read the ancient stele'), distance, action: () => this.readStele(p) };
      if (!this.herbReady(p)) continue;
      return { label: tr('[E] Hái Tiên Thảo', '[E] Gather the Immortal Herb'), distance, action: () => this.gatherHerb(p) };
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

  update(): void {
    this.culler.update(this.app.playerPos);
    for (const p of this.pois) {
      if (p.spec.kind === 'rare_herb') p.root.visible = this.herbReady(p);
    }
  }
}
