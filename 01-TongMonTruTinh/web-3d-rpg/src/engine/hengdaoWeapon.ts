import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { BladeForm } from '../core/types';
import { releaseMaterial } from './shaderStability';
import { createRibbonMaterial, setStrokeColor } from './vfx/stroke/strokeMaterials';

const TRAIL_SEGMENTS = 24;
/** Seconds a point of the ribbon stays; short, so that it hugs the blade at any frame rate. */
const TRAIL_SECONDS = 0.13;

/**
 * Bespoke 3-Stage Transforming Asian Hengdao (Đường Hoành Đao / Trảm Yêu Đao Hóa Hình)
 * with real-time 3D geometry morphing, orbiting spirit shards, back dharma ring,
 * and dynamic world-space 3D ribbon blade trail.
 */
export class HengdaoWeapon {
  readonly root = new THREE.Group();
  readonly backHalo = new THREE.Group();

  private readonly bladeCoreGroup = new THREE.Group();
  private readonly katanaModelGroup = new THREE.Group();
  private readonly proceduralParts: THREE.Object3D[] = [];
  private readonly katanaMats: THREE.MeshStandardMaterial[] = [];
  private katanaLoaded = false;
  private readonly splitArmorLeft: THREE.Mesh;
  private readonly splitArmorRight: THREE.Mesh;
  private readonly runeStrip: THREE.Mesh;
  private readonly energyCleaver: THREE.Mesh;
  private readonly orbitGroup = new THREE.Group();
  private readonly tassel: THREE.Mesh;
  private readonly baseMarker = new THREE.Object3D();
  private readonly tipMarker = new THREE.Object3D();

  private readonly bladeMat: THREE.MeshStandardMaterial;
  private readonly runeMat: THREE.MeshBasicMaterial;
  private readonly energyMat: THREE.MeshBasicMaterial;
  private readonly haloRingMat: THREE.MeshBasicMaterial;

  // Dynamic 3D ribbon trail in world space
  private readonly trailMesh: THREE.Mesh;
  private readonly trailPositions: Float32Array;
  private readonly trailGeo: THREE.BufferGeometry;
  private readonly trailUv: THREE.BufferAttribute;
  private readonly trailMat = createRibbonMaterial();
  private trailStrength = 0;
  private trailColor: number | null = null;
  private readonly trailHistory: Array<{ base: THREE.Vector3; tip: THREE.Vector3; at: number }> = [];
  private readonly tmpBase = new THREE.Vector3();
  private readonly tmpTip = new THREE.Vector3();

  private targetForm: BladeForm = 0;
  private morphLevel = 0; // Smoothly lerps between 0.0 -> 1.0 -> 2.0
  private trailActiveTimer = 0;
  private sheathed = true;
  private elapsed = 0;

  constructor(private readonly scene: THREE.Scene) {
    this.root.name = 'TramYeuHoanhDao';

    // Materials
    const wrapMat = new THREE.MeshStandardMaterial({ color: 0x1e1b2e, roughness: 0.85, metalness: 0.1 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.28, metalness: 0.88 });
    this.bladeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.16,
      metalness: 0.92,
      emissive: new THREE.Color(0x0ea5e9),
      emissiveIntensity: 0.15,
    });
    const spineMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.35,
      metalness: 0.82,
    });
    this.runeMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
    });
    this.energyMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
    });

    // 1. Long two-handed Tang handle (+Y goes along the blade from grip to tip)
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.36, 10), wrapMat);
    handle.position.y = -0.14;
    this.root.add(handle);
    this.proceduralParts.push(handle);

    // Handle decorative gold rings
    for (const ry of [-0.28, -0.14, 0.0]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.005, 6, 12), goldMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = ry;
      this.root.add(ring);
      this.proceduralParts.push(ring);
    }

    // Pommel cap + crimson silk tassel
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), goldMat);
    pommel.position.y = -0.34;
    this.root.add(pommel);
    this.proceduralParts.push(pommel);

    this.tassel = new THREE.Mesh(
      new THREE.ConeGeometry(0.022, 0.22, 6),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7 })
    );
    this.tassel.position.y = -0.46;
    this.tassel.rotation.x = Math.PI;
    this.root.add(this.tassel);
    this.proceduralParts.push(this.tassel);

    // 2. Tang Dynasty oval disc guard (Hộ thủ) + collar (Khâu đao)
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.018, 16), goldMat);
    guard.scale.set(1.15, 1, 0.72);
    guard.position.y = 0.045;
    this.root.add(guard);
    this.proceduralParts.push(guard);

    const habaki = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.055, 0.026), goldMat);
    habaki.position.y = 0.08;
    this.root.add(habaki);
    this.proceduralParts.push(habaki);

    // 3. Straight single-edged Tang Hengdao blade with diagonal chisel tip (fallback while 3D Sci-Fi Katana loads)
    this.bladeCoreGroup.position.y = 0.1;
    this.root.add(this.bladeCoreGroup);
    this.katanaModelGroup.name = 'KatanaSciFi3D';
    this.root.add(this.katanaModelGroup);

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.022, 0);      // Back spine base
    bladeShape.lineTo(0.026, 0);       // Cutting edge base
    bladeShape.lineTo(0.023, 0.96);    // Straight edge up to kissaki
    bladeShape.lineTo(-0.022, 1.12);   // Sharp Tang chisel-tip meeting straight spine
    bladeShape.lineTo(-0.022, 0);

    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.003,
      bevelSegments: 2,
    });
    bladeGeo.translate(0, 0, -0.006);
    const mainBlade = new THREE.Mesh(bladeGeo, this.bladeMat);
    mainBlade.castShadow = true;
    this.bladeCoreGroup.add(mainBlade);
    this.proceduralParts.push(mainBlade);

    // Dark forged steel spine & glowing spirit rune fuller
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.015, 1.06, 0.022), spineMat);
    spine.position.set(-0.018, 0.53, 0);
    this.bladeCoreGroup.add(spine);
    this.proceduralParts.push(spine);

    this.runeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.94, 0.024), this.runeMat);
    this.runeStrip.position.set(0.0, 0.5, 0);
    this.bladeCoreGroup.add(this.runeStrip);
    this.proceduralParts.push(this.runeStrip);

    // 4. Split mechanical/spirit armor plates that expand during Form 1 & Form 2
    const wingGeo = new THREE.BoxGeometry(0.028, 0.68, 0.012);
    this.splitArmorLeft = new THREE.Mesh(wingGeo, spineMat);
    this.splitArmorLeft.position.set(-0.026, 0.36, 0.016);
    this.bladeCoreGroup.add(this.splitArmorLeft);
    this.proceduralParts.push(this.splitArmorLeft);

    this.splitArmorRight = new THREE.Mesh(wingGeo, spineMat);
    this.splitArmorRight.position.set(-0.026, 0.36, -0.016);
    this.bladeCoreGroup.add(this.splitArmorRight);
    this.proceduralParts.push(this.splitArmorRight);

    // 5. Giant Blood-Moon Energy Cleaver envelope (Form 2 - Chung Giải)
    const cleaverShape = new THREE.Shape();
    cleaverShape.moveTo(-0.06, 0.02);
    cleaverShape.lineTo(0.095, 0.02);
    cleaverShape.lineTo(0.115, 1.42);
    cleaverShape.lineTo(-0.06, 1.72);
    cleaverShape.lineTo(-0.06, 0.02);

    const cleaverGeo = new THREE.ExtrudeGeometry(cleaverShape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 1,
    });
    cleaverGeo.translate(0, 0, -0.013);
    this.energyCleaver = new THREE.Mesh(cleaverGeo, this.energyMat);
    this.energyCleaver.visible = false;
    this.bladeCoreGroup.add(this.energyCleaver);

    // 6. 3 Floating Spirit Shards orbiting the handguard in Form 1 & Form 2
    this.orbitGroup.position.y = 0.22;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), this.runeMat);
      shard.scale.set(0.45, 2.2, 0.45);
      shard.position.set(Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16);
      this.orbitGroup.add(shard);
    }
    this.orbitGroup.visible = false;
    this.root.add(this.orbitGroup);

    // Blade markers for accurate world-space ribbon trail
    this.baseMarker.position.set(0, 0.15, 0);
    this.tipMarker.position.set(0, 1.22, 0);
    this.bladeCoreGroup.add(this.baseMarker, this.tipMarker);

    // 7. Back Dharma / Spirit Halo Ring (visible in Form 2 - Chung Giải)
    this.haloRingMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    });
    const outerHalo = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.78, 32), this.haloRingMat);
    const innerHalo = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.48, 6), this.haloRingMat);
    this.backHalo.add(outerHalo, innerHalo);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.02), this.haloRingMat);
      spoke.position.set(Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0);
      spoke.rotation.z = a + Math.PI / 2;
      this.backHalo.add(spoke);
    }
    this.backHalo.position.set(0, 1.25, -0.34);
    this.backHalo.visible = false;

    // 8. World-space 3D Ribbon Blade Trail
    this.trailPositions = new Float32Array(TRAIL_SEGMENTS * 2 * 3);
    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(this.trailPositions, 3));
    const indices: number[] = [];
    for (let i = 0; i < TRAIL_SEGMENTS - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    this.trailGeo.setIndex(indices);
    this.trailUv = new THREE.BufferAttribute(new Float32Array(TRAIL_SEGMENTS * 2 * 2), 2);
    for (let i = 0; i < TRAIL_SEGMENTS; i++) this.trailUv.setY(i * 2 + 1, 1);
    this.trailGeo.setAttribute('uv', this.trailUv);
    this.trailMesh = new THREE.Mesh(this.trailGeo, this.trailMat);
    this.trailMesh.frustumCulled = false;
    this.trailMesh.visible = false;
    this.scene.add(this.trailMesh);

    // 9. Asynchronously load the 3D Sci-Fi Katana GLB and swap out the procedural sword seamlessly!
    this.loadSciFiKatanaModel();
  }

  private loadSciFiKatanaModel(): void {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
    const loader = new GLTFLoader();
    loader.load(
      '/models/weapons/katana_scifi.glb',
      (gltf) => {
        const model = gltf.scene;
        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = false;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const m of mats) {
              if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
                const std = m as THREE.MeshStandardMaterial;
                std.metalness = Math.max(std.metalness, 0.68);
                std.roughness = Math.min(std.roughness, 0.34);
                this.katanaMats.push(std);
              }
            }
          }
        });
        this.katanaModelGroup.add(model);
        this.katanaLoaded = true;
        for (const p of this.proceduralParts) {
          p.visible = false;
        }
      },
      undefined,
      (err) => {
        console.warn('[HengdaoWeapon] Failed to load katana_scifi.glb, using procedural fallback:', err);
      }
    );
  }

  /** Morphs to `form`; `instant` skips the transition. */
  setForm(form: BladeForm, instant = false): void {
    this.targetForm = form;
    if (instant) this.morphLevel = form;
  }

  setSheathed(sheathed: boolean): void {
    if (this.sheathed !== sheathed) {
      this.sheathed = sheathed;
      this.clearTrail();
    }
  }

  clearTrail(): void {
    this.trailHistory.length = 0;
    this.trailStrength = 0;
    this.trailMesh.visible = false;
    this.trailPositions.fill(0);
    this.trailGeo.attributes.position.needsUpdate = true;
  }

  /** Colour of the ribbon; null follows the blade form. */
  setTrailColor(hex: number | null): void {
    this.trailColor = hex;
  }

  triggerSlashTrail(duration = 0.42): void {
    this.trailActiveTimer = Math.max(this.trailActiveTimer, duration);
  }

  dispose(): void {
    this.scene.remove(this.trailMesh);
    this.trailGeo.dispose();
    releaseMaterial(this.trailMat);
  }

  update(dt: number): void {
    this.elapsed += dt;
    this.morphLevel = THREE.MathUtils.lerp(this.morphLevel, this.targetForm, Math.min(1, dt * 6.5));

    // Smooth blade elongation: 1.0x (1.66m) -> 1.36x -> 1.72x across Form 0 -> Form 1 -> Form 2
    const lengthScale = 1.0 + this.morphLevel * 0.42;
    const widthScale = 1.0 + Math.max(0, this.morphLevel - 0.6) * 0.45;
    this.bladeCoreGroup.scale.set(widthScale, lengthScale, 1 + this.morphLevel * 0.25);
    if (this.katanaLoaded) {
      const kLen = 0.86 + this.morphLevel * 0.30;
      const kThick = 1.24 + this.morphLevel * 0.24;
      this.katanaModelGroup.scale.set(kThick, kLen, kThick);
    }

    // Split armor plates expand outward during Nhị Giải & Chung Giải
    const split = Math.min(1, this.morphLevel);
    this.splitArmorLeft.position.set(-0.026 - split * 0.045, 0.36 + split * 0.16, 0.016 + split * 0.055);
    this.splitArmorRight.position.set(-0.026 - split * 0.045, 0.36 + split * 0.16, -0.016 - split * 0.055);
    this.splitArmorLeft.rotation.z = split * 0.14;
    this.splitArmorRight.rotation.z = split * 0.14;

    // Color theme shifts smoothly: Cyan (Form 0) -> Fiery Orange (Form 1) -> Blood Crimson/Violet (Form 2)
    const c0 = new THREE.Color(0x38bdf8);
    const c1 = new THREE.Color(0xf97316);
    const c2 = new THREE.Color(0xf43f5e);
    const activeColor =
      this.morphLevel <= 1
        ? c0.clone().lerp(c1, this.morphLevel)
        : c1.clone().lerp(c2, this.morphLevel - 1);

    this.runeMat.color.copy(activeColor);
    this.bladeMat.emissive.copy(activeColor);
    this.bladeMat.emissiveIntensity = 0.14 + this.morphLevel * 0.55;
    if (this.katanaLoaded) {
      for (const km of this.katanaMats) {
        km.emissive.copy(activeColor);
        km.emissiveIntensity = 0.12 + this.morphLevel * 0.52;
      }
    }
    setStrokeColor(this.trailMat, this.trailColor ?? activeColor);

    // Orbiting spirit shards
    if (this.morphLevel > 0.25) {
      this.orbitGroup.visible = true;
      this.orbitGroup.rotation.y += dt * (2.6 + this.morphLevel * 2.2);
      const rScale = 0.75 + this.morphLevel * 0.55;
      this.orbitGroup.scale.setScalar(rScale);
    } else {
      this.orbitGroup.visible = false;
    }

    // Giant energy cleaver & Back Dharma Halo in Form 2 (Chung Giải)
    const f2 = Math.max(0, this.morphLevel - 1.15) / 0.85;
    if (f2 > 0.02) {
      this.energyCleaver.visible = true;
      this.energyMat.opacity = f2 * 0.52;
      this.energyMat.color.copy(activeColor);
      this.backHalo.visible = true;
      this.backHalo.rotation.z += dt * 1.3;
      this.backHalo.scale.setScalar(0.65 + f2 * 0.45);
      this.haloRingMat.opacity = f2 * 0.78;
    } else {
      this.energyCleaver.visible = false;
      this.backHalo.visible = false;
    }

    // Subtle silk tassel sway
    this.tassel.rotation.z = Math.sin(this.elapsed * 5.2) * 0.18;

    // Gentle spiritual hover when slung on the back in transformed forms
    if (this.sheathed) {
      const lift = this.morphLevel * 0.12 + Math.sin(this.elapsed * 2.8) * 0.018;
      this.root.position.set(0, lift, 0);
    } else {
      this.root.position.set(0, 0, 0);
    }

    // Update 3D world-space ribbon blade trail (only active when drawn in hand!)
    if (this.sheathed) {
      this.trailActiveTimer = 0;
      this.trailStrength = 0;
      this.trailMesh.visible = false;
      return;
    }

    this.baseMarker.getWorldPosition(this.tmpBase);
    this.tipMarker.getWorldPosition(this.tmpTip);

    this.trailHistory.unshift({ base: this.tmpBase.clone(), tip: this.tmpTip.clone(), at: this.elapsed });
    while (this.trailHistory.length > TRAIL_SEGMENTS || this.elapsed - this.trailHistory[this.trailHistory.length - 1].at > TRAIL_SECONDS * 1.5) {
      this.trailHistory.pop();
    }

    if (this.trailActiveTimer > 0) {
      this.trailActiveTimer = Math.max(0, this.trailActiveTimer - dt);
    }
    const target = this.trailActiveTimer > 0 ? 1 : this.morphLevel > 0.85 ? 0.45 : 0;
    this.trailStrength = THREE.MathUtils.lerp(this.trailStrength, target, Math.min(1, dt * 14));
    this.trailMat.uniforms.uStrength.value = this.trailStrength;
    this.trailMesh.visible = this.trailStrength > 0.03 && this.trailHistory.length >= 2;
    if (!this.trailMesh.visible) return;

    const position = this.trailGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      const sample = this.trailHistory[Math.min(i, this.trailHistory.length - 1)];
      const age = i >= this.trailHistory.length ? 1 : Math.min(1, (this.elapsed - sample.at) / TRAIL_SECONDS);
      position.setXYZ(i * 2, sample.base.x, sample.base.y, sample.base.z);
      position.setXYZ(i * 2 + 1, sample.tip.x, sample.tip.y, sample.tip.z);
      this.trailUv.setX(i * 2, age);
      this.trailUv.setX(i * 2 + 1, age);
    }
    position.needsUpdate = true;
    this.trailUv.needsUpdate = true;
  }
}
