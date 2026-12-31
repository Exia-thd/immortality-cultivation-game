import * as THREE from 'three';
import { gainBladeSpirit } from '../../core/combatMath';
import { tr } from '../../core/i18n';
import { MAX_MAP_ID } from '../../core/dungeonGenerator';
import { WaypointInstance, WorldBuildResult } from '../../engine/worldTypes';
import type { GameApp } from '../../game/gameApp';

/** Everything the E key can reach: portals, chests, shrines, altars, gates, NPCs. */
export class InteractionSystem {
  constructor(private readonly app: GameApp) {}

  findNearestInteractable(): { label: string; action: () => void } | null {
    if (!this.app.world) return null;

    // HIGHEST PRIORITY (Phase 2): Sekiro / Wukong Cinematic Execution Finisher on Posture-Broken Enemy!
    const executable = this.app.enemies.getExecutableEnemy(this.app.playerPos, 5.4);
    if (executable) {
      return {
        label: `⚡ [E] TRẢM SÁT · KẾT LIỄU ${executable.displayName.toUpperCase()}!`,
        action: () => this.app.damage.executeBrokenEnemy(executable),
      };
    }

    // Towering Sơn Môn Zone Portals (lightweight zone streaming on cross!)
    for (const zp of this.app.world.zonePortals) {
      if (Math.hypot(this.app.playerPos.x - zp.position.x, this.app.playerPos.z - zp.position.z) < 6.2) {
        return {
          label: `[E] Bước qua ${zp.label}`,
          action: () => void this.app.zones.travelThroughZonePortal(zp),
        };
      }
    }

    if (this.app.world.nextMapPortal.active && this.app.playerPos.distanceTo(this.app.world.nextMapPortal.position) < 3.6) {
      if (this.app.world.isOpenWorld) {
        return {
          label: tr('[E] Cổng Bí Cảnh 9,999 Tầng (Chọn tầng)', '[E] Secret Realm Gate (choose a floor)'),
          action: () => this.app.zones.openMapCompass('realm'),
        };
      }
      const nextMap = Math.min(MAX_MAP_ID, this.app.player.currentMapId + 1);
      return {
        label: `[E] Bước vào Truyền Tống Trận → Tầng #${nextMap} / ${MAX_MAP_ID}`,
        action: () => this.app.zones.warpToMap(nextMap, this.app.player.difficulty),
      };
    }

    for (const wp of this.app.world.waypoints) {
      if (Math.hypot(this.app.playerPos.x - wp.position.x, this.app.playerPos.z - wp.position.z) < 3.8) {
        if (!wp.unlocked) {
          return {
            label: `[E] Kích hoạt Điểm Truyền Tống · ${wp.name}`,
            action: () => this.unlockWaypoint(wp),
          };
        }
        return {
          label: `[E] Điểm Truyền Tống · ${wp.name} (Mở Bản Đồ Nhanh)`,
          action: () => this.app.zones.openMapCompass(),
        };
      }
    }

    const allElders = this.app.world.elders && this.app.world.elders.length > 0 ? this.app.world.elders : null;
    if (allElders) {
      for (const el of allElders) {
        if (this.app.playerPos.distanceTo(el.position) < 3.5) {
          const gIcon = el.gender === 'female' ? '♀' : '♂';
          return {
            label: `[E] Nói chuyện ${gIcon} ${el.name}`,
            action: () => this.app.story.talkToElder(el),
          };
        }
      }
    } else if (this.app.playerPos.distanceTo(this.app.world.elder.position) < 3.4) {
      return {
        label: '[E] Nói chuyện Trưởng Lão (Nhiệm vụ · Đột Phá · Đan Dược)',
        action: () => this.app.story.talkToElder(),
      };
    }

    if (this.app.world.isOpenWorld) {
      const talk = this.app.questWorld.findInteraction(this.app.playerPos);
      if (talk) return talk;
      const node = this.app.mechanics.findInteraction(this.app.playerPos) ?? this.app.trials.findInteraction(this.app.playerPos) ?? this.app.pois.findInteraction(this.app.playerPos) ?? this.app.vistas.findInteraction(this.app.playerPos);
      if (node) return node;
    }

    for (const c of this.app.world.chests) {
      if (!c.opened && this.app.playerPos.distanceTo(c.position) < 3.2) {
        const aliveGuards = this.countAliveGuards(c.sealedByIds);
        if (aliveGuards > 0) {
          return {
            label: `🔒 Rương Phong Ấn — Tiêu diệt ${aliveGuards} yêu ma canh trại quanh đây để giải phong ấn!`,
            action: () =>
              this.app.hud.showToast(`🔒 Còn ${aliveGuards} yêu ma canh rương`),
          };
        }
        return {
          label: `[E] Mở ${c.label}`,
          action: () => this.openChest(c),
        };
      }
    }

    for (const sh of this.app.world.shrines) {
      if (!sh.used && this.app.playerPos.distanceTo(sh.position) < 3.0) {
        return {
          label: '[E] Hấp thu Linh Tuyền (Hồi 65% HP/MP + 40 Đao Ý)',
          action: () => this.useHealingShrine(sh),
        };
      }
    }

    for (const al of this.app.world.altars) {
      if (!al.activated && this.app.playerPos.distanceTo(al.position) < 3.0) {
        return {
          label: `[E] Kích hoạt ${al.label}`,
          action: () => this.activateAltar(al),
        };
      }
    }

    if (!this.app.world.bossGate.unlocked && this.app.playerPos.distanceTo(this.app.world.bossGate.position) < 3.8) {
      return {
        label: this.app.player.hasBossKey
          ? `[E] Dùng Chìa Khóa mở Cổng Boss Tầng #${this.app.player.currentMapId}!`
          : '🔒 Cổng Boss đang khóa — Tìm nhánh phòng Kho Báu (màu nâu trên Minimap) mở Rương Vàng lấy Chìa!',
        action: () => this.tryUnlockBossGate(),
      };
    }

    return null;
  }

  countAliveGuards(guardIds?: string[]): number {
    if (!guardIds || guardIds.length === 0) return 0;
    let alive = 0;
    for (const id of guardIds) {
      const e = this.app.enemies.enemies.find((en) => en.id === id);
      if (e) {
        if (e.state !== 'dead') alive += 1;
      } else if (this.app.enemies.pendingSpawns.some((sp) => sp.id === id)) {
        alive += 1;
      }
    }
    return alive;
  }

  unlockWaypoint(wp: WaypointInstance): void {
    wp.unlocked = true;
    this.app.unlockedWaypoints.add(wp.id);
    this.app.bus.emit({ type: 'signal', key: 'waypoint', count: 1 });
    const cMat = wp.crystal.material as THREE.MeshStandardMaterial;
    cMat.color.setHex(0x22d3ee);
    cMat.emissive.setHex(0x0ea5e9);
    cMat.emissiveIntensity = 1.25;
    (wp.ring.material as THREE.MeshBasicMaterial).color.setHex(0x38bdf8);

    this.app.player.hp = this.app.player.maxHp;
    this.app.player.mp = this.app.player.maxMp;
    gainBladeSpirit(this.app.player, 35);
    this.app.audio.playBreakthrough();
    this.app.vfx.spawnShockwave(wp.position, 5.2, 0x22d3ee, 0.72);
    this.app.vfx.spawnBurst(wp.position.clone().add(new THREE.Vector3(0, 2.2, 0)), 0x22d3ee, 22);
    this.app.hud.showToast(
      `✨ Đã kích hoạt Điểm Truyền Tống · ${wp.name}`
    );
  }

  tryInteract(): void {
    const target = this.findNearestInteractable();
    target?.action();
  }

  openChest(chest: WorldBuildResult['chests'][number]): void {
    chest.opened = true;
    this.app.bus.emit({ type: 'signal', key: 'chest', count: 1 });
    chest.glowMesh.visible = false;
    this.app.player.openedChests.push(chest.id);
    this.app.playerAnimator?.playOnce('interact', 0.35, 1.4);
    this.app.audio.playChestOpen();
    this.app.vfx.spawnShockwave(chest.position, 2.8, chest.isGold ? 0xfbbf24 : 0x38bdf8, 0.55);
    this.app.vfx.spawnBurst(chest.position.clone().add(new THREE.Vector3(0, 0.9, 0)), 0xfbbf24, 18);

    this.app.vfx.spawnLootDrop('stone', chest.stoneReward, chest.position.clone().add(new THREE.Vector3(-0.7, 0, 0.9)));
    if (chest.pillReward > 0) {
      this.app.vfx.spawnLootDrop('pill', chest.pillReward, chest.position.clone().add(new THREE.Vector3(0.7, 0, 0.9)));
    }
    if (chest.grantsKey) {
      this.app.vfx.spawnLootDrop('key', 1, chest.position.clone().add(new THREE.Vector3(0, 0, 1.2)));
    }
    this.app.hud.showToast(`Mở ${chest.label}: +${chest.stoneReward} Linh Thạch, +${chest.pillReward} Đan Dược!`);
    if (chest.isGold && !this.app.world?.isOpenWorld) this.app.dungeon.onGoldChest();
    if (chest.isGold) {
      setTimeout(() => this.app.progression.promptDaoFruitChoice(`Bảo Rương Hoàng Kim · ${chest.label}`), 450);
    }
    this.app.session.persistProgress();
  }

  useHealingShrine(shrine: WorldBuildResult['shrines'][number]): void {
    shrine.used = true;
    shrine.ring.visible = false;
    (shrine.crystal.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.08;
    const hpAdd = Math.round(this.app.player.maxHp * 0.65);
    const mpAdd = Math.round(this.app.player.maxMp * 0.65);
    this.app.player.hp = Math.min(this.app.player.maxHp, this.app.player.hp + hpAdd);
    this.app.player.mp = Math.min(this.app.player.maxMp, this.app.player.mp + mpAdd);
    gainBladeSpirit(this.app.player, 40);
    this.app.audio.playHeal();
    this.app.vfx.spawnShockwave(shrine.position, 4.2, 0x34d399, 0.65);
    this.app.vfx.spawnBurst(this.app.playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x34d399, 18);
    this.app.hud.spawnFloatingNumber(this.app.playerPos.clone().add(new THREE.Vector3(0, 2.35, 0)), `LINH TUYỀN +${hpAdd} HP`, '#34d399', 19);
    this.app.hud.showToast('Linh Tuyền: hồi 65% HP/MP, +40 Đao Ý');
  }

  activateAltar(altar: WorldBuildResult['altars'][number]): void {
    altar.activated = true;
    altar.ring.visible = false;
    (altar.crystal.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.12;
    if (altar.buffKind === 'atk') this.app.mapBuffAtk = true;
    else if (altar.buffKind === 'crit') this.app.mapBuffCrit = true;
    else this.app.mapBuffSpeed = true;
    gainBladeSpirit(this.app.player, 25);
    this.app.audio.playBreakthrough();
    const color = altar.buffKind === 'atk' ? 0xf97316 : altar.buffKind === 'crit' ? 0xc084fc : 0x22d3ee;
    this.app.vfx.spawnShockwave(altar.position, 5.0, color, 0.7);
    this.app.vfx.spawnBurst(altar.position.clone().add(new THREE.Vector3(0, 1.5, 0)), color, 20);
    this.app.hud.showToast(`✨ Đã nhận chúc phúc từ ${altar.label}!`);
  }

  tryUnlockBossGate(): void {
    if (!this.app.world) return;
    if (!this.app.player.hasBossKey) {
      this.app.hud.showToast('Cần chìa khóa trong rương vàng ở phòng kho báu');
      return;
    }
    this.app.world.bossGate.unlocked = true;
    this.app.world.bossGate.collider.active = false;
    this.app.world.bossGate.sealMesh.visible = false;
    this.app.audio.playGateOpen();
    this.app.cameraRig.addShake(0.32);
    this.app.vfx.spawnShockwave(this.app.world.bossGate.position, 4.5, 0xfbbf24, 0.7);

    this.app.bus.emit({ type: 'dungeon:gate_unlocked' });
    this.app.session.persistProgress();
  }
}
