import * as THREE from 'three';
import { L, tr } from '../../../core/i18n';
import type { L10n } from '../../../core/quest/questTypes';
import { restoreStamina } from '../../../core/qinggongPhysics';
import { UPDRAFT_HEIGHT, UPDRAFT_RADIUS, UPDRAFT_SPEED } from '../../../core/zoneMechanics';
import { disposeOwned, flatDist, type MechanicContext, type MechanicWidget, nodePosition, type ZoneMechanic } from './types';

export interface UpdraftSpec {
  signal: string;
  icon: string;
  label: L10n;
  color: number;
  barColor: string;
}

interface Column {
  pos: THREE.Vector3;
  root: THREE.Group;
}

/** Spinning columns that carry a traveller up to the floating islands. */
export class UpdraftMechanic implements ZoneMechanic {
  private readonly columns: Column[];
  private ride: { column: Column; counted: boolean } | null = null;
  /** The column just ridden stays shut until the rider leaves it or lands. */
  private spent: Column | null = null;

  constructor(private readonly ctx: MechanicContext, private readonly spec: UpdraftSpec) {
    this.columns = ctx.nodes.map((n) => {
      const pos = nodePosition(ctx, n);
      if (ctx.world.waterLevel !== undefined) pos.y = Math.max(pos.y, ctx.world.waterLevel);
      const root = new THREE.Group();
      root.position.copy(pos);
      const ribbon = new THREE.MeshBasicMaterial({ color: spec.color, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide });
      for (let i = 0; i < 4; i++) {
        const pts: THREE.Vector3[] = [];
        for (let s = 0; s <= 36; s++) {
          const k = s / 36;
          const a = i * (Math.PI / 2) + k * Math.PI * 7;
          const r = UPDRAFT_RADIUS * (0.55 + k * 0.75);
          pts.push(new THREE.Vector3(Math.cos(a) * r, k * UPDRAFT_HEIGHT, Math.sin(a) * r));
        }
        root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.17 + (i % 2) * 0.12, 4), ribbon.clone()));
      }
      const veil = new THREE.Mesh(new THREE.CylinderGeometry(UPDRAFT_RADIUS * 1.25, UPDRAFT_RADIUS * 0.5, UPDRAFT_HEIGHT, 24, 1, true), ribbon);
      ribbon.opacity = 0.1;
      veil.position.y = UPDRAFT_HEIGHT / 2;
      root.add(veil);
      ctx.group.add(root);
      return { pos, root };
    });
  }

  update(dt: number): void {
    const { app } = this.ctx;
    for (const c of this.columns) c.root.rotation.y -= dt * 2.4;
    const q = app.qinggong;
    const p = app.playerPos;
    const inside = this.columns.find((c) => flatDist(p, c.pos) < UPDRAFT_RADIUS && p.y < c.pos.y + UPDRAFT_HEIGHT);
    if (this.spent && (this.spent !== inside || q.mode === 'ground')) this.spent = null;
    if (!inside || inside === this.spent || app.player.hp <= 0 || q.mode === 'soar' || q.mode === 'plunge') {
      this.ride = null;
      return;
    }
    if (this.ride?.column !== inside) {
      this.ride = { column: inside, counted: false };
      app.audio.playGateOpen();
      app.vfx.spawnAirStepRing(p, this.spec.color, 3.4);
    }
    q.mode = 'air';
    q.jumpCount = 1;
    q.glideActive = false;
    q.isWading = false;
    q.vy = Math.max(q.vy, UPDRAFT_SPEED);
    restoreStamina(q, 40, dt);
    const height = p.y - inside.pos.y;
    if (!this.ride.counted && height > 14) {
      this.ride.counted = true;
      app.bus.emit({ type: 'signal', key: this.spec.signal, count: 1 });
    }
    if (height > UPDRAFT_HEIGHT - 3) this.spent = inside;
  }

  widget(): MechanicWidget | null {
    const { app } = this.ctx;
    const base = { icon: this.spec.icon, label: L(this.spec.label), color: this.spec.barColor };
    if (this.ride) {
      return { ...base, value: (app.playerPos.y - this.ride.column.pos.y) / UPDRAFT_HEIGHT, hint: tr('Giữ [Space] để lượn, [G] để bay', 'Hold [Space] to glide, [G] to fly') };
    }
    if (!this.columns.some((c) => flatDist(app.playerPos, c.pos) < 45)) return null;
    return { ...base, value: 1, hint: tr('Bước vào giữa để được nâng lên', 'Step into the middle to be lifted') };
  }

  dispose(): void {
    disposeOwned(this.columns.map((c) => c.root));
  }
}
