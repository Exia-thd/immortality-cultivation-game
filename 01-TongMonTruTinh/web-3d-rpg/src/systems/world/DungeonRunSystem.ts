import * as THREE from 'three';
import { tr } from '../../core/i18n';
import { getFloorBand } from '../../core/dungeonAssembler';
import { DungeonModifierId, getModifier, lootBonus, modifierPicks, rollModifierChoices, TIME_LIMIT_SECONDS } from '../../core/dungeonModifiers';
import { formatClock, recordClear } from '../../core/dungeonRun';
import type { DifficultyId } from '../../core/types';
import { openModifierModal } from '../../ui/panels/ModifierModal';
import type { EnemyEntity } from '../../game/enemyController';
import type { GameApp } from '../../game/gameApp';

/** One dungeon run: omens picked at the door, their effects, the clock, loot and records. */
export class DungeonRunSystem {
  elapsed = 0;
  private boltTimer = 6;
  private finished = false;

  constructor(private readonly app: GameApp) {}

  private get progress() {
    return this.app.quests.progress.dungeon;
  }

  has(id: DungeonModifierId): boolean {
    return Boolean(this.app.world && !this.app.world.isOpenWorld) && this.progress.modifiers.includes(id);
  }

  /** Asks for the floor's omens, then calls `enter`. Shallow floors go straight in. */
  chooseModifiers(floor: number, enter: () => void): void {
    const total = modifierPicks(floor);
    const chosen: DungeonModifierId[] = [];
    const next = () => {
      if (chosen.length >= total) {
        this.progress.modifiers = chosen;
        enter();
        return;
      }
      this.app.cameraRig.exitLock();
      openModifierModal(this.app.hud, {
        floor,
        pick: chosen.length + 1,
        total,
        choices: rollModifierChoices(floor, chosen.length, chosen),
        onPick: (m) => {
          chosen.push(m.id);
          next();
        },
        onCancel: () => this.app.cameraControl.closeModalAndResume(true),
      });
    };
    next();
  }

  /** Called when a floor finished building. */
  begin(): void {
    this.elapsed = 0;
    this.finished = false;
    this.boltTimer = 6;
    const foggy = this.has('suong_mu');
    this.app.hud.setMinimapHidden(foggy);
    if (foggy && this.app.scene.fog instanceof THREE.FogExp2) this.app.scene.fog.density = 0.075;
  }

  /** Called when the player leaves for the open world. */
  leave(): void {
    this.app.hud.setMinimapHidden(false);
    this.app.hud.setMechanicWidget(null);
  }

  update(dt: number): void {
    const { app } = this;
    if (app.player.hp <= 0 || this.finished) return;
    this.elapsed += dt;
    if (this.has('hu_khong')) app.player.hp = Math.max(1, app.player.hp - app.player.maxHp * 0.01 * dt);
    if (this.has('thien_loi')) {
      this.boltTimer -= dt;
      if (this.boltTimer <= 0) {
        this.boltTimer = 3.5 + Math.random() * 2.5;
        this.callBolt();
      }
    }
    const ids = this.progress.modifiers;
    if (ids.length === 0) return;
    const timed = this.has('thoi_han');
    const left = TIME_LIMIT_SECONDS - this.elapsed;
    app.hud.setMechanicWidget({
      icon: ids.map((id) => getModifier(id)!.icon).join(' '),
      label: timed ? formatClock(Math.max(0, left)) : tr('Dị Tượng', 'Omens'),
      value: timed ? Math.max(0, left / TIME_LIMIT_SECONDS) : 1,
      color: '#fbbf24',
      hint: timed && left <= 0 ? tr('Quá giờ: mất thưởng Thời Hạn', 'Too late: the time bonus is gone') : `Loot +${Math.round(lootBonus(ids, this.elapsed) * 100)}%`,
      alert: timed && left > 0 && left < 45,
    });
  }

  private callBolt(): void {
    const { app } = this;
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 7;
    const pos = new THREE.Vector3(app.playerPos.x + Math.cos(a) * r, app.playerPos.y, app.playerPos.z + Math.sin(a) * r);
    app.vfx.spawnTelegraph(pos, 2.8, 1.2, Math.round(app.player.maxHp * 0.16), (at, radius, dmg) => {
      app.vfx.spawnLightningBolt(at, 0xc084fc);
      app.audio.playElectricCrack();
      if (Math.hypot(app.playerPos.x - at.x, app.playerPos.z - at.z) <= radius) app.damage.damagePlayer(dmg, 'Loi', 'blue');
      app.damage.applyRadiusDamage(at, radius, 1.5, 'Loi');
    }, { signal: 'blue', element: 'Loi' });
  }

  /** The player was hurt by `attacker`. */
  onPlayerHurt(attacker?: EnemyEntity): void {
    if (attacker && attacker.state !== 'dead' && this.has('huyet_nguyet')) {
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + attacker.maxHp * (attacker.archetype.isBoss ? 0.01 : 0.05));
    }
  }

  /** The player dealt `amount`. */
  onDamageDealt(amount: number): void {
    if (!this.has('guong_ma')) return;
    const { player } = this.app;
    player.hp = Math.max(1, player.hp - Math.min(amount * 0.1, player.maxHp * 0.015));
  }

  onKill(enemy: EnemyEntity): void {
    const { player } = this.app;
    if (this.has('hu_khong')) player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.05);
    if (enemy.archetype.isMiniBoss && Math.random() < 0.5) this.app.gear.dropGear(player.currentMapId, lootBonus(this.progress.modifiers, 0));
  }

  onGoldChest(): void {
    if (Math.random() < 0.4) this.app.gear.dropGear(this.app.player.currentMapId, lootBonus(this.progress.modifiers, 0));
  }

  /** Boss down: loot, records, and the lines for the victory window. */
  finish(boss: EnemyEntity): string[] {
    this.finished = true;
    this.app.bus.emit({ type: 'signal', key: 'floor', count: 1 });
    this.app.hud.setMechanicWidget(null);
    const floor = this.app.player.currentMapId;
    const bonus = lootBonus(this.progress.modifiers, this.elapsed);
    const lines = [this.app.gear.dropGear(floor, bonus)];
    if (Math.random() < bonus) lines.push(this.app.gear.dropGear(floor, bonus));
    const core = this.app.gear.dropCore(boss);
    if (core) lines.push(core);
    const rec = recordClear(this.progress, floor, this.app.player.difficulty as DifficultyId, this.elapsed);
    lines.push(
      `⏱️ ${formatClock(this.elapsed)}${rec.newBest ? ` · ${tr(`kỷ lục dải ${getFloorBand(floor).label}`, 'band record')}` : ''}${rec.newHighest ? ` · ${tr('tầng cao nhất mới', 'new highest floor')}` : ''}`
    );
    return lines;
  }
}
