import * as THREE from 'three';
import { flightRealm, mayFly, openVista } from '../../core/exploration';
import { loc } from '../../core/english';
import { L, tr } from '../../core/i18n';
import { getOpenWorldRegion, type OpenWorldRegionId } from '../../core/openWorldGenerator';
import { REALMS } from '../../data/realms';
import { getVistaTowers, type VistaTower } from '../../core/vistas';
import { VISTA_TOP } from '../../engine/world/siteProps';
import type { WorldBuildResult } from '../../engine/worldTypes';
import type { GameApp } from '../../game/gameApp';
import type { QuestInteraction } from '../../game/questWorld';
import { flatDist } from './zoneMechanics/types';

const HAND = 6;

/** Vista towers: each opens the map around it, the central one also the sky of its zone. */
export class VistaSystem {
  private readonly group = new THREE.Group();
  private readonly gem = new THREE.OctahedronGeometry(0.75);
  private readonly beam = new THREE.CylinderGeometry(0.35, 0.9, 60, 10, 1, true).translate(0, 30, 0);
  private lights: Array<{ tower: VistaTower; root: THREE.Group; gem: THREE.MeshBasicMaterial; beam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> }> = [];
  private zoneId: OpenWorldRegionId = 'sanctuary';

  constructor(private readonly app: GameApp) {
    app.scene.add(this.group);
  }

  clear(): void {
    for (const l of this.lights) {
      l.gem.dispose();
      l.beam.material.dispose();
    }
    this.lights = [];
    this.group.clear();
  }

  build(world: WorldBuildResult, zoneId: OpenWorldRegionId): void {
    this.clear();
    this.zoneId = zoneId;
    for (const tower of getVistaTowers(zoneId)) {
      const root = new THREE.Group();
      root.position.set(tower.x, world.getGroundHeight(tower.x, tower.z), tower.z);
      const gem = new THREE.MeshBasicMaterial();
      const stone = new THREE.Mesh(this.gem, gem);
      stone.position.y = VISTA_TOP + 0.7;
      const beam = new THREE.Mesh(this.beam, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      beam.position.y = VISTA_TOP + 1;
      root.add(stone, beam);
      this.group.add(root);
      this.lights.push({ tower, root, gem, beam });
    }
    this.paint();
  }

  private isOpen(id: string): boolean {
    return this.app.quests.progress.explore.vistas.includes(id);
  }

  /** Closed towers call from afar with a beam; an open one only keeps its gem lit. */
  private paint(): void {
    for (const l of this.lights) {
      const open = this.isOpen(l.tower.id);
      l.gem.color.setHex(open ? 0x7dffdc : 0xfbbf24);
      l.beam.material.color.setHex(0xfbbf24);
      l.beam.visible = !open;
    }
  }

  update(dt: number): void {
    const p = this.app.playerPos;
    for (const l of this.lights) {
      const d = flatDist(p, l.tower);
      l.root.visible = d < 1500;
      if (l.root.visible) l.root.children[0].rotation.y += dt * 0.8;
    }
  }

  findInteraction(pos: THREE.Vector3): QuestInteraction | null {
    for (const { tower, root } of this.lights) {
      const distance = flatDist(pos, tower);
      if (distance > HAND || Math.abs(pos.y - root.position.y) > 5 || this.isOpen(tower.id)) continue;
      return { label: tr(`[E] Mở ${tower.name.vi}`, `[E] Open the ${tower.name.en}`), distance, action: () => this.open(tower) };
    }
    return null;
  }

  private open(tower: VistaTower): void {
    const { app } = this;
    if (!openVista(app.quests.progress.explore, this.zoneId, tower)) return;
    this.paint();
    const at = new THREE.Vector3(tower.x, app.world!.getGroundHeight(tower.x, tower.z), tower.z);
    app.playerAnimator?.playOnce('interact', 0.4, 1);
    app.vfx.spawnShockwave(at, 12, 0x7dffdc, 1.1);
    app.audio.playBreakthrough();
    app.bus.emit({ type: 'signal', key: 'vista', count: 1 });
    app.hud.showToast(
      tower.central
        ? tr(`🗼 ${L(tower.name)}: bản đồ quanh đây đã rõ, và từ nay bay [G] được ở vùng này!`, `🗼 ${L(tower.name)}: the land around is on your map, and you may now fly [G] in this zone!`)
        : tr(`🗼 ${L(tower.name)}: bản đồ và các điểm đáng tới quanh đây đã hiện rõ.`, `🗼 ${L(tower.name)}: the land and sights around are now on your map.`)
    );
    app.session.persistProgress();
  }

  /** Whether the player may take to the sky here. The Secret Realm has its own ceiling. */
  mayFly(): boolean {
    const { app } = this;
    if (!app.world?.isOpenWorld) return true;
    return mayFly(app.quests.progress.explore, app.currentZoneId, getOpenWorldRegion(app.currentZoneId).recommendedRealm, app.player.realmIndex);
  }

  explainFlight(): void {
    const { app } = this;
    const zone = getOpenWorldRegion(app.currentZoneId);
    const tower = getVistaTowers(app.currentZoneId)[0];
    const away = Math.round(flatDist(app.playerPos, tower));
    // The lowest realm never opens the sky, so there only the tower is named.
    const need = flightRealm(zone.recommendedRealm);
    const realm = need === null ? null : REALMS[Math.min(need, REALMS.length - 1)].name;
    const how = tr(`Chưa bay được ở đây: mở ${tower.name.vi} (cách ${away} m)`, `You cannot fly here yet: open the ${tower.name.en} (${away} m away)`);
    app.hud.showToast(realm ? `${how}${tr(` hoặc đạt cảnh giới ${realm}`, ` or reach ${loc(realm)}`)}.` : `${how}.`);
  }
}
