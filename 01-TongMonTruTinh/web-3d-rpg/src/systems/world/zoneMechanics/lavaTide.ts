import * as THREE from 'three';
import { tr } from '../../../core/i18n';
import { getLavaTide, LAVA_HIGH, LAVA_LOW, LavaTide } from '../../../core/zoneMechanics';
import { flatDist, MechanicContext, MechanicWidget, nodePosition, ZoneMechanic } from './types';

const CACHE_REFILL = 240;

interface TidalCache {
  pos: THREE.Vector3;
  root: THREE.Object3D;
  cooldown: number;
}

/** Dung Nham Triều: the lava breathes every 90 s; low tide bares shortcuts and caches on the trench floor. */
export class LavaTideMechanic implements ZoneMechanic {
  private readonly caches: TidalCache[] = [];
  private tide: LavaTide = getLavaTide(0);

  constructor(private readonly ctx: MechanicContext) {
    for (const n of ctx.nodes) {
      const pos = nodePosition(ctx, n);
      const root = ctx.app.assets.cloneProp('chest_gold');
      root.position.copy(pos);
      ctx.group.add(root);
      this.caches.push({ pos, root, cooldown: 0 });
    }
  }

  update(dt: number): void {
    const { app, world } = this.ctx;
    const before = this.tide.phase;
    this.tide = getLavaTide(app.playTimeSeconds);
    world.setLiquidLevel?.(this.tide.level);
    if (before !== this.tide.phase && (this.tide.phase === 'rising' || this.tide.phase === 'falling')) {
      app.hud.showToast(
        this.tide.phase === 'rising'
          ? tr('🌋 Dung nham đang dâng! Lên chỗ cao!', '🌋 The lava is rising! Get to high ground!')
          : tr('🌋 Dung nham rút, đáy rãnh sắp lộ ra.', '🌋 The lava ebbs, the trench floor will soon show.')
      );
      app.cameraRig.addShake(0.18);
    }
    for (const c of this.caches) {
      c.cooldown = Math.max(0, c.cooldown - dt);
      c.root.visible = c.cooldown <= 0;
    }
  }

  attuned(): boolean {
    return this.tide.phase === 'low';
  }

  findInteraction(pos: THREE.Vector3) {
    const { app } = this.ctx;
    for (const c of this.caches) {
      const distance = pos.distanceTo(c.pos);
      if (c.cooldown > 0 || distance > 3.2 || this.tide.level > c.pos.y + 0.2) continue;
      return {
        label: tr('[E] Mở Rương Đáy Nham', '[E] Open the trench cache'),
        distance,
        action: () => {
          c.cooldown = CACHE_REFILL;
          app.audio.playChestOpen();
          app.vfx.spawnBurst(c.pos.clone().setY(c.pos.y + 1), 0xff8a3c, 18);
          app.vfx.spawnLootDrop('stone', Math.round(150 + app.player.level * 15), c.pos.clone().add(new THREE.Vector3(1, 0, 0)));
          app.vfx.spawnLootDrop('pill', 2, c.pos.clone().add(new THREE.Vector3(-1, 0, 0)));
          app.quests.collectItem('thiet_khoang', 3, app.bus);
          app.bus.emit({ type: 'signal', key: 'mechanic:trieu_rut', count: 1 });
        },
      };
    }
    return null;
  }

  widget(): MechanicWidget {
    const s = Math.ceil(this.tide.secondsLeft);
    const value = (this.tide.level - LAVA_LOW) / (LAVA_HIGH - LAVA_LOW);
    const text = {
      low: tr(`Triều rút: còn ${s}s để xuống đáy rãnh`, `Low tide: ${s}s left on the trench floor`),
      rising: tr(`Đang dâng! Lên cao trong ${s}s`, `Rising! ${s}s to climb`),
      high: tr(`Triều cao, rút sau ${s}s`, `High tide, ebbs in ${s}s`),
      falling: tr(`Đang rút, lộ đáy sau ${s}s`, `Ebbing, floor bare in ${s}s`),
    }[this.tide.phase];
    const nearLava = flatDist(this.ctx.app.playerPos, { x: 0, z: 0 }) > 0 && this.ctx.world.getGroundHeight(this.ctx.app.playerPos.x, this.ctx.app.playerPos.z) < LAVA_HIGH;
    return { icon: '🌋', label: tr('Dung Nham Triều', 'Lava Tide'), value, color: '#fb923c', hint: text, alert: this.tide.phase === 'rising' && nearLava };
  }

  dispose(): void {}
}
