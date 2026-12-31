import * as THREE from 'three';
import { tr } from '../../../core/i18n';
import { flowPath, type FlowLayout, type FlowState } from '../../../core/trials/flow';
import { type LampLayout, type LampState, PREVIEW_STEP, previewTime } from '../../../core/trials/lamps';
import { type ParryLayout, type ParryState } from '../../../core/trials/parry';
import { RING_RADIUS, type RingLayout, type RingState } from '../../../core/trials/rings';
import { PAD_RADIUS, type TowerLayout, type TowerState, windBlows } from '../../../core/trials/tower';
import type { TracksLayout, TracksState } from '../../../core/trials/tracks';
import type { ArrayLayout, ArrayState } from '../../../core/trials/array';
import type { TrialKind, TrialState } from '../../../core/trials';
import type { L10n } from '../../../core/quest/questTypes';
import type { GameApp } from '../../../game/gameApp';

export interface StageContext {
  app: GameApp;
  /** Pedestal of the trial, on the ground. */
  pos: THREE.Vector3;
  root: THREE.Group;
  /** Ground height at an offset from the pedestal, relative to it. */
  ground(dx: number, dz: number): number;
}

/** What one kind of trial looks like and how it reads the player. The rules are in core/trials. */
export interface TrialStage<S extends TrialState = TrialState> {
  /** Distance at which the trial counts as abandoned. */
  reach: number;
  /** Shows the state; `null` when nobody is trying. */
  show(state: S | null, dt: number): void;
  /** Input the player gives this frame just by being where they are. */
  read(state: S): Record<string, unknown>;
  /** A piece within reach of the player's hand. */
  touch?(state: S): { index: number; label: string } | null;
  hint(state: S): string;
  /** Top of something to stand on at a world position, if any. */
  surface?(x: number, z: number, y: number): number | null;
}

export const TRIAL_NAMES: Record<TrialKind, L10n> = {
  lamps: { vi: 'Thắp Đèn Theo Thứ Tự', en: 'Light the Lamps in Order' },
  rings: { vi: 'Ngự Phong Xuyên Vòng', en: 'Soar Through the Rings' },
  flow: { vi: 'Dẫn Linh Khí', en: 'Lead the Qi' },
  parry: { vi: 'Thạch Vệ Khảo Đao', en: 'The Stone Guardian' },
  tower: { vi: 'Thừa Phong Đăng Tháp', en: 'Climb with the Wind' },
  tracks: { vi: 'Truy Vết Linh Thú', en: 'Track the Spirit Beast' },
  array: { vi: 'Phá Giải Cổ Trận', en: 'Break the Old Array' },
};

export const TRIAL_RULES_TEXT: Record<TrialKind, L10n> = {
  lamps: { vi: 'Nhớ thứ tự đèn sáng, rồi thắp lại đúng thứ tự.', en: 'Remember the order the lamps glow, then light them the same way.' },
  rings: { vi: 'Bay [G] qua từng vòng vàng trước khi hết giờ!', en: 'Soar [G] through each golden ring before time runs out!' },
  flow: { vi: 'Xoay các phiến đá cho linh khí chảy từ suối tới cửa bên kia.', en: 'Turn the stones until the qi runs from the spring to the far gate.' },
  parry: { vi: 'Thạch Vệ sắp ra đòn: bấm [F] ngay khi vòng đỏ khép lại.', en: 'The guardian is about to strike: press [F] just as the red ring closes.' },
  tower: { vi: 'Nhảy lên từng bậc, bậc cao thì đợi gió nổi. Không được bay!', en: 'Leap from step to step and wait for the wind at the high ones. No flying!' },
  tracks: { vi: 'Theo dấu chân vàng trước khi mùi tan. Dấu xám là giả.', en: 'Follow the golden prints before the scent fades. The grey ones are false.' },
  array: { vi: 'Chạm một trận nhãn sẽ đổi cả những trận nhãn nối với nó. Thắp sáng tất cả!', en: 'Touching a stone also flips those bound to it. Wake them all!' },
};

const STONE = 0x8b867a;
const DARK = 0x4a4038;
const GOLD = 0xffc66b;
const QI = 0x5ff2e0;

const stone = (color = STONE): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
const glow = (color: number, opacity = 1): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });

function put(root: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = !(mat as THREE.MeshBasicMaterial).isMeshBasicMaterial;
  root.add(m);
  return m;
}

/** Index of the nearest of some spots to the player, on the ground plane. */
function nearest(ctx: StageContext, spots: ReadonlyArray<{ x: number; z: number }>, reach: number): number {
  const p = ctx.app.playerPos;
  let best = -1;
  let at = reach;
  spots.forEach((s, i) => {
    const d = Math.hypot(ctx.pos.x + s.x - p.x, ctx.pos.z + s.z - p.z);
    if (d < at) [best, at] = [i, d];
  });
  return best;
}

function lampStage(ctx: StageContext, l: LampLayout): TrialStage<LampState> {
  const lights = l.lamps.map(({ x, z }) => {
    const y = ctx.ground(x, z);
    const mat = glow(DARK);
    put(ctx.root, new THREE.CylinderGeometry(0.18, 0.34, 1.7, 6), stone(), x, y + 0.75, z);
    put(ctx.root, new THREE.BoxGeometry(0.72, 0.72, 0.72), mat, x, y + 1.95, z);
    put(ctx.root, new THREE.ConeGeometry(0.78, 0.46, 4).rotateY(Math.PI / 4), stone(0x5b564c), x, y + 2.55, z);
    return mat;
  });
  return {
    reach: 60,
    show(s) {
      const step = s && s.preview > 0 ? Math.floor((previewTime(l.order.length) - s.preview) / PREVIEW_STEP) : -1;
      lights.forEach((m, i) => m.color.setHex(s && (step >= 0 ? l.order[step] === i : l.order.slice(0, s.lit).includes(i)) ? GOLD : DARK));
    },
    read: () => ({}),
    touch(s) {
      const i = s.preview > 0 ? -1 : nearest(ctx, l.lamps, 2.4);
      return i < 0 || l.order.slice(0, s.lit).includes(i) ? null : { index: i, label: tr('[E] Thắp đèn', '[E] Light the lamp') };
    },
    hint: (s) => (s.preview > 0 ? tr('Nhớ thứ tự đèn sáng!', 'Remember the order!') : tr(`Đèn ${s.lit}/${l.order.length}`, `Lamps ${s.lit}/${l.order.length}`)),
  };
}

function ringStage(ctx: StageContext, l: RingLayout): TrialStage<RingState> {
  // Never let a ring sink into a slope.
  const rings = l.rings.map((r) => {
    const m = put(ctx.root, new THREE.TorusGeometry(RING_RADIUS, 0.16, 8, 36), glow(0x7dd3fc, 0.85), r.x, Math.max(r.y, ctx.ground(r.x, r.z) + RING_RADIUS + 1.4), r.z);
    m.rotation.y = r.yaw;
    return m;
  });
  const chest = new THREE.Vector3();
  return {
    reach: 90,
    show(s) {
      rings.forEach((r, i) => {
        r.visible = Boolean(s && i >= s.next);
        const mat = r.material as THREE.MeshBasicMaterial;
        mat.color.setHex(s && i === s.next ? 0xfde047 : 0x7dd3fc);
        mat.opacity = s && i === s.next ? 1 : 0.35;
      });
    },
    read(s) {
      chest.copy(ctx.app.playerPos).sub(ctx.pos).y += 1;
      return rings[s.next].position.distanceTo(chest) < RING_RADIUS + 0.9 ? { through: s.next } : {};
    },
    hint: (s) => tr(`Vòng ${s.next}/${rings.length}`, `Rings ${s.next}/${rings.length}`),
  };
}

const TILE = 2.7;
function flowStage(ctx: StageContext, l: FlowLayout): TrialStage<FlowState> {
  const at = (i: number): { x: number; z: number } => ({ x: ((i % l.cols) - (l.cols - 1) / 2) * TILE, z: 5 + Math.floor(i / l.cols) * TILE });
  const spots = l.stones.map((_, i) => at(i));
  const top = Math.max(...spots.map((s) => ctx.ground(s.x, s.z))) + 0.32;
  const tiles = l.stones.map((kind, i) => {
    const { x, z } = spots[i];
    const depth = top - ctx.ground(x, z) + 0.6;
    put(ctx.root, new THREE.BoxGeometry(TILE - 0.25, depth, TILE - 0.25), stone(0x77736a), x, top - depth / 2, z);
    const mat = glow(DARK);
    const arm = new THREE.Group();
    arm.position.set(x, top + 0.04, z);
    const half = (TILE - 0.25) / 2;
    // North is -z; a line runs north to south, a bend from north to east.
    put(arm, new THREE.BoxGeometry(0.5, 0.08, half + 0.25), mat, 0, 0, -half / 2 + 0.12);
    if (kind === 'line') put(arm, new THREE.BoxGeometry(0.5, 0.08, half), mat, 0, 0, half / 2);
    else put(arm, new THREE.BoxGeometry(half, 0.08, 0.5), mat, half / 2, 0, 0);
    ctx.root.add(arm);
    return { arm, mat };
  });
  const gate = (x: number, z: number, color: number): THREE.MeshBasicMaterial => {
    const mat = glow(color);
    put(ctx.root, new THREE.CylinderGeometry(0.42, 0.6, 1.5, 8), stone(), x, top + 0.2, z);
    put(ctx.root, new THREE.IcosahedronGeometry(0.42, 1), mat, x, top + 1.3, z);
    return mat;
  };
  const edge = (l.cols / 2) * TILE + 0.6;
  gate(-edge, 5 + l.from * TILE, QI);
  const out = gate(edge, 5 + l.to * TILE, DARK);
  return {
    reach: 45,
    show(s, dt) {
      const turns = s?.turns ?? l.turns;
      const { lit, open } = flowPath(l, turns);
      tiles.forEach((t, i) => {
        const want = -turns[i] * (Math.PI / 2);
        const gap = Math.atan2(Math.sin(want - t.arm.rotation.y), Math.cos(want - t.arm.rotation.y));
        t.arm.rotation.y += gap * Math.min(1, dt * 12);
        t.mat.color.setHex(s && lit.includes(i) ? QI : DARK);
      });
      out.color.setHex(s && open ? QI : DARK);
    },
    read: () => ({}),
    touch() {
      const i = nearest(ctx, spots, TILE * 0.72);
      return i < 0 ? null : { index: i, label: tr('[E] Xoay phiến đá', '[E] Turn the stone') };
    },
    hint: (s) => tr(`Linh khí qua ${flowPath(l, s.turns).lit.length} phiến đá`, `Qi through ${flowPath(l, s.turns).lit.length} stones`),
    surface(x, z, y) {
      const dx = x - ctx.pos.x;
      const dz = z - ctx.pos.z;
      const h = ctx.pos.y + top;
      return Math.abs(dx) < (l.cols / 2) * TILE && dz > 5 - TILE / 2 && dz < 5 + (l.rows - 0.5) * TILE && y > h - 1.3 ? h : null;
    },
  };
}

function parryStage(ctx: StageContext, l: ParryLayout): TrialStage<ParryState> {
  const at = { x: 0, z: 5 };
  const y = ctx.ground(at.x, at.z);
  const body = new THREE.Group();
  body.position.set(at.x, y, at.z);
  const mat = stone(0x7d7a72);
  const eyes = glow(DARK);
  put(body, new THREE.CylinderGeometry(1.3, 1.6, 0.6, 8), stone(0x5b564c), 0, 0.2, 0);
  put(body, new THREE.CylinderGeometry(0.62, 0.95, 2.3, 7), mat, 0, 1.6, 0);
  put(body, new THREE.BoxGeometry(2, 0.6, 0.9), mat, 0, 2.8, 0);
  put(body, new THREE.DodecahedronGeometry(0.5), mat, 0, 3.5, 0);
  put(body, new THREE.BoxGeometry(0.6, 0.1, 0.1), eyes, 0, 3.55, 0.46);
  const arm = new THREE.Group();
  arm.position.set(1.1, 2.8, 0);
  put(arm, new THREE.BoxGeometry(0.4, 0.4, 1.3), mat, 0, 0, 0.6);
  put(arm, new THREE.BoxGeometry(0.14, 0.5, 3.4), stone(0xa8a49a), 0, 0, 2.6);
  body.add(arm);
  ctx.root.add(body);
  const ring = put(ctx.root, new THREE.RingGeometry(0.92, 1, 40).rotateX(-Math.PI / 2), glow(0xf43f5e, 0.9), 0, 0, 0);
  let guarded = false;
  let shown = 0;
  return {
    reach: 24,
    show(s) {
      ring.visible = Boolean(s);
      eyes.color.setHex(s ? 0xf43f5e : DARK);
      arm.rotation.x = -0.2;
      if (!s) {
        shown = 0;
        return;
      }
      const p = ctx.app.playerPos;
      body.rotation.y = Math.atan2(p.x - ctx.pos.x - at.x, p.z - ctx.pos.z - at.z);
      const left = (l.beats[s.next] ?? s.clock + 1) - s.clock;
      const wind = Math.max(0, Math.min(1, 1 - left / 0.9));
      arm.rotation.x = -0.2 - wind * 1.9;
      ring.position.copy(p).sub(ctx.pos).y += 0.15;
      ring.scale.setScalar(1 + Math.min(1, left / 0.9) * 3.4);
      if (s.held + s.missed === shown) return;
      const missed = s.missed > 0 && !guarded;
      shown = s.held + s.missed;
      ctx.app.cds.parry = 0;
      if (missed) {
        ctx.app.audio.playAttackWarning('red');
        ctx.app.cameraRig.addShake(0.25);
      } else {
        ctx.app.audio.playParryClash();
        ctx.app.vfx.spawnBurst(p.clone().setY(p.y + 1.2), 0xfde047, 14);
      }
    },
    read() {
      const up = ctx.app.cds.parryWindow > 0;
      const guard = up && !guarded;
      guarded = up;
      return guard ? { guard } : {};
    },
    hint: (s) => tr(`Đỡ ${s.held}/${l.beats.length} · trượt ${s.missed}/${l.misses}`, `Held ${s.held}/${l.beats.length} · missed ${s.missed}/${l.misses}`),
  };
}

function towerStage(ctx: StageContext, l: TowerLayout): TrialStage<TowerState> {
  const base = Math.max(0, ...l.pads.map((p) => ctx.ground(p.x, p.z)));
  const mats = l.pads.map((p, i) => {
    const mat = glow(DARK);
    put(ctx.root, new THREE.CylinderGeometry(PAD_RADIUS, PAD_RADIUS * 0.55, 0.9, 10), stone(i % 2 ? 0x7d7a72 : STONE), p.x, base + p.y - 0.45, p.z);
    put(ctx.root, new THREE.TorusGeometry(PAD_RADIUS - 0.35, 0.1, 6, 28).rotateX(Math.PI / 2), mat, p.x, base + p.y + 0.04, p.z);
    return mat;
  });
  const winds = l.pads.map((p, i) => {
    const next = l.pads[i + 1];
    if (!next?.gust) return null;
    const h = next.y - p.y + 3;
    return put(ctx.root, new THREE.CylinderGeometry(PAD_RADIUS * 0.95, PAD_RADIUS * 0.5, h, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0xbff4ff, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }), p.x, base + p.y + h / 2, p.z);
  });
  const standing = (): number => {
    const { x, y, z } = ctx.app.playerPos;
    return l.pads.findIndex((p) => Math.hypot(ctx.pos.x + p.x - x, ctx.pos.z + p.z - z) < PAD_RADIUS && Math.abs(ctx.pos.y + base + p.y - y) < 0.35);
  };
  return {
    reach: 45,
    show(s, dt) {
      const blowing = windBlows(l, s?.clock ?? ctx.app.elapsed);
      mats.forEach((m, i) => m.color.setHex(s && i <= s.reached ? GOLD : s && i === s.reached + 1 ? 0xfde047 : DARK));
      winds.forEach((w) => {
        if (!w) return;
        w.visible = blowing;
        w.rotation.y += dt * 5;
      });
      if (!s || !blowing) return;
      // The gust lifts whoever stands in it to just above the next step.
      const q = ctx.app.qinggong;
      const p = ctx.app.playerPos;
      const i = l.pads.findIndex((pad, k) => winds[k] && Math.hypot(ctx.pos.x + pad.x - p.x, ctx.pos.z + pad.z - p.z) < PAD_RADIUS && p.y > ctx.pos.y + base + pad.y - 0.5);
      if (i < 0 || p.y > ctx.pos.y + base + l.pads[i + 1].y + 1.4 || q.mode === 'soar' || q.mode === 'plunge') return;
      q.mode = 'air';
      q.jumpCount = 1;
      q.glideActive = false;
      q.vy = Math.max(q.vy, 11);
    },
    read(s) {
      const on = standing();
      const { mode } = ctx.app.qinggong;
      if (mode === 'soar') return { fell: true };
      return on >= 0 ? { on } : { fell: s.reached >= 0 && mode === 'ground' };
    },
    hint: (s) => tr(`Bậc ${s.reached + 1}/${l.pads.length}`, `Step ${s.reached + 1}/${l.pads.length}`) + (l.pads[s.reached + 1]?.gust ? tr(' · đợi gió nổi', ' · wait for the wind') : ''),
    surface(x, z, y) {
      let top: number | null = null;
      for (const p of l.pads) {
        const h = ctx.pos.y + base + p.y;
        if (Math.hypot(ctx.pos.x + p.x - x, ctx.pos.z + p.z - z) < PAD_RADIUS + 0.1 && y > h - 0.9 && (top === null || h > top)) top = h;
      }
      return top;
    },
  };
}

function tracksStage(ctx: StageContext, l: TracksLayout): TrialStage<TracksState> {
  const print = new THREE.CircleGeometry(0.34, 10).rotateX(-Math.PI / 2);
  const trail = (from: { x: number; z: number }, to: { x: number; z: number }, color: number): THREE.Group => {
    const g = new THREE.Group();
    const way = Math.hypot(to.x - from.x, to.z - from.z);
    const [ux, uz] = [(to.x - from.x) / way, (to.z - from.z) / way];
    const mat = glow(color, 0.9);
    for (let d = 1.5, i = 0; d < way; d += 1.6, i++) {
      const side = i % 2 ? 0.38 : -0.38;
      const x = from.x + ux * d - uz * side;
      const z = from.z + uz * d + ux * side;
      put(g, print, mat, x, ctx.ground(x, z) + 0.12, z);
    }
    put(g, new THREE.RingGeometry(1.1, 1.4, 28).rotateX(-Math.PI / 2), mat, to.x, ctx.ground(to.x, to.z) + 0.14, to.z);
    g.visible = false;
    ctx.root.add(g);
    return g;
  };
  const from = (i: number): { x: number; z: number } => (i ? l.spots[i - 1] : { x: 0, z: 0 });
  const ways = l.spots.map((s, i) => trail(from(i), s, GOLD));
  const lies = l.decoys.map((s, i) => trail(l.spots[i], s, 0x94a3b8));
  const fox = new THREE.Group();
  const fur = glow(0xfff1cf);
  put(fox, new THREE.SphereGeometry(0.42, 12, 10).scale(0.8, 0.8, 1.5), fur, 0, 0.55, 0);
  put(fox, new THREE.SphereGeometry(0.28, 10, 8), fur, 0, 0.95, 0.65);
  put(fox, new THREE.ConeGeometry(0.1, 0.3, 4), fur, 0.14, 1.28, 0.62);
  put(fox, new THREE.ConeGeometry(0.1, 0.3, 4), fur, -0.14, 1.28, 0.62);
  put(fox, new THREE.ConeGeometry(0.26, 1.1, 8).rotateX(-1.1), fur, 0, 0.85, -0.95);
  const den = l.spots[l.spots.length - 1];
  fox.position.set(den.x, ctx.ground(den.x, den.z), den.z);
  ctx.root.add(fox);
  let fooled = -1;
  return {
    reach: 170,
    show(s) {
      ways.forEach((w, i) => (w.visible = s?.next === i));
      lies.forEach((w, i) => (w.visible = s?.next === i + 1));
      fox.visible = Boolean(s && s.next === l.spots.length - 1);
      if (!s) fooled = -1;
    },
    read(s) {
      const input: Record<string, unknown> = {};
      if (nearest(ctx, [l.spots[s.next]], 2.2) === 0) input.at = s.next;
      const lie = l.decoys[s.next - 1];
      if (lie && fooled !== s.next && nearest(ctx, [lie], 2.2) === 0) {
        fooled = s.next;
        input.decoy = true;
        ctx.app.hud.showToast(tr('Dấu giả! Mùi tan nhanh hơn.', 'A false scent! It fades faster.'));
      }
      return input;
    },
    hint: (s) => tr(`Dấu vết ${s.next}/${l.spots.length}`, `Tracks ${s.next}/${l.spots.length}`),
  };
}

function arrayStage(ctx: StageContext, l: ArrayLayout): TrialStage<ArrayState> {
  const n = l.links.length;
  const spots = l.links.map((_, i) => {
    const a = (i / n) * Math.PI * 2;
    return { x: Math.cos(a) * 5.6, z: Math.sin(a) * 5.6 };
  });
  const links = glow(0x64748b, 0.55);
  l.links.forEach((bound, i) =>
    bound.filter((k) => k > i).forEach((k) => {
      const [a, b] = [spots[i], spots[k]];
      const pts = [0, 0.25, 0.5, 0.75, 1].map((t) => {
        const x = a.x + (b.x - a.x) * t;
        const z = a.z + (b.z - a.z) * t;
        return new THREE.Vector3(x, ctx.ground(x, z) + 0.14, z);
      });
      put(ctx.root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.07, 4), links, 0, 0, 0);
    })
  );
  const lights = spots.map(({ x, z }) => {
    const y = ctx.ground(x, z);
    const mat = glow(DARK);
    put(ctx.root, new THREE.CylinderGeometry(0.55, 0.8, 1.1, 6), stone(), x, y + 0.4, z);
    put(ctx.root, new THREE.OctahedronGeometry(0.45), mat, x, y + 1.6, z);
    return mat;
  });
  return {
    reach: 45,
    show: (s) => lights.forEach((m, i) => m.color.setHex((s?.lit ?? l.lit)[i] ? 0xc4a5ff : DARK)),
    read: () => ({}),
    touch() {
      const i = nearest(ctx, spots, 2.2);
      return i < 0 ? null : { index: i, label: tr('[E] Chạm trận nhãn', '[E] Touch the array stone') };
    },
    hint: (s) => tr(`Trận nhãn sáng ${s.lit.filter(Boolean).length}/${n}`, `Stones awake ${s.lit.filter(Boolean).length}/${n}`),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const STAGES: Record<TrialKind, (ctx: StageContext, layout: any) => TrialStage<any>> = {
  lamps: lampStage, rings: ringStage, flow: flowStage, parry: parryStage, tower: towerStage, tracks: tracksStage, array: arrayStage,
};

export function buildStage(kind: TrialKind, ctx: StageContext, layout: unknown): TrialStage {
  return STAGES[kind](ctx, layout);
}
