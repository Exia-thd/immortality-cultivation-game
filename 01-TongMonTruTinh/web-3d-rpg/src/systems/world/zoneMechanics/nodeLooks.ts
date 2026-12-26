import * as THREE from 'three';
import { ancientTree, createCurvedRoof, crystals, PartKit } from '../../../engine/world/landmarkParts';
import { bloom, mushroom } from '../../../engine/world/landmarksFar';
import { type MechanicContext, nodePosition } from './types';

export type NodeLook = 'lotus' | 'maple' | 'spring' | 'well' | 'bubble' | 'blood' | 'lamp' | 'crystal' | 'star' | 'edict';

const LOOKS: Record<NodeLook, (k: PartKit) => void> = {
  lotus: (k) => {
    k.cyl(2.5, 2.8, 0.8, 20, 0x4f8a55, [0, 0.1, 0]);
    bloom(k, 0.4, [[9, 3, 1.12, 0xf59ac0], [8, 2.5, 0.78, 0xfbc4da]], 1.5);
    k.cyl(1.3, 1.1, 0.35, 18, 0xffd9ea, [0, 0.7, 0], undefined, true);
  },
  maple: (k) => {
    ancientTree(k, 11, 0x4a3026, [0xe2571f, 0xf08a2c, 0xc93a1c], 4.6);
    for (let i = 0; i < 7; i++) k.add(new THREE.OctahedronGeometry(0.24), 0xffc46b, [Math.cos(i * 0.9) * 2.4, 3.4 + (i % 3), Math.sin(i * 0.9) * 2.4], undefined, true);
  },
  spring: (k) => {
    k.add(new THREE.TorusGeometry(3, 0.6, 7, 14), 0x6f7a66, [0, 0.2, 0], [Math.PI / 2, 0, 0]);
    k.cyl(2.7, 2.7, 0.14, 24, 0x7dffce, [0, 0.36, 0], undefined, true);
    mushroom(k, 3.7, 1.2, 2.6, 1.3, 0.24, { cap: 0x4b8f7a, spot: 0xb6ffe0, stem: 0xd8cbb4 });
    mushroom(k, -3.4, 2, 1.8, 0.9, 0.18, { cap: 0x4b8f7a, spot: 0xb6ffe0, stem: 0xd8cbb4 });
  },
  well: (k) => {
    k.cyl(1.9, 2.1, 1.5, 14, 0xb99a68, [0, 0.4, 0]);
    k.cyl(1.55, 1.55, 0.1, 18, 0x7fe6f5, [0, 1.18, 0], undefined, true);
    for (const s of [-1, 1]) k.cyl(0.14, 0.17, 4, 7, 0x6b4a30, [s * 1.8, 2, 0]);
    k.add(createCurvedRoof(2.7, 1.3, 0.4), 0x9a5b34, [0, 3.9, 0]);
  },
  bubble: (k) => {
    for (let i = 0; i < 7; i++) k.add(new THREE.DodecahedronGeometry(0.7 + (i % 3) * 0.25), 0x7b8a94, [Math.cos(i * 0.9) * 2.3, 0.1, Math.sin(i * 0.9) * 2.3], [i, i, 0]);
    for (let i = 0; i < 9; i++) k.add(new THREE.SphereGeometry(0.16 + (i % 3) * 0.1, 10, 8), 0xcff6ff, [Math.cos(i * 2.4) * 0.9, 0.7 + i * 0.55, Math.sin(i * 2.4) * 0.9], undefined, true);
  },
  blood: (k) => {
    k.box(4.4, 0.7, 4.4, 0x33211f, [0, 0.2, 0]);
    k.box(3, 0.8, 3, 0x452a28, [0, 0.9, 0]);
    k.add(new THREE.ConeGeometry(0.7, 2.6, 7), 0xff3b2c, [0, 2.6, 0], undefined, true);
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.add(new THREE.ConeGeometry(0.34, 3, 5), 0x2a1518, [x * 2, 1.7, z * 2], [z * -0.2, 0, x * 0.2]);
  },
  lamp: (k) => {
    k.cyl(1.3, 1.6, 0.7, 8, 0x3c4552, [0, 0.2, 0]);
    k.cyl(0.24, 0.36, 3, 8, 0x4a5563, [0, 1.9, 0]);
    k.cyl(0.75, 0.75, 1.5, 8, 0x7dffd0, [0, 4, 0], undefined, true);
    k.add(createCurvedRoof(1.5, 0.9, 0.2), 0x2f3a49, [0, 4.75, 0]);
  },
  crystal: (k) => crystals(k, 7, 6.4, 2, 0xa88af0, 0xf1e6ff, 0.7),
  star: (k) => {
    k.cyl(2.4, 2.8, 0.8, 8, 0x3b4468, [0, 0.2, 0]);
    k.cyl(0.24, 0.6, 2.4, 8, 0x8f7a42, [0, 1.7, 0]);
    k.add(new THREE.TorusGeometry(1.5, 0.1, 6, 32), 0xc9a24a, [0, 3.8, 0], [0.5, 0.3, 0]);
    k.add(new THREE.OctahedronGeometry(0.7), 0xffe6a0, [0, 3.8, 0], undefined, true);
  },
  edict: (k) => {
    k.box(5, 0.7, 5, 0xefe8d6, [0, 0.2, 0]);
    k.box(3.4, 0.7, 3.4, 0xe2d9c4, [0, 0.8, 0]);
    k.cyl(0.14, 0.18, 7, 8, 0xc8932f, [0, 4.4, 0]);
    k.box(1.9, 4.4, 0.1, 0xffd76a, [1.05, 5.2, 0], undefined, true);
    k.box(0.5, 2.6, 0.14, 0xa8322a, [1.05, 5.3, 0]);
  },
};

export interface ZoneNode {
  pos: THREE.Vector3;
  root: THREE.Group;
  /** 1 = awake and shining, near 0 = spent. */
  shine(level: number): void;
  dispose(): void;
}

/** One of a far zone's own objects, with an optional ring that shows how far it reaches. */
export function createNode(ctx: MechanicContext, spec: MechanicContext['nodes'][number], look: NodeLook, ringRadius = 0, color = 0xffffff): ZoneNode {
  const pos = nodePosition(ctx, spec);
  const kit = new PartKit();
  LOOKS[look](kit);
  const built = kit.build(ctx.app.assets);
  built.root.position.copy(pos);
  const extra: Array<{ dispose(): void }> = [];
  if (ringRadius > 0) {
    const geo = new THREE.RingGeometry(ringRadius - 0.35, ringRadius, 56).rotateX(-Math.PI / 2);
    // Follows the slope, so that no part of the circle sinks into it.
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, ctx.world.getGroundHeight(pos.x + p.getX(i), pos.z + p.getZ(i)) - pos.y + 0.25);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
    built.root.add(new THREE.Mesh(geo, mat));
    extra.push(geo, mat);
  }
  ctx.group.add(built.root);
  return {
    pos,
    root: built.root,
    shine: (level) => built.glow?.color.setScalar(0.15 + 0.85 * level),
    dispose: () => {
      built.dispose();
      extra.forEach((e) => e.dispose());
    },
  };
}
