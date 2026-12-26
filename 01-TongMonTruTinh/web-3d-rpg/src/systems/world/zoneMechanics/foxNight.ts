import * as THREE from 'three';
import { tr } from '../../../core/i18n';
import { FOX_ALTAR_COOLDOWN, NIGHT_ATTACK_MULT, NIGHT_REWARD_MULT } from '../../../core/zoneMechanics';
import { DIFFICULTIES } from '../../../data/difficulties';
import type { EnemyEntity } from '../../../game/enemyController';
import { disposeOwned, flatDist, MechanicContext, MechanicWidget, nodePosition, ZoneMechanic } from './types';

interface Altar {
  pos: THREE.Vector3;
  root: THREE.Group;
  moon: THREE.MeshBasicMaterial;
  cooldown: number;
  foxes: EnemyEntity[];
}

/** Ngày / Đêm hai mặt: a gentle valley by day; at night demons grow stronger and moon altars call the fox spirits. */
export class FoxNightMechanic implements ZoneMechanic {
  private readonly altars: Altar[] = [];

  constructor(private readonly ctx: MechanicContext) {
    for (const n of ctx.nodes) {
      const pos = nodePosition(ctx, n);
      const root = new THREE.Group();
      const stone = new THREE.MeshStandardMaterial({ color: 0xa79a92, roughness: 0.9 });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 0.9, 8), stone);
      base.position.y = 0.3;
      const frame = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.16, 8, 32), stone.clone());
      frame.position.y = 2.2;
      const moon = new THREE.MeshBasicMaterial({ color: 0xfff1cf, transparent: true, opacity: 0.25, side: THREE.DoubleSide });
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1.2, 32), moon);
      disc.position.y = 2.2;
      root.add(base, frame, disc);
      root.position.copy(pos);
      root.traverse((o) => (o.castShadow = o !== disc));
      ctx.group.add(root);
      this.altars.push({ pos, root, moon, cooldown: 0, foxes: [] });
    }
  }

  private get night(): boolean {
    return this.ctx.app.timeOfDay === 'night';
  }

  update(dt: number): void {
    const { app } = this.ctx;
    for (const a of this.altars) {
      a.cooldown = Math.max(0, a.cooldown - dt);
      a.moon.opacity = this.night && a.cooldown <= 0 ? 0.85 + Math.sin(app.elapsed * 2) * 0.12 : 0.18;
      a.root.children[1].rotation.z += dt * 0.3;
      if (a.foxes.length === 0 || a.foxes.some((f) => f.state !== 'dead')) continue;
      a.foxes = [];
      a.cooldown = FOX_ALTAR_COOLDOWN;
      const stones = Math.round(120 + app.player.level * 14);
      app.vfx.spawnShockwave(a.pos, 5, 0xffb4d0, 0.8);
      app.audio.playBreakthrough();
      app.vfx.spawnLootDrop('stone', stones, a.pos.clone().add(new THREE.Vector3(1.6, 0, 1.6)));
      app.vfx.spawnLootDrop('pill', 2, a.pos.clone().add(new THREE.Vector3(-1.6, 0, 1.6)));
      app.progression.grantPlayerXp(60 + app.player.level * 14);
      app.bus.emit({ type: 'signal', key: 'mechanic:da_ho', count: 1 });
      app.hud.showToast(tr('🌙 Hồ linh đã lui, trăng để lại lễ vật.', '🌙 The fox spirits withdraw and leave a gift.'));
    }
  }

  findInteraction(pos: THREE.Vector3) {
    const { app } = this.ctx;
    for (const a of this.altars) {
      const distance = flatDist(pos, a.pos);
      if (distance > 4 || a.cooldown > 0 || a.foxes.length > 0) continue;
      if (!this.night) {
        return {
          label: tr('[E] Tọa thiền chờ trăng lên', '[E] Meditate until moonrise'),
          distance,
          action: () => {
            while (app.timeOfDay !== 'night') app.zones.cycleTimeOfDay();
          },
        };
      }
      return {
        label: tr('[E] Gọi Dạ Hồ Tinh', '[E] Call the night foxes'),
        distance,
        action: () => {
          const d = DIFFICULTIES[app.player.difficulty];
          const lv = 1 + app.player.level * 0.12;
          for (let i = 0; i < 3; i++) {
            const t = (i / 3) * Math.PI * 2;
            const fox = app.enemies.spawnQuickSummon(`fox-${Math.round(app.elapsed * 1000)}-${i}`, 'mage', a.pos.x + Math.cos(t) * 7, a.pos.z + Math.sin(t) * 7, d.hpMult * lv, d.atkMult * lv * 0.8);
            fox.displayName = tr('Dạ Hồ Tinh', 'Night Fox');
            a.foxes.push(fox);
          }
          app.vfx.spawnShockwave(a.pos, 8, 0xffb4d0, 0.8);
        },
      };
    }
    return null;
  }

  incomingMult(): number {
    return this.night ? NIGHT_ATTACK_MULT : 1;
  }

  rewardMult(): number {
    return this.night ? NIGHT_REWARD_MULT : 1;
  }

  widget(): MechanicWidget {
    const t = this.ctx.app.timeOfDay;
    return this.night
      ? { icon: '🌙', label: tr('Dạ Hồ Chi Dạ', 'Night of Foxes'), value: 1, color: '#f0abfc', hint: tr('Yêu ma mạnh hơn 25%, linh thạch rơi ×1.5', 'Demons hit 25% harder, stones ×1.5') }
      : { icon: t === 'day' ? '☀️' : '🌅', label: tr('Đào Hoa Ban Ngày', 'Valley by Day'), value: t === 'day' ? 0.2 : 0.6, color: '#fda4af', hint: tr('Nguyệt đàn chỉ thức giấc ban đêm [T]', 'Moon altars wake only at night [T]') };
  }

  dispose(): void {
    disposeOwned(this.altars.map((a) => a.root));
  }
}
