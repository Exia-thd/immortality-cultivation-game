import * as THREE from 'three';
import { applyToonCharacterShader, isOutlineMesh, isToonMaterial } from './toonCharacter';
import { OutfitAccessoryKind, OutfitDefinition, OutfitPatternStyle } from '../core/outfitCatalog';

const patternCache = new Map<string, THREE.CanvasTexture>();

/**
 * Generates crisp, cached procedural couture fabric overlays (lace, silk, tropical floral,
 * gold brocade, starlight galaxy, cyber neon trim) to tint VRM clothing without touching skin or face!
 */
function getPatternTexture(style: OutfitPatternStyle, primaryHex: number, secondaryHex: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const key = `${style}_${primaryHex.toString(16)}_${secondaryHex.toString(16)}`;
  const cached = patternCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const c1 = `#${primaryHex.toString(16).padStart(6, '0')}`;
  const c2 = `#${secondaryHex.toString(16).padStart(6, '0')}`;

  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, c1);
  grad.addColorStop(0.65, c1);
  grad.addColorStop(1, c2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  if (style === 'lace') {
    ctx.strokeStyle = c2;
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 2;
    for (let y = 0; y < 256; y += 24) {
      for (let x = 0; x < 256; x += 24) {
        ctx.beginPath();
        ctx.arc(x + 12, y + 12, 9, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  } else if (style === 'tropical') {
    ctx.fillStyle = c2;
    ctx.globalAlpha = 0.48;
    for (let i = 0; i < 18; i++) {
      const fx = ((i * 73) % 230) + 12;
      const fy = ((i * 97) % 230) + 12;
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(fx + Math.cos(a) * 9, fy + Math.sin(a) * 9, 7, 4, a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (style === 'gold_brocade') {
    ctx.strokeStyle = c2;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.bezierCurveTo(64, i - 14, 192, i + 14, 256, i);
      ctx.stroke();
    }
  } else if (style === 'starlight') {
    ctx.fillStyle = c2;
    for (let i = 0; i < 64; i++) {
      const sx = (i * 53) % 256;
      const sy = (i * 89) % 256;
      ctx.globalAlpha = 0.35 + (i % 4) * 0.16;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.2 + (i % 3) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'neon_trim') {
    ctx.strokeStyle = c2;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 3;
    for (let i = 16; i < 256; i += 48) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i + 24);
      ctx.stroke();
    }
  } else {
    // Silk sheen waves
    ctx.fillStyle = c2;
    ctx.globalAlpha = 0.18;
    for (let y = 0; y < 256; y += 36) {
      ctx.fillRect(0, y, 256, 10);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  patternCache.set(key, tex);
  return tex;
}

/** Strict safeguard: NEVER recolor face, skin, eyes, eyebrows, eyelashes, teeth, or mouth! */
export function isProtectedSkinOrFaceMaterial(matName: string): boolean {
  const n = matName.toLowerCase();
  if (!n) return false;
  return /skin|face|eye|brow|lash|mouth|teeth|tongue|lip|body_00_skin|hair/.test(n);
}

/** Identifies clothing, dress, bikini, shorts, shoes, accessories & metallic gem materials */
export function isClothingMaterial(matName: string): boolean {
  if (isProtectedSkinOrFaceMaterial(matName)) return false;
  const n = matName.toLowerCase();
  return (
    /cloth|top|bottom|onepiece|dress|skirt|shoe|heel|crown|accs|gem|body_1|body_2|metal|coat|pant|shirt|bikini|ribbon|bow|glove|sock/.test(
      n
    ) || n.length > 0
  );
}

/**
 * Safely clones clothing materials on a spawned VRM character and applies the chosen Outfit colorway,
 * procedural fabric pattern, silk sheen, and optional 3D back accessory (never mutating AssetLibrary cache!).
 */
export function applyOutfitStylingToCharacter(
  characterModel: THREE.Object3D,
  backBone: THREE.Object3D | null,
  outfit: OutfitDefinition
): THREE.Group | null {
  const patternTex = getPatternTexture(outfit.pattern, outfit.primaryHex, outfit.secondaryHex);
  const primaryCol = new THREE.Color(outfit.primaryHex);
  const secondaryCol = new THREE.Color(outfit.secondaryHex);
  const emissiveCol = new THREE.Color(outfit.emissiveHex);

  let clothIdx = 0;
  characterModel.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    if (isOutlineMesh(mesh)) return;
    const origMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    let replaced = false;

    const newMats = origMats.map((m) => {
      if (!m) return m;
      const name = m.name || '';
      if (!isClothingMaterial(name)) return m;

      replaced = true;
      const cloned = m.clone();
      const isAccent = /shoe|heel|crown|gem|metal|accs|_02|_03|_04|bottom/.test(name.toLowerCase()) || clothIdx % 3 === 2;
      clothIdx++;

      if ((cloned as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        const std = cloned as THREE.MeshStandardMaterial;
        const targetCol = isAccent ? secondaryCol : primaryCol;
        // Blend richly with original texture detail while shifting outfit colorway cleanly!
        std.color.copy(targetCol).lerp(new THREE.Color(0xffffff), 0.14);
        std.emissive.copy(emissiveCol);
        std.emissiveIntensity = outfit.emissiveIntensity;
        std.metalness = Math.max(std.metalness, outfit.metalness);
        std.roughness = outfit.roughness;
        if (patternTex && (!std.map || /cloth|onepiece|top|bottom|dress|skirt/.test(name.toLowerCase()))) {
          // Keep UV detail by tinting base color + applying subtle emissive pattern map
          std.emissiveMap = patternTex;
          std.emissive.copy(targetCol);
          std.emissiveIntensity = outfit.pattern === 'neon_trim' ? 0.55 : 0.28;
        }
        // Material.clone() drops shader defines, so the toon look has to be put back.
        if (isToonMaterial(m)) applyToonCharacterShader(std, { rimStrength: Number(m.defines?.TOON_CHARACTER) });
        std.needsUpdate = true;
      } else if ((cloned as THREE.MeshBasicMaterial).isMeshBasicMaterial) {
        const basic = cloned as THREE.MeshBasicMaterial;
        basic.color.copy(isAccent ? secondaryCol : primaryCol).lerp(new THREE.Color(0xffffff), 0.18);
        basic.needsUpdate = true;
      }
      return cloned;
    });

    if (replaced) {
      mesh.material = Array.isArray(mesh.material) ? newMats : newMats[0];
    }
  });

  if (outfit.accessory !== 'none' && backBone) {
    const acc = createOutfitBackAccessory(outfit.accessory, outfit.accessoryHex);
    backBone.add(acc);
    return acc;
  }
  return null;
}

/** Builds gorgeous lightweight 3D back accessories (Angel/Butterfly/Demon Wings, Halo, Floating Xianxia Silk Ribbon) */
export function createOutfitBackAccessory(kind: OutfitAccessoryKind, colorHex: number): THREE.Group {
  const group = new THREE.Group();
  group.name = `OutfitAccessory_${kind}`;
  group.position.set(0, 0.08, -0.14);

  const glowMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  if (kind === 'angel_wings' || kind === 'butterfly_wings' || kind === 'demon_wings') {
    const shape = new THREE.Shape();
    if (kind === 'butterfly_wings') {
      shape.moveTo(0, 0);
      shape.bezierCurveTo(0.28, 0.52, 0.78, 0.44, 0.68, 0.05);
      shape.bezierCurveTo(0.62, -0.22, 0.35, -0.42, 0, -0.16);
    } else if (kind === 'demon_wings') {
      shape.moveTo(0, 0);
      shape.lineTo(0.32, 0.42);
      shape.lineTo(0.75, 0.32);
      shape.lineTo(0.54, 0.02);
      shape.lineTo(0.64, -0.26);
      shape.lineTo(0.24, -0.12);
      shape.lineTo(0, -0.18);
    } else {
      // Feathered Angel Wing silhouette
      shape.moveTo(0, 0.05);
      shape.bezierCurveTo(0.34, 0.65, 0.86, 0.48, 0.78, -0.05);
      shape.bezierCurveTo(0.64, -0.36, 0.25, -0.45, 0, -0.15);
    }
    const geo = new THREE.ShapeGeometry(shape, 10);
    const leftWing = new THREE.Mesh(geo, glowMat);
    leftWing.position.set(0.06, 0.06, 0);
    leftWing.rotation.y = -0.35;

    const rightWing = new THREE.Mesh(geo, glowMat);
    rightWing.position.set(-0.06, 0.06, 0);
    rightWing.scale.x = -1;
    rightWing.rotation.y = 0.35;

    group.add(leftWing, rightWing);
    group.userData.updateAccessory = (t: number) => {
      const flap = Math.sin(t * 4.2) * 0.22;
      leftWing.rotation.y = -0.38 - flap;
      rightWing.rotation.y = 0.38 + flap;
    };
  } else if (kind === 'sacred_halo') {
    const outer = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.022, 8, 36), glowMat);
    const inner = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.014, 8, 28), glowMat);
    outer.position.set(0, 0.22, -0.04);
    inner.position.set(0, 0.22, -0.04);
    group.add(outer, inner);
    group.userData.updateAccessory = (t: number) => {
      outer.rotation.z = t * 0.9;
      inner.rotation.z = -t * 1.4;
    };
  } else if (kind === 'xianxia_ribbon') {
    // Classic Chinese Donghua floating celestial silk sash looping behind shoulders!
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.55, -0.38, -0.06),
      new THREE.Vector3(-0.46, 0.32, -0.12),
      new THREE.Vector3(0, 0.48, -0.16),
      new THREE.Vector3(0.46, 0.32, -0.12),
      new THREE.Vector3(0.55, -0.38, -0.06),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.028, 6, false), glowMat);
    group.add(tube);
    group.userData.updateAccessory = (t: number) => {
      tube.position.y = Math.sin(t * 3.1) * 0.04;
      tube.rotation.z = Math.sin(t * 2.2) * 0.06;
    };
  }

  return group;
}
