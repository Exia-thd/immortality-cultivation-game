import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { cloneRig } from '../src/engine/rigClone';
import { drawInOnePass, instancedTwin, ProgramKeeper, releaseMaterial, separateMaterialKinds } from '../src/engine/shaderStability';

function riggedPart(bones: THREE.Bone[]): THREE.SkinnedMesh {
  const geo = new THREE.BoxGeometry();
  const n = geo.attributes.position.count;
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).fill(0.25), 4));
  const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial());
  mesh.bind(new THREE.Skeleton(bones));
  return mesh;
}

describe('smooth frame times', () => {
  it('gives all parts of a cloned character one skeleton of its own', () => {
    const root = new THREE.Group();
    const bones = [new THREE.Bone(), new THREE.Bone()];
    bones[0].add(bones[1]);
    root.add(bones[0], riggedPart(bones), riggedPart(bones), riggedPart(bones));
    const skeletons = (o: THREE.Object3D): Set<THREE.Skeleton> => {
      const out = new Set<THREE.Skeleton>();
      o.traverse((c) => (c as THREE.SkinnedMesh).isSkinnedMesh && out.add((c as THREE.SkinnedMesh).skeleton));
      return out;
    };
    const a = cloneRig(root);
    const b = cloneRig(root);
    expect(skeletons(a).size).toBe(1);
    const [sa] = skeletons(a);
    const [sb] = skeletons(b);
    expect(sa).not.toBe(sb);
    expect(sa.bones[0]).toBe(a.children[0]);
  });

  it('separates materials shared by plain and instanced meshes, hooks included', () => {
    const mat = new THREE.MeshStandardMaterial();
    mat.defines = { ...mat.defines, NO_SNOW: '' };
    mat.onBeforeCompile = () => undefined;
    const geo = new THREE.BoxGeometry();
    const plain = new THREE.Mesh(geo, mat);
    const inst = new THREE.InstancedMesh(geo, mat, 2);
    const root = new THREE.Group().add(plain, inst);
    expect(separateMaterialKinds(root)).toHaveLength(1);
    expect(inst.material).toBe(mat);
    expect(plain.material).not.toBe(mat);
    expect(plain.material.onBeforeCompile).toBe(mat.onBeforeCompile);
    expect(plain.material.defines).toHaveProperty('NO_SNOW');
    expect(instancedTwin(mat)).toBe(instancedTwin(mat));
  });

  it('leaves unlit glows shared, because they are recoloured at runtime', () => {
    const glow = new THREE.MeshBasicMaterial();
    const geo = new THREE.BoxGeometry();
    const root = new THREE.Group().add(new THREE.Mesh(geo, glow), new THREE.InstancedMesh(geo, glow, 1));
    expect(separateMaterialKinds(root)).toHaveLength(0);
  });

  it('keeps one sample of each custom shader and disposes the rest', () => {
    const make = (): THREE.ShaderMaterial => new THREE.ShaderMaterial({ vertexShader: 'void main(){}//t', fragmentShader: 'void main(){}//t' });
    let disposed = 0;
    const mats = [make(), make(), make()];
    for (const m of mats) m.addEventListener('dispose', () => disposed++);
    for (const m of mats) releaseMaterial(m);
    expect(disposed).toBe(2);
  });

  it('pins each compiled program exactly once', () => {
    const programs = [{ usedTimes: 1 }, { usedTimes: 3 }];
    const keeper = new ProgramKeeper({ info: { programs } } as unknown as THREE.WebGLRenderer);
    keeper.update();
    programs.push({ usedTimes: 1 });
    keeper.update();
    keeper.update();
    expect(programs.map((p) => p.usedTimes)).toEqual([2, 4, 2]);
  });

  it('draws see-through double-sided effects in one pass', () => {
    const mat = new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide });
    drawInOnePass(new THREE.Mesh(new THREE.PlaneGeometry(), mat));
    expect(mat.forceSinglePass).toBe(true);
  });
});
