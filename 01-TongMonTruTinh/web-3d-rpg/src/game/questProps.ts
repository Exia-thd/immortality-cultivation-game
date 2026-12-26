import * as THREE from 'three';
import { mergeRigidParts } from '../engine/world/staticBatcher';

const wood = new THREE.MeshStandardMaterial({ color: 0x5b3a21, roughness: 0.9 });
const cloth = new THREE.MeshStandardMaterial({ color: 0xb08d57, roughness: 1 });
const bronze = new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.45, metalness: 0.6 });

function part(group: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rot: readonly [number, number, number] = [0, 0, 0]): void {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.set(...rot);
  mesh.castShadow = true;
  group.add(mesh);
}

/** What a quest asks the player to find: a dropped bundle, or a burner waiting for incense. The light tells its colour. */
export function createQuestProp(kind: 'clue' | 'incense', color: string): THREE.Group {
  const root = new THREE.Group();
  const solid = new THREE.Group();
  if (kind === 'clue') {
    part(solid, new THREE.SphereGeometry(0.34, 10, 7).scale(1, 0.62, 0.85), cloth, 0, 0.2, 0);
    part(solid, new THREE.ConeGeometry(0.1, 0.22, 6), cloth, 0, 0.48, 0, [0.3, 0, 0.2]);
    part(solid, new THREE.CylinderGeometry(0.04, 0.05, 1.5, 6), wood, 0.45, 0.12, 0.1, [Math.PI / 2, 0.4, 0]);
    part(solid, new THREE.BoxGeometry(0.4, 0.03, 0.28), new THREE.MeshStandardMaterial({ color: 0xe8d9b0, roughness: 1 }), -0.42, 0.05, 0.22, [0.05, 0.6, 0]);
  } else {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      part(solid, new THREE.CylinderGeometry(0.06, 0.04, 0.5, 6), bronze, Math.cos(a) * 0.32, 0.25, Math.sin(a) * 0.32);
    }
    part(solid, new THREE.CylinderGeometry(0.5, 0.34, 0.45, 14), bronze, 0, 0.66, 0);
    part(solid, new THREE.TorusGeometry(0.5, 0.05, 6, 16), bronze, 0, 0.89, 0, [Math.PI / 2, 0, 0]);
    for (const x of [-0.12, 0, 0.12]) part(solid, new THREE.CylinderGeometry(0.014, 0.014, 0.6, 5), wood, x, 1.15, 0, [0, 0, -x]);
  }
  mergeRigidParts(solid);
  root.add(solid);
  const glowMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  const glow = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 0.95, 28).rotateX(-Math.PI / 2),
    glowMat
  );
  glow.name = 'QuestPropGlow';
  glow.position.y = 0.1;
  // A floating sign, so the find is not lost in tall grass.
  const sign = new THREE.Mesh(new THREE.OctahedronGeometry(0.2).scale(0.75, 1.3, 0.75), glowMat);
  sign.position.y = kind === 'incense' ? 2.1 : 1.5;
  root.add(glow, sign);
  return root;
}

export function disposeQuestProp(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    if (o.name === 'QuestPropGlow') (o.material as THREE.Material).dispose();
  });
}
