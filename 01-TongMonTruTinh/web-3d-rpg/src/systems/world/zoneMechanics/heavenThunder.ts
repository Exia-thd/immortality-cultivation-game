import * as THREE from 'three';
import { computePlayerAttack } from '../../../core/combatMath';
import { grantPartyElementalEnergy } from '../../../core/genshinMechanics';
import { tr } from '../../../core/i18n';
import { nextStrikeDelay, ROD_RADIUS, STRIKE_LOCK_TIME, STRIKE_RADIUS, STRIKE_TRACK_TIME } from '../../../core/zoneMechanics';
import { HERO_CLASSES } from '../../../data/heroes';
import { disposeOwned, flatDist, MechanicContext, MechanicWidget, nodePosition, ZoneMechanic } from './types';

interface Rod {
  pos: THREE.Vector3;
  root: THREE.Group;
  orb: THREE.Mesh;
}

/** Thiên Lôi: lightning hunts anyone standing in the open. Shelter, or lure it into a rod next to enemies. */
export class HeavenThunderMechanic implements ZoneMechanic {
  private readonly rods: Rod[] = [];
  private readonly mark: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private timer = 10;
  private markAge = -1;
  private sheltered = false;
  private shelterCheck = 0;

  constructor(private readonly ctx: MechanicContext) {
    for (const n of ctx.nodes) {
      const pos = nodePosition(ctx, n);
      const root = new THREE.Group();
      const metal = new THREE.MeshStandardMaterial({ color: 0x55517a, metalness: 0.5, roughness: 0.45 });
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.6, 8, 8), metal);
      pole.position.y = 4;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 0.8, 6), metal.clone());
      base.position.y = 0.2;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.7), new THREE.MeshBasicMaterial({ color: 0xc4a5ff }));
      orb.position.y = 8.8;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(ROD_RADIUS - 0.3, ROD_RADIUS, 48).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xb79bff, transparent: true, opacity: 0.32, depthWrite: false })
      );
      ring.position.y = 0.25;
      root.add(pole, base, orb, ring);
      root.position.copy(pos);
      ctx.group.add(root);
      this.rods.push({ pos, root, orb });
    }
    this.mark = new THREE.Mesh(
      new THREE.RingGeometry(STRIKE_RADIUS * 0.8, STRIKE_RADIUS, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.8, depthWrite: false })
    );
    this.mark.visible = false;
    ctx.group.add(this.mark);
  }

  private nearestRod(): Rod | undefined {
    return this.rods.find((r) => flatDist(this.ctx.app.playerPos, r.pos) < ROD_RADIUS);
  }

  /** Under something tall: a tree, a pagoda, a gate, the belly of a floating island. */
  private isUnderCover(): boolean {
    const p = this.ctx.app.playerPos;
    return this.ctx.world.colliders.some(
      (c) => c.active && (c.maxY ?? 0) > p.y + 4.5 && p.x > c.minX - 2.8 && p.x < c.maxX + 2.8 && p.z > c.minZ - 2.8 && p.z < c.maxZ + 2.8
    );
  }

  update(dt: number): void {
    const { app, world } = this.ctx;
    for (const r of this.rods) r.orb.rotation.y += dt * 2;
    this.shelterCheck -= dt;
    if (this.shelterCheck <= 0) {
      this.shelterCheck = 0.2;
      this.sheltered = this.isUnderCover() || Math.hypot(app.playerPos.x, app.playerPos.z) < 36;
    }
    if (this.markAge < 0) {
      this.timer -= dt;
      if (this.timer > 0 || app.player.hp <= 0) return;
      if (this.sheltered && !this.nearestRod()) {
        this.timer = 1.5;
        return;
      }
      this.markAge = 0;
      this.mark.visible = true;
      app.audio.playAttackWarning('red');
    }

    this.markAge += dt;
    if (this.markAge < STRIKE_TRACK_TIME) {
      const at = this.nearestRod()?.pos ?? app.playerPos;
      this.mark.position.set(at.x, world.getGroundHeight(at.x, at.z) + 0.15, at.z);
    }
    const k = this.markAge / (STRIKE_TRACK_TIME + STRIKE_LOCK_TIME);
    this.mark.scale.setScalar(1.5 - 0.5 * Math.min(1, k));
    this.mark.material.color.setHex(this.markAge < STRIKE_TRACK_TIME ? 0xc084fc : 0xff5d8f);
    if (k >= 1) this.strike();
  }

  private strike(): void {
    const { app } = this.ctx;
    const at = this.mark.position.clone();
    this.mark.visible = false;
    this.markAge = -1;
    this.timer = nextStrikeDelay(app.player.difficulty, Math.random());
    app.vfx.spawnLightningBolt(at, 0xc4a5ff);
    app.vfx.spawnShockwave(at, STRIKE_RADIUS * 1.4, 0xc4a5ff, 0.5);
    app.audio.playElectricCrack();
    app.cameraRig.addShake(0.3);

    const rod = this.rods.find((r) => flatDist(at, r.pos) < 1);
    const reach = rod ? ROD_RADIUS : STRIKE_RADIUS;
    let hits = 0;
    for (const e of app.enemies.enemies) {
      if (e.state === 'dead' || flatDist(at, e.position) > reach) continue;
      hits += 1;
      const { killed } = app.enemies.damageEnemy(e, Math.round(computePlayerAttack(app.player) * (rod ? 5 : 3)));
      if (killed) app.damage.onEnemyKilled(e);
    }
    const playerHit = !rod && flatDist(app.playerPos, at) <= STRIKE_RADIUS && app.playerPos.y - at.y < 6;
    let absorbed = false;
    if (HERO_CLASSES[app.player.classId].element === 'Loi' && (playerHit || (rod && flatDist(app.playerPos, at) < ROD_RADIUS))) {
      absorbed = true;
      app.player.mp = Math.min(app.player.maxMp, app.player.mp + app.player.maxMp * 0.35);
      grantPartyElementalEnergy(app.partyRoster, app.player.classId, 25, 0);
      app.hud.spawnFloatingNumber(app.playerPos.clone().setY(app.playerPos.y + 2.4), tr('⚡ HẤP THỤ THIÊN LÔI', '⚡ LIGHTNING ABSORBED'), '#c4b5fd', 19);
    } else if (playerHit) {
      app.damage.damagePlayer(Math.round(app.player.maxHp * (app.player.difficulty === 'pham_nhan' ? 0.12 : 0.24)), 'Loi');
    }
    if (rod || hits > 0 || absorbed) app.bus.emit({ type: 'signal', key: 'mechanic:dan_loi', count: 1 });
  }

  widget(): MechanicWidget {
    const rod = this.nearestRod();
    if (this.markAge >= 0) {
      const left = STRIKE_TRACK_TIME + STRIKE_LOCK_TIME - this.markAge;
      return {
        icon: '⚡',
        label: tr('Thiên Lôi Khóa Mục Tiêu', 'Marked by Lightning'),
        value: 1 - left / (STRIKE_TRACK_TIME + STRIKE_LOCK_TIME),
        color: '#f472b6',
        hint: rod ? tr('Lôi Trụ sẽ hút sét: dụ quái vào vòng', 'The rod will take it: lure enemies inside') : tr('Vòng đỏ thì né ra ngay!', 'Dodge out once the ring turns red!'),
        alert: !rod,
      };
    }
    return {
      icon: '⚡',
      label: tr('Thiên Lôi', 'Heaven Thunder'),
      value: Math.max(0, 1 - this.timer / 20),
      color: '#c4b5fd',
      hint: rod ? tr('Trong vòng Lôi Trụ', 'Inside a rod circle') : this.sheltered ? tr('Đang có chỗ trú', 'Sheltered') : tr('Đứng chỗ trống sẽ bị sét đánh', 'The open ground draws lightning'),
    };
  }

  dispose(): void {
    disposeOwned([...this.rods.map((r) => r.root), this.mark]);
  }
}
