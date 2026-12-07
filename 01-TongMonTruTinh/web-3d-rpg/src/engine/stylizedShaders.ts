import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/**
 * Shared global uniforms updated every frame from GameApp / OpenWorldBuilder
 * so anime rim lights, terrain aerial haze, and wind-swaying foliage stay 100% synchronized
 * across Day / Sunset / Night transitions!
 */
export const sharedStyleUniforms = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.35).normalize() },
  uRimColor: { value: new THREE.Color(0xfff4d6) },
  uShadowTint: { value: new THREE.Color(0x8899c8) },
  uHorizonColor: { value: new THREE.Color(0xb8dcff) },
  uPlayerPos: { value: new THREE.Vector3(0, 0, 5) },
  uImpactPulse: { value: 0 },
};

export interface TerrainPaletteUniforms {
  cliffHex: number;
  meadowHex: number;
  shoreHex: number;
  waterLevel: number;
  hasWater: boolean;
}

/**
 * Genshin Impact Anime Character Shading Enhancement:
 * Preserves VRM textures, alpha-cutouts, and Mixamo bone skinning while adding:
 * 1) Warm shadow lift so anime faces/hair/hanfu stay luminous instead of muddy grey PBR
 * 2) Soft stylized two-band diffuse wrap for crisp anime volume
 * 3) Directional Fresnel Rim Light kissing hair, shoulders, and skirts
 */
export function applyGenshinCharacterShader(
  material: THREE.MeshStandardMaterial,
  rimStrength = 0.52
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
          float gFresnel = pow(1.0 - gNdotV, 2.8);
          // Warm painterly lift on shadowed anime skin/fabric (prevents harsh dark PBR mud)
          float gDirectLum = dot(reflectedLight.directDiffuse, vec3(0.299, 0.587, 0.114));
          float gShadowMask = 1.0 - smoothstep(0.06, 0.42, gDirectLum);
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.24, 0.20, 0.23) * gShadowMask;
          // Crisp Genshin anime rim light along silhouette
          float gRimBand = smoothstep(0.32, 0.88, gFresnel);
          reflectedLight.directDiffuse += uStyleRimColor * gRimBand * uRimStrength * (0.45 + 0.55 * diffuseColor.rgb);
        }
        `
      );
  };
  material.customProgramCacheKey = () => `genshin-char-${rimStrength.toFixed(2)}`;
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

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCliffColor = uCliffColor;
    shader.uniforms.uMeadowColor = uMeadowColor;
    shader.uniforms.uShoreColor = uShoreColor;
    shader.uniforms.uWaterLevel = uWaterLevel;
    shader.uniforms.uHasWater = uHasWater;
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
          // Dual-frequency macro noise breaks up tiled texture repetition completely!
          float macro1 = terrNoise(wpXZ * 0.022);
          float macro2 = terrNoise(wpXZ * 0.085 + vec2(17.3, 9.1));
          float macroMix = macro1 * 0.65 + macro2 * 0.35;

          // Brighter painterly Genshin meadow variation on gentle slopes
          vec3 painterTint = mix(diffuseColor.rgb * 0.90, uMeadowColor * 1.12, macroMix * 0.42);
          diffuseColor.rgb = mix(diffuseColor.rgb, painterTint, 0.72);

          // Crisp stratified cliff rock on steep mountain walls (slope from world normal)
          float slope = 1.0 - clamp(vTerrWorldNorm.y, 0.0, 1.0);
          float cliffMask = smoothstep(0.18, 0.44, slope);
          if (cliffMask > 0.01) {
            float strata = sin(vTerrWorldPos.y * 1.65 + macro2 * 4.2) * 0.5 + 0.5;
            float crag = terrNoise(vec2(wpXZ.x * 0.16 + wpXZ.y * 0.16, vTerrWorldPos.y * 0.38));
            vec3 cliffTex = uCliffColor * (0.72 + strata * 0.28 + crag * 0.24);
            diffuseColor.rgb = mix(diffuseColor.rgb, cliffTex, cliffMask * 0.88);
          }

          // Soft sandy/wet shore band right along canyon rivers & lakes
          if (uHasWater > 0.5) {
            float shoreDist = vTerrWorldPos.y - uWaterLevel;
            float shoreBand = (1.0 - smoothstep(-0.3, 2.1, shoreDist)) * smoothstep(-2.4, -0.1, shoreDist);
            diffuseColor.rgb = mix(diffuseColor.rgb, uShoreColor, shoreBand * 0.56 * (1.0 - cliffMask));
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
    `genshin-terrain-${palette.cliffHex}-${palette.meadowHex}-${palette.hasWater ? 1 : 0}`;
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
 * Genshin-Inspired Final Color Grading, Filmic Vibrance, Subtle Vignette & Radial Impact Pulse Pass.
 * Placed after UnrealBloomPass & OutputPass in EffectComposer for razor-sharp vivid anime colors!
 */
export function createGenshinColorGradePass(): ShaderPass {
  const pass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uImpactPulse: sharedStyleUniforms.uImpactPulse,
      uVibrance: { value: 0.22 },
      uContrast: { value: 1.05 },
      uVignette: { value: 0.24 },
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
      uniform float uVibrance;
      uniform float uContrast;
      uniform float uVignette;
      varying vec2 vUv;

      void main() {
        vec2 centered = vUv - 0.5;
        float dist = length(centered);

        // Micro radial chromatic shockwave on Tier-3 Charged Release & Elemental Reactions!
        vec3 col;
        if (uImpactPulse > 0.002) {
          vec2 dir = dist > 0.0001 ? centered / dist : vec2(0.0);
          float offset = uImpactPulse * dist * 0.014;
          col.r = texture2D(tDiffuse, vUv + dir * offset).r;
          col.g = texture2D(tDiffuse, vUv).g;
          col.b = texture2D(tDiffuse, vUv - dir * offset).b;
        } else {
          col = texture2D(tDiffuse, vUv).rgb;
        }

        // Gentle filmic S-curve contrast around mid-grey
        col = clamp((col - 0.5) * uContrast + 0.5, 0.0, 1.0);

        // Smart Vibrance (boosts muted greens/skies without over-saturating bright skin or bloom)
        float maxC = max(col.r, max(col.g, col.b));
        float minC = min(col.r, min(col.g, col.b));
        float sat = maxC - minC;
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(vec3(lum), col, 1.0 + uVibrance * (1.0 - sat));

        // Warm sunlit highlight / cool azure shadow split-tone (classic Mondstadt/Liyue palette)
        vec3 shadowTone = vec3(0.96, 0.99, 1.04);
        vec3 highlightTone = vec3(1.03, 1.01, 0.97);
        col *= mix(shadowTone, highlightTone, smoothstep(0.25, 0.78, lum));

        // Subtle cinematic vignette
        float vig = 1.0 - smoothstep(0.46, 0.95, dist) * uVignette;
        col *= vig;

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  });
  return pass;
}
