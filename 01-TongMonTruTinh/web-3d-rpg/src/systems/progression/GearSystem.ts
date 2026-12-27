import * as THREE from 'three';
import { tr } from '../../core/i18n';
import { syncPartyStatsToProgression } from '../../core/genshinMechanics';
import {
  addCore,
  addGear,
  computeGearBonuses,
  CORE_COOLDOWN,
  CORE_INFO,
  coreKindForBiome,
  equipGear,
  EquipmentState,
  findGear,
  rollGear,
  salvageGear,
  SLOT_INFO,
  socketCore,
  TIER_INFO,
  upgradeGear,
} from '../../core/equipment';
import { totalBonuses } from '../../core/cultivation/attributes';
import { openGearModal } from '../../ui/panels/GearModal';
import type { EnemyEntity } from '../../game/enemyController';
import type { GameApp } from '../../game/gameApp';

const LAST_STAND_COOLDOWN = 60;

/** Party gear: loot, equip, upgrade, and the active demon core on [L]. */
export class GearSystem {
  coreCd = 0;
  private lastStandCd = 0;

  constructor(private readonly app: GameApp) {}

  get state(): EquipmentState {
    return this.app.quests.progress.equipment;
  }

  /** Recomputes bonuses and every hero's max HP. Current HP keeps its ratio. */
  refresh(): void {
    const { player } = this.app;
    const active = this.app.partyRoster[player.classId];
    active.hp = player.hp;
    active.maxHp = player.maxHp;
    active.mp = player.mp;
    active.maxMp = player.maxMp;
    player.gear = totalBonuses(computeGearBonuses(this.state), this.app.cultivation.state);
    syncPartyStatsToProgression(this.app.partyRoster, player);
    player.maxHp = active.maxHp;
    player.hp = Math.min(player.maxHp, active.hp);
  }

  tick(dt: number): void {
    this.coreCd = Math.max(0, this.coreCd - dt);
    this.lastStandCd = Math.max(0, this.lastStandCd - dt);
  }

  /** Tier-5 talisman: turns one lethal hit per minute into 30% HP. */
  tryLastStand(): boolean {
    if (!this.app.player.gear?.lastStand || this.lastStandCd > 0) return false;
    this.lastStandCd = LAST_STAND_COOLDOWN;
    this.app.player.hp = Math.round(this.app.player.maxHp * 0.3);
    this.app.cds.invuln = Math.max(this.app.cds.invuln, 1.5);
    this.app.vfx.spawnShockwave(this.app.playerPos, 5, 0xf87171, 0.8);
    this.app.audio.playBreakthrough();
    this.app.hud.showToast(tr('🛡️ Hộ Phù Hồng Mông cản một đòn chí tử!', '🛡️ The Primordial Talisman stops a lethal blow!'));
    return true;
  }

  dropGear(floor: number, bonus: number): string {
    const item = rollGear(this.state, floor, bonus, Math.random);
    const { salvaged } = addGear(this.state, item);
    const line = `${SLOT_INFO[item.slot].icon} ${tr(SLOT_INFO[item.slot].vi, SLOT_INFO[item.slot].en)} · ${tr(TIER_INFO[item.tier].vi, TIER_INFO[item.tier].en)}`;
    this.app.hud.showToast(
      salvaged ? tr(`${line} (túi đầy, đã tách món yếu nhất)`, `${line} (bag full, weakest item salvaged)`) : tr(`Nhặt được ${line}. Mở trang bị [I]`, `Found ${line}. Open gear [I]`)
    );
    return line;
  }

  dropCore(boss: EnemyEntity): string | null {
    const { biome } = this.app.world!.blueprint;
    const kind = coreKindForBiome(biome.id, biome.treeStyle);
    const name = boss.displayName.split('·').pop()!.trim();
    if (!addCore(this.state, { id: `c${this.state.nextId++}`, kind, name })) return null;
    return `${CORE_INFO[kind].icon} ${tr('Yêu Đan', 'Demon Core')} · ${name}`;
  }

  /** `atSmith` also allows upgrading and salvaging. */
  openModal(atSmith = false): void {
    if (this.app.mode !== 'playing') return;
    this.app.keys.clear();
    this.app.cameraRig.exitLock(true);
    const reopen = () => this.openModal(atSmith);
    const changed = () => {
      this.refresh();
      this.app.session.persistProgress();
      reopen();
    };
    openGearModal(this.app.hud, {
      state: this.state,
      bonuses: computeGearBonuses(this.state),
      stones: this.app.player.spiritStones,
      atSmith,
      onEquip: (id) => {
        if (equipGear(this.state, id)) this.app.audio.playPartySwap();
        changed();
      },
      onSalvage: (id) => {
        const n = salvageGear(this.state, id);
        this.app.hud.showToast(tr(`Tách được ${n} Tinh Thiết.`, `Salvaged into ${n} refined iron.`));
        changed();
      },
      onUpgrade: (id) => {
        const res = upgradeGear(this.state, id, this.app.player.spiritStones);
        if (res.ok) {
          this.app.player.spiritStones -= res.stonesSpent;
          this.app.audio.playParryClash();
          this.app.bus.emit({ type: 'signal', key: 'upgrade', count: 1 });
          this.app.hud.showToast(tr(`🔨 Cường hóa lên +${findGear(this.state, id)!.level}!`, `🔨 Upgraded to +${findGear(this.state, id)!.level}!`));
        }
        changed();
      },
      onSocket: (id) => {
        if (socketCore(this.state, id)) this.app.audio.playCast();
        changed();
      },
      onClose: () => this.app.cameraControl.closeModalAndResume(true),
    });
  }

  castCore(): void {
    const { app } = this;
    const core = this.state.equipped.ngoc_boi?.core;
    if (app.player.hp <= 0) return;
    if (!core) {
      app.hud.showToast(tr('Chưa gắn Yêu Đan vào Ngọc Bội [I].', 'No demon core in your pendant [I].'));
      return;
    }
    if (this.coreCd > 0) {
      app.hud.showToast(tr(`Yêu Đan hồi sau ${Math.ceil(this.coreCd)} giây.`, `Demon core ready in ${Math.ceil(this.coreCd)} s.`));
      return;
    }
    this.coreCd = CORE_COOLDOWN;
    app.audio.playCast();
    const near = (r: number) =>
      app.enemies.enemies
        .filter((e) => e.state !== 'dead' && e.position.distanceTo(app.playerPos) <= r)
        .sort((a, b) => a.position.distanceTo(app.playerPos) - b.position.distanceTo(app.playerPos));
    if (core.kind === 'hoa') {
      app.vfx.spawnShockwave(app.playerPos, 8, 0xf97316, 0.8);
      app.damage.applyRadiusDamage(app.playerPos, 8, 3, 'Hoa');
    } else if (core.kind === 'loi') {
      for (const e of near(16).slice(0, 4)) {
        app.vfx.spawnLightningBolt(e.position, 0xc084fc);
        app.damage.dealDamageToEnemy(e, 2.2, 'Loi');
      }
    } else if (core.kind === 'bang') {
      app.vfx.spawnShockwave(app.playerPos, 9, 0x7dd3fc, 0.8);
      for (const e of near(9)) {
        app.damage.dealDamageToEnemy(e, 1, 'Thuy');
        if (e.state === 'dead' || e.archetype.isBoss) continue;
        e.state = 'stunned';
        e.stunTimer = Math.max(e.stunTimer, 3);
      }
    } else {
      app.player.hp = Math.min(app.player.maxHp, app.player.hp + app.player.maxHp * 0.3);
      app.player.mp = Math.min(app.player.maxMp, app.player.mp + 40);
      app.vfx.spawnShockwave(app.playerPos, 4, 0x34d399, 0.7);
    }
    app.hud.spawnFloatingNumber(app.playerPos.clone().add(new THREE.Vector3(0, 2.6, 0)), `${CORE_INFO[core.kind].icon} ${core.name}`, '#fde68a', 18);
  }
}
