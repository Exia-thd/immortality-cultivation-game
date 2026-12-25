import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/**
 * Shared global uniforms updated every frame from GameApp / OpenWorldBuilder
 * so realistic PBR rim lights, terrain aerial haze, and wind-swaying foliage stay 100% synchronized
 * across Day / Sunset / Night / Heavenly Tribulation transitions!
 */
export const sharedStyleUniforms = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.68, 0.52, 0.44).normalize() },
  uRimColor: { value: new THREE.Color(0xffe7bd) },
  uShadowTint: { value: new THREE.Color(0x526485) },
  uHorizonColor: { value: new THREE.Color(0x9fbcd8) },
  uPlayerPos: { value: new THREE.Vector3(0, 0, 5) },
  uImpactPulse: { value: 0 },
  uTribulationDarkness: { value: 0 },
};

let cachedContactShadowTex: THREE.CanvasTexture | null = null;
let cachedSoftParticleTex: THREE.CanvasTexture | null = null;

/**
 * Generates a smooth radial ambient-occlusion contact shadow texture that fades cleanly
 * to exact alpha = 0 well before the outer edge (zero square/halo border artifacts!).
 */
export function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedContactShadowTex) return cachedContactShadowTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.02, size / 2, size / 2, size * 0.42);
  g.addColorStop(0.0, 'rgba(6, 10, 18, 0.72)');
  g.addColorStop(0.36, 'rgba(8, 12, 22, 0.36)');
  g.addColorStop(0.70, 'rgba(10, 14, 24, 0.08)');
  g.addColorStop(1.0, 'rgba(10, 14, 24, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  cachedContactShadowTex = new THREE.CanvasTexture(canvas);
  cachedContactShadowTex.generateMipmaps = false;
  cachedContactShadowTex.minFilter = THREE.LinearFilter;
  cachedContactShadowTex.magFilter = THREE.LinearFilter;
  cachedContactShadowTex.needsUpdate = true;
  return cachedContactShadowTex;
}

/**
 * Creates a grounded soft circular contact-shadow decal mesh (CircleGeometry, zero square edges!).
 */
export function createContactShadowMesh(radius = 0.62, opacity = 0.42): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 28);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    opacity,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.position.y = 0.025;
  mesh.renderOrder = 1;
  return mesh;
}

/**
 * Generates a soft circular glow sprite for THREE.Points (eliminates hard square particles!).
 */
export function createSoftParticleTexture(): THREE.CanvasTexture {
  if (cachedSoftParticleTex) return cachedSoftParticleTex;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size * 0.5);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.35, 'rgba(255, 255, 255, 0.72)');
  g.addColorStop(0.7, 'rgba(255, 255, 255, 0.18)');
  g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  cachedSoftParticleTex = new THREE.CanvasTexture(canvas);
  cachedSoftParticleTex.needsUpdate = true;
  return cachedSoftParticleTex;
}

/**
 * Translucent Fresnel spirit-energy shield shader (replaces prototype wireframe spheres!).
 */
export function createEnergyShieldMaterial(colorHex = 0xfbbf24): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedStyleUniforms.uTime,
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vNormalV = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      void main() {
        vec3 n = normalize(vNormalV);
        vec3 v = normalize(vViewPos);
        float fresnel = pow(1.0 - abs(dot(n, v)), 2.4);
        float ripple = 0.5 + 0.5 * sin(vLocalPos.y * 14.0 - uTime * 5.0 + vLocalPos.x * 6.0);
        float alpha = clamp(fresnel * 0.72 + ripple * 0.08, 0.0, 0.78);
        vec3 col = uColor * (1.15 + fresnel * 0.9);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

export interface TerrainPaletteUniforms {
  cliffHex: number;
  meadowHex: number;
  shoreHex: number;
  waterLevel: number;
  hasWater: boolean;
  trail?: { mask: THREE.Texture; colorHex: number; worldSize: number };
}

/**
 * Realistic Cinematic PBR Character Shading (Where Winds Meet / Black Myth: Wukong style):
 * Preserves deep natural PBR shadow contrast & metallic speculars while adding:
 * 1) Subtle warm Subsurface Scattering (SSS) wrap along the light terminator (prevents chalky grey skin)
 * 2) Sun-direction-aware Grazing Fresnel Backlight Rim kissing hair & shoulders without bleaching shadows
 */
export function applyGenshinCharacterShader(
  material: THREE.MeshStandardMaterial,
  rimStrength = 0.28
): void {
  if (material.userData._genshinCharPatched) return;
  material.userData._genshinCharPatched = true;

  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prevCompile(shader, renderer);
    shader.uniforms.uStyleSunDir = sharedStyleUniforms.uSunDir;
    shader.uniforms.uStyleRimColor = sharedStyleUniforms.uRimColor;
    shader.uniforms.uRimStrength = { value: rimStrength };

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uStyleSunDir;
        uniform vec3 uStyleRimColor;
        uniform float uRimStrength;
        `
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          vec3 gViewDir = normalize(vViewPosition);
          float gNdotV = clamp(dot(normal, gViewDir), 0.0, 1.0);
          float gFresnel = pow(1.0 - gNdotV, 3.4);
          // Subtle warm skin/fabric subsurface terminator bounce (keeps deep natural PBR shadows intact!)
          float gDirectLum = dot(reflectedLight.directDiffuse, vec3(0.299, 0.587, 0.114));
          float gTerminator = smoothstep(0.02, 0.22, gDirectLum) * (1.0 - smoothstep(0.22, 0.55, gDirectLum));
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.11, 0.06, 0.045) * gTerminator;
          // Sun-masked realistic grazing rim highlight along hair/shoulder silhouette
          float gBackLit = clamp(0.35 + 0.65 * gDirectLum, 0.2, 1.0);
          float gRimBand = smoothstep(0.36, 0.92, gFresnel) * gBackLit;
          reflectedLight.directDiffuse += uStyleRimColor * gRimBand * uRimStrength * (0.4 + 0.6 * diffuseColor.rgb);
        }
        `
      );
  };
  material.customProgramCacheKey = () => `realistic-pbr-char-${rimStrength.toFixed(2)}`;
  material.needsUpdate = true;
}

/**
 * Slope-Aware Anti-Tiling Stylized Terrain Shader (Mondstadt / Liyue Aesthetic):
 * - Eliminates visible PBR tile-grid repetition via dual-scale procedural macro tinting
 * - Automatically paints stratified cliff-rock walls on steep slopes (normal.y < 0.75)
 * - Adds sandy/wet shoreline transition near river/lake level
 * - Adds Height-Aware Aerial Perspective Mist so distant ridges layer softly into the sky
 */
export function applySlopeTerrainShader(
  material: THREE.MeshStandardMaterial,
  palette: TerrainPaletteUniforms
): void {
  if (material.userData._genshinTerrainPatched) return;
  material.userData._genshinTerrainPatched = true;

  const uCliffColor = { value: new THREE.Color(palette.cliffHex) };
  const uMeadowColor = { value: new THREE.Color(palette.meadowHex) };
  const uShoreColor = { value: new THREE.Color(palette.shoreHex) };
  const uWaterLevel = { value: palette.waterLevel };
  const uHasWater = { value: palette.hasWater ? 1.0 : 0.0 };
  const trail = palette.trail;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCliffColor = uCliffColor;
    shader.uniforms.uMeadowColor = uMeadowColor;
    shader.uniforms.uShoreColor = uShoreColor;
    shader.uniforms.uWaterLevel = uWaterLevel;
    shader.uniforms.uHasWater = uHasWater;
    if (trail) {
      shader.uniforms.uTrailMask = { value: trail.mask };
      shader.uniforms.uTrailColor = { value: new THREE.Color(trail.colorHex) };
      shader.uniforms.uTrailWorldSize = { value: trail.worldSize };
    }
    shader.uniforms.uHorizonColor = sharedStyleUniforms.uHorizonColor;
    shader.uniforms.uStyleSunDir = sharedStyleUniforms.uSunDir;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTerrWorldPos;
        varying vec3 vTerrWorldNorm;
        `
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 terrWp = modelMatrix * vec4(transformed, 1.0);
        vTerrWorldPos = terrWp.xyz;
        vTerrWorldNorm = normalize(mat3(modelMatrix) * objectNormal);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTerrWorldPos;
        varying vec3 vTerrWorldNorm;
        uniform vec3 uCliffColor;
        uniform vec3 uMeadowColor;
        uniform vec3 uShoreColor;
        uniform float uWaterLevel;
        uniform float uHasWater;
        uniform vec3 uHorizonColor;
        uniform vec3 uStyleSunDir;
        ${trail ? 'uniform sampler2D uTrailMask; uniform vec3 uTrailColor; uniform float uTrailWorldSize;' : ''}

        float terrHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float terrNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(terrHash(i), terrHash(i + vec2(1.0, 0.0)), u.x),
            mix(terrHash(i + vec2(0.0, 1.0)), terrHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        `
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec2 wpXZ = vTerrWorldPos.xz;
          // Dual-frequency macro earth variation breaks up tiled texture repetition naturally!
          float macro1 = terrNoise(wpXZ * 0.018);
          float macro2 = terrNoise(wpXZ * 0.075 + vec2(17.3, 9.1));
          float micro3 = terrNoise(wpXZ * 0.28 + vec2(3.7, 29.4));
          float macroMix = macro1 * 0.55 + macro2 * 0.30 + micro3 * 0.15;

          // Realistic natural earth & moss variation (no oversaturated cartoon paint wash!)
          vec3 naturalTint = mix(diffuseColor.rgb * 0.78, mix(diffuseColor.rgb, uMeadowColor, 0.28) * 1.04, macroMix);
          diffuseColor.rgb = mix(diffuseColor.rgb, naturalTint, 0.62);

          // Rugged stratified cliff rock on steep mountain walls (slope from world normal)
          float slope = 1.0 - clamp(vTerrWorldNorm.y, 0.0, 1.0);
          float cliffMask = smoothstep(0.16, 0.42, slope);
          if (cliffMask > 0.01) {
            float strata = sin(vTerrWorldPos.y * 1.85 + macro2 * 4.8) * 0.5 + 0.5;
            float crag = terrNoise(vec2(wpXZ.x * 0.22 + wpXZ.y * 0.22, vTerrWorldPos.y * 0.44));
            float crevice = smoothstep(0.2, 0.75, crag);
            vec3 cliffTex = uCliffColor * (0.52 + strata * 0.30 + crevice * 0.28);
            diffuseColor.rgb = mix(diffuseColor.rgb, cliffTex, cliffMask * 0.90);
          }

          ${trail
            ? `float trailM = texture2D(uTrailMask, wpXZ / uTrailWorldSize + 0.5).r;
          trailM = smoothstep(0.34, 0.62, trailM + (terrNoise(wpXZ * 0.55) - 0.5) * 0.38);
          vec3 trailCol = uTrailColor * (0.62 + 0.3 * terrNoise(wpXZ * 1.9) + 0.14 * macro2);
          diffuseColor.rgb = mix(diffuseColor.rgb, trailCol, trailM * 0.82);`
            : ''}
          // Realistic damp darkened shoreline pebbles & wet edge along canyon rivers/lakes
          if (uHasWater > 0.5) {
            float shoreDist = vTerrWorldPos.y - uWaterLevel;
            float wetEdge = 1.0 - smoothstep(-0.2, 1.15, shoreDist);
            float shoreBand = (1.0 - smoothstep(-0.2, 2.4, shoreDist)) * smoothstep(-2.4, -0.1, shoreDist);
            diffuseColor.rgb = mix(diffuseColor.rgb, uShoreColor * 0.86, shoreBand * 0.52 * (1.0 - cliffMask));
            diffuseColor.rgb *= mix(1.0, 0.62, wetEdge * 0.78);
          }
        }
        `
      )
      .replace(
        '#include <fog_fragment>',
        `#include <fog_fragment>
        {
          // Height-aware Genshin aerial perspective mist on far ridges
          float camDist = length(cameraPosition - vTerrWorldPos);
          float distFactor = smoothstep(130.0, 760.0, camDist);
          float lowMist = clamp(1.0 - (vTerrWorldPos.y + 4.0) / 52.0, 0.18, 1.0);
          float aerial = clamp(distFactor * (0.42 + 0.32 * lowMist), 0.0, 0.72);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uHorizonColor, aerial);
        }
        `
      );
  };

  material.customProgramCacheKey = () =>
    `genshin-terrain-${trail ? 't' : ''}-${palette.cliffHex}-${palette.meadowHex}-${palette.hasWater ? 1 : 0}`;
  material.needsUpdate = true;
}

/**
 * Stylized Wind-Sway & Sunlit Back-Translucency for Trees, Bamboo, Sakura & Bushes.
 * Uses local vertex height (position.y) so trunks stay rooted while canopies sway gracefully!
 */
export function applyFoliageWindShader(material: THREE.MeshStandardMaterial, swayAmp = 0.12): void {
  if (material.userData._genshinFoliagePatched) return;
  material.userData._genshinFoliagePatched = true;

  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prevCompile(shader, renderer);
    shader.uniforms.uWindTime = sharedStyleUniforms.uTime;
    shader.uniforms.uWindAmp = { value: swayAmp };
    shader.uniforms.uStyleRimColor = sharedStyleUniforms.uRimColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWindTime;
        uniform float uWindAmp;
        varying float vCanopyMask;
        `
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {
          float hMask = clamp((position.y - 0.35) * 0.45, 0.0, 1.0);
          vCanopyMask = hMask;
          #ifdef USE_INSTANCING
            vec4 wOrig = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          #else
            vec4 wOrig = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          #endif
          float phase = wOrig.x * 0.14 + wOrig.z * 0.12 + position.y * 0.75;
          float gust = sin(uWindTime * 1.85 + phase) * 0.7 + sin(uWindTime * 3.3 + phase * 1.7) * 0.3;
          transformed.x += gust * uWindAmp * hMask;
          transformed.z += cos(uWindTime * 1.55 + phase) * uWindAmp * 0.65 * hMask;
        }
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uStyleRimColor;
        varying float vCanopyMask;
        `
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          // Subtle sunlit canopy translucency so leaves look vibrant & painterly, not dull plastic
          vec3 gViewDir = normalize(vViewPosition);
          float rim = pow(1.0 - clamp(dot(normal, gViewDir), 0.0, 1.0), 2.5);
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.16, 0.21, 0.14) * vCanopyMask;
          reflectedLight.directDiffuse += uStyleRimColor * rim * 0.22 * vCanopyMask;
        }
        `
      );
  };
  material.customProgramCacheKey = () => `genshin-foliage-${swayAmp.toFixed(2)}`;
  material.needsUpdate = true;
}

/**
 * Realistic Cinematic Filmic Color Grading, Natural Contrast S-Curve, Subtle Vignette & Impact Chromatic Pulse.
 * Inspired by Black Myth: Wukong / Where Winds Meet: deep atmospheric shadows, warm sunlit highlights,
 * natural filmic color balance, and dramatic darkening during Heavenly Tribulation (Độ Kiếp)!
 */
export function createGenshinColorGradePass(): ShaderPass {
  const pass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uImpactPulse: sharedStyleUniforms.uImpactPulse,
      uTribulationDarkness: sharedStyleUniforms.uTribulationDarkness,
      uVibrance: { value: 0.11 },
      uContrast: { value: 1.09 },
      uVignette: { value: 0.30 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform float uImpactPulse;
      uniform float uTribulationDarkness;
      uniform float uVibrance;
      uniform float uContrast;
      uniform float uVignette;
      varying vec2 vUv;

      void main() {
        vec2 centered = vUv - 0.5;
        float dist = length(centered);

        // Micro radial chromatic shockwave on Execution, Parry Assist & Charged Release!
        vec3 col;
        if (uImpactPulse > 0.002) {
          vec2 dir = dist > 0.0001 ? centered / dist : vec2(0.0);
          float offset = uImpactPulse * dist * 0.015;
          col.r = texture2D(tDiffuse, vUv + dir * offset).r;
          col.g = texture2D(tDiffuse, vUv).g;
          col.b = texture2D(tDiffuse, vUv - dir * offset).b;
        } else {
          col = texture2D(tDiffuse, vUv).rgb;
        }

        // Smooth filmic S-curve contrast (preserves shadow depth & highlight rolloff)
        vec3 sCurve = col * col * (3.0 - 2.0 * col);
        col = mix(col, sCurve, 0.22);
        col = clamp((col - 0.5) * uContrast + 0.5, 0.0, 1.0);

        // Restrained natural vibrance (realistic foliage & silk without neon over-saturation)
        float maxC = max(col.r, max(col.g, col.b));
        float minC = min(col.r, min(col.g, col.b));
        float sat = maxC - minC;
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(vec3(lum), col, 1.0 + uVibrance * (1.0 - sat));

        // Cinematic split-tone: deep cool slate shadows + warm golden-hour highlights
        vec3 shadowTone = vec3(0.93, 0.96, 1.04);
        vec3 highlightTone = vec3(1.04, 1.00, 0.94);
        col *= mix(shadowTone, highlightTone, smoothstep(0.18, 0.80, lum));

        // Dramatic storm-indigo cast during playable Độ Kiếp (Heavenly Tribulation)
        if (uTribulationDarkness > 0.01) {
          vec3 stormCol = mix(col * vec3(0.68, 0.74, 0.94), vec3(lum * 0.62, lum * 0.70, lum * 0.92), 0.35);
          col = mix(col, stormCol, uTribulationDarkness * 0.72);
        }

        // Filmic lens vignette
        float vigAmt = uVignette + uTribulationDarkness * 0.16;
        float vig = 1.0 - smoothstep(0.42, 0.94, dist) * vigAmt;
        col *= vig;

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  });
  return pass;
}
