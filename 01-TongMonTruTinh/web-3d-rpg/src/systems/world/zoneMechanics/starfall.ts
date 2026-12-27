import * as THREE from 'three';
import { computePlayerAttack } from '../../../core/combatMath';
import { tr } from '../../../core/i18n';
import type { OpenZoneBlueprint } from '../../../core/openWorldGenerator';
import { nextStarDelay, SHARD_LIFETIME, STAR_RADIUS, STAR_WARNING } from '../../../core/zoneMechanics';
import { createNode, type ZoneNode } from './nodeLooks';
import { disposeOwned, flatDist, type MechanicContext, type MechanicWidget, type ZoneMechanic } from './types';

const CALL_COOLDOWN = 45;

/** Stars hunt whoever crosses the open plain; what is left of one is worth running back for. */
export class StarfallMechanic implements ZoneMechanic {
  private readonly altars: Array<ZoneNode & { cooldown: number }>;
  private readonly mark: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly star: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly shard: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private timer = 12;
  private fall = -1;
  private shardLeft = 0;

  constructor(private readonly ctx: MechanicContext) {
    this.altars = ctx.nodes.map((n) => Object.assign(createNode(ctx, n, 'star'), { cooldown: 0 }));
    const glow = (color: number, opacity = 1): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
    this.mark = new THREE.Mesh(new THREE.RingGeometry(STAR_RADIUS * 0.86, STAR_RADIUS, 48).rotateX(-Math.PI / 2), glow(0xffcf5a, 0.85));
    this.star = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), glow(0xfff0c0));
    const tail = new THREE.Mesh(new THREE.ConeGeometry(1.3, 15, 10, 1, true).translate(0, 8, 0), glow(0xffc46b, 0.45));
    this.star.add(tail);
    this.shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.75), glow(0xffe08a));
    this.shard.add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.5, 16, 8, 1, true).translate(0, 8, 0), glow(0xffe08a, 0.3)));
    for (const m of [this.mark, this.star, this.shard]) {
      m.visible = false;
      ctx.group.add(m);
    }
  }

  private get sheltered(): boolean {
    const { app, world } = this.ctx;
    if (Math.hypot(app.playerPos.x, app.playerPos.z) < 36) return true;
    return (world.blueprint as OpenZoneBlueprint).villages.some((v) => flatDist(app.playerPos, v) < 55);
  }

  private drop(x: number, z: number): void {
    this.fall = 0;
    this.mark.position.set(x, this.ctx.world.getGroundHeight(x, z) + 0.2, z);
    this.mark.visible = true;
    this.star.visible = true;
    this.ctx.app.audio.playAttackWarning('red');
  }

  update(dt: number): void {
    const { app } = this.ctx;
    for (const a of this.altars) {
      a.cooldown = Math.max(0, a.cooldown - dt);
      a.shine(a.cooldown > 0 ? 0.1 : 1);
    }
    this.stepShard(dt);
    if (this.fall < 0) {
      if (this.sheltered || app.player.hp <= 0) return;
      this.timer -= dt;
      if (this.timer > 0) return;
      this.timer = nextStarDelay(app.player.difficulty, Math.random());
      this.drop(app.playerPos.x, app.playerPos.z);
    }
    this.fall += dt;
    const k = Math.min(1, this.fall / STAR_WARNING);
    this.mark.scale.setScalar(1.35 - 0.35 * k);
    this.mark.material.color.setHex(k < 0.6 ? 0xffcf5a : 0xff6a3a);
    const up = (1 - k) * 90;
    this.star.position.copy(this.mark.position).add(new THREE.Vector3(up * 0.42, up + 0.5, up * 0.2));
    this.star.rotation.set(0.2, 0, -0.4);
    if (k >= 1) this.crash();
  }

  private crash(): void {
    const { app } = this.ctx;
    const at = this.mark.position.clone();
    this.fall = -1;
    this.mark.visible = false;
    this.star.visible = false;
    app.vfx.spawnShockwave(at, STAR_RADIUS * 1.6, 0xffcf5a, 0.6);
    app.vfx.spawnBurst(at.clone().add(new THREE.Vector3(0, 0.6, 0)), 0xffe08a, 26);
    app.audio.playLightning(true);
    app.cameraRig.addShake(0.35);
    for (const e of app.enemies.enemies) {
      if (e.state === 'dead' || flatDist(at, e.position) > STAR_RADIUS) continue;
      const { killed } = app.enemies.damageEnemy(e, Math.round(computePlayerAttack(app.player) * 4));
      if (killed) app.damage.onEnemyKilled(e);
    }
    if (flatDist(app.playerPos, at) <= STAR_RADIUS && app.playerPos.y - at.y < 6) {
      app.damage.damagePlayer(Math.round(app.player.maxHp * (app.player.difficulty === 'pham_nhan' ? 0.12 : 0.22)), 'Kim');
    }
    this.shardLeft = SHARD_LIFETIME;
    this.shard.position.copy(at).add(new THREE.Vector3(0, 0.9, 0));
    this.shard.visible = true;
  }

  private stepShard(dt: number): void {
    if (this.shardLeft <= 0) return;
    const { app } = this.ctx;
    this.shardLeft -= dt;
    this.shard.rotation.y += dt * 3;
    this.shard.material.opacity = Math.min(1, 0.25 + this.shardLeft / SHARD_LIFETIME);
    const taken = app.player.hp > 0 && app.playerPos.distanceTo(this.shard.position) < 2.6;
    if (!taken && this.shardLeft > 0) return;
    this.shard.visible = false;
    this.shardLeft = 0;
    if (!taken) return;
    const stones = Math.round(20 + app.player.level * 4);
    app.vfx.spawnLootDrop('stone', stones, this.shard.position.clone().add(new THREE.Vector3(0.6, -0.6, 0.6)));
    app.player.mp = Math.min(app.player.maxMp, app.player.mp + app.player.maxMp * 0.3);
    app.progression.grantPlayerXp(15 + app.player.level * 5);
    app.audio.playOrbCollect();
    app.hud.spawnFloatingNumber(app.playerPos.clone().add(new THREE.Vector3(0, 2.4, 0)), tr('🌠 MẢNH SAO', '🌠 STAR SHARD'), '#fde68a', 19);
    app.bus.emit({ type: 'signal', key: 'mechanic:tinh_van', count: 1 });
  }

  findInteraction(pos: THREE.Vector3) {
    if (this.fall >= 0 || this.shardLeft > 0) return null;
    for (const a of this.altars) {
      const distance = flatDist(pos, a.pos);
      if (a.cooldown > 0 || distance > 4) continue;
      return {
        label: tr('[E] Gọi một vì sao xuống', '[E] Call down a star'),
        distance,
        action: () => {
          a.cooldown = CALL_COOLDOWN;
          const { x, z } = this.ctx.app.playerPos;
          const d = Math.hypot(x - a.pos.x, z - a.pos.z) || 1;
          this.drop(a.pos.x + ((x - a.pos.x) / d) * 11, a.pos.z + ((z - a.pos.z) / d) * 11);
        },
      };
    }
    return null;
  }

  widget(): MechanicWidget {
    const base = { icon: '🌠', color: '#fcd34d' };
    if (this.fall >= 0) {
      const inside = flatDist(this.ctx.app.playerPos, this.mark.position) < STAR_RADIUS;
      return { ...base, label: tr('Lưu Tinh Đang Rơi', 'A Star Is Falling'), value: this.fall / STAR_WARNING, hint: inside ? tr('Ra khỏi vòng vàng!', 'Get out of the golden ring!') : tr('Chờ tiếng nổ rồi quay lại nhặt', 'Wait for the crash, then run back'), alert: inside };
    }
    if (this.shardLeft > 0) {
      return { ...base, label: tr('Mảnh Sao Còn Ấm', 'The Shard Is Warm'), value: this.shardLeft / SHARD_LIFETIME, hint: tr('Chạm vào trước khi nó nguội', 'Touch it before it goes cold') };
    }
    return {
      ...base,
      label: tr('Lưu Tinh', 'Falling Stars'),
      value: Math.max(0, 1 - this.timer / 26),
      hint: this.sheltered ? tr('Đang ở nơi an toàn', 'You are sheltered here') : tr('Sao rơi quanh kẻ đi giữa đồng trống', 'Stars fall on those who cross the open plain'),
    };
  }

  dispose(): void {
    this.altars.forEach((a) => a.dispose());
    disposeOwned([this.mark, this.star, this.shard]);
  }
}
