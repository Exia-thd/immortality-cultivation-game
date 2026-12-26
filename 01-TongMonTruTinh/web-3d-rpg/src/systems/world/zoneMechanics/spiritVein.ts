import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { gainBladeSpirit } from '../../../core/combatMath';
import { tr } from '../../../core/i18n';
import { VEIN_CHANNEL_TIME, VEIN_COOLDOWN } from '../../../core/zoneMechanics';
import { disposeOwned, flatDist, MechanicContext, MechanicWidget, nodePosition, ZoneMechanic } from './types';

interface Vein {
  pos: THREE.Vector3;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  cooldown: number;
}

/** Glowing cracks that hug the ground around a node. */
function createCracks(ctx: MechanicContext, pos: THREE.Vector3): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.399;
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 6; s++) {
      const r = s * (0.75 + (i % 3) * 0.16);
      const w = a + Math.sin(s * 1.7 + i) * 0.3;
      const x = Math.cos(w) * r;
      const z = Math.sin(w) * r;
      pts.push(new THREE.Vector3(x, ctx.world.getGroundHeight(pos.x + x, pos.z + z) - pos.y + 0.03, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const g = new THREE.TubeGeometry(curve, 16, 0.1, 5);
    parts.push(g);
  }
  const merged = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return merged;
}

/** Linh Mạch: stand on a vein and channel it for qi and cultivation; it needs five minutes to refill. */
export class SpiritVeinMechanic implements ZoneMechanic {
  private readonly veins: Vein[] = [];
  private channel: { vein: Vein; t: number } | null = null;

  constructor(private readonly ctx: MechanicContext) {
    for (const n of ctx.nodes) {
      const pos = nodePosition(ctx, n);
      const mesh = new THREE.Mesh(createCracks(ctx, pos), new THREE.MeshBasicMaterial({ color: 0x5ff2e0, transparent: true, opacity: 0.9 }));
      mesh.position.copy(pos);
      ctx.group.add(mesh);
      this.veins.push({ pos, mesh, cooldown: 0 });
    }
  }

  update(dt: number): void {
    const { app } = this.ctx;
    for (const v of this.veins) {
      v.cooldown = Math.max(0, v.cooldown - dt);
      v.mesh.material.opacity = v.cooldown > 0 ? 0.1 : 0.65 + Math.sin(app.elapsed * 2.2 + v.pos.x) * 0.25;
    }
    if (!this.channel) return;
    if (flatDist(app.playerPos, this.channel.vein.pos) > 5.5 || app.player.hp <= 0) {
      this.channel = null;
      app.hud.showToast(tr('Mạch khí đứt đoạn: hãy đứng yên trên linh mạch.', 'The flow broke: stay on the vein.'));
      return;
    }
    this.channel.t += dt;
    app.player.mp = Math.min(app.player.maxMp, app.player.mp + app.player.maxMp * 0.4 * dt);
    if (Math.floor(this.channel.t * 4) !== Math.floor((this.channel.t - dt) * 4)) {
      app.vfx.spawnBurst(app.playerPos.clone().setY(app.playerPos.y + 0.4), 0x5ff2e0, 5);
    }
    if (this.channel.t < VEIN_CHANNEL_TIME) return;
    this.channel.vein.cooldown = VEIN_COOLDOWN;
    this.channel = null;
    app.player.mp = app.player.maxMp;
    gainBladeSpirit(app.player, 40);
    app.progression.grantPlayerXp(40 + app.player.level * 12);
    app.vfx.spawnShockwave(app.playerPos, 5, 0x5ff2e0, 0.7);
    app.audio.playBreakthrough();
    app.bus.emit({ type: 'signal', key: 'mechanic:linh_mach', count: 1 });
  }

  findInteraction(pos: THREE.Vector3) {
    if (this.channel) return null;
    for (const v of this.veins) {
      const distance = flatDist(pos, v.pos);
      if (v.cooldown > 0 || distance > 4.5) continue;
      return {
        label: tr('[E] Hấp thụ Linh Mạch', '[E] Absorb the Spirit Vein'),
        distance,
        action: () => {
          this.channel = { vein: v, t: 0 };
          this.ctx.app.playerAnimator?.playOnce('interact', 0.4, 0.8);
        },
      };
    }
    return null;
  }

  widget(): MechanicWidget | null {
    if (this.channel) {
      return { icon: '🌀', label: tr('Linh Mạch', 'Spirit Vein'), value: this.channel.t / VEIN_CHANNEL_TIME, color: '#5ff2e0', hint: tr('Đang hấp thụ, đừng rời mạch', 'Absorbing, stay on the vein') };
    }
    const near = this.veins.find((v) => flatDist(this.ctx.app.playerPos, v.pos) < 40);
    if (!near) return null;
    return {
      icon: '🌀',
      label: tr('Linh Mạch', 'Spirit Vein'),
      value: 1 - near.cooldown / VEIN_COOLDOWN,
      color: '#5ff2e0',
      hint: near.cooldown > 0 ? tr(`Hồi mạch sau ${Math.ceil(near.cooldown)} giây`, `Refills in ${Math.ceil(near.cooldown)}s`) : tr('Mạch đầy linh khí', 'Brimming with qi'),
    };
  }

  dispose(): void {
    disposeOwned(this.veins.map((v) => v.mesh));
  }
}
