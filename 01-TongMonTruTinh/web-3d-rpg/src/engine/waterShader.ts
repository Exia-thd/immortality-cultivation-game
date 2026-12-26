import * as THREE from 'three';
import type { LiquidTint } from '../data/zones/far/types';
import { atmosphereUniforms } from './atmosphere';
import { sharedStyleUniforms } from './stylizedShaders';

export type LiquidStyle = 'water' | 'ice' | 'lava';

export interface AnimatedLiquidMaterialResult {
  material: THREE.ShaderMaterial;
  update: (elapsed: number, sunDir?: THREE.Vector3) => void;
}

/**
 * Custom AAA Animated GLSL Liquid Shader for the 6 Vast Open Zones:
 * - 'water': Shimmering Jade Bích Ba Spirit River with dual scrolling wave normals,
 *   Fresnel sky reflection, sun specular sparkle, and gentle foam shimmer.
 * - 'ice': Ancient Frozen Alpine Lake with crystalline frost cracks & crisp specular sheen.
 * - 'lava': Flowing Volcanic Magma River with glowing incandescent fissures that ignite UnrealBloom!
 */
export function createAnimatedLiquidMaterial(
  style: LiquidStyle,
  /** R channel: terrain height above the water plane, 0..1 = -4 m..+4 m. Drives the shoreline foam. */
  shore?: { map: THREE.Texture; worldSize: number; centre: THREE.Vector2 },
  /** Other colours for the same liquid: a sea of blood, of cloud, of souls. */
  tint?: LiquidTint
): AnimatedLiquidMaterialResult {
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.35).normalize() },
    uDeepColor: {
      value: new THREE.Color(
        tint?.deep ?? (style === 'lava' ? 0x2b0a04 : style === 'ice' ? 0x4b7fa1 : 0x072633)
      ),
    },
    uShallowColor: {
      value: new THREE.Color(
        tint?.shallow ?? (style === 'lava' ? 0xff5a1f : style === 'ice' ? 0xc2e2f5 : 0x166d7a)
      ),
    },
    uAccentColor: {
      value: new THREE.Color(
        tint?.accent ?? (style === 'lava' ? 0xffe066 : style === 'ice' ? 0xf2f9ff : 0xe8f6ff)
      ),
    },
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    ...atmosphereUniforms,
    uSky: sharedStyleUniforms.uHorizonColor,
    uShoreMap: { value: shore?.map ?? null },
    uShoreSize: { value: shore?.worldSize ?? 0 },
    uShoreCentre: { value: shore?.centre ?? new THREE.Vector2() },
    uStyle: { value: style === 'lava' ? 2 : style === 'ice' ? 1 : 0 },
  };

  const vertexShader = /* glsl */ `
    #include <common>
    #include <fog_pars_vertex>
    varying vec3 vWorldPos;
    varying vec2 vUv;
    uniform float uTime;
    uniform int uStyle;

    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      if (uStyle == 0) {
        // Gentle river swell
        wp.y += sin(wp.x * 0.28 + uTime * 1.6) * cos(wp.z * 0.24 + uTime * 1.3) * 0.045;
      } else if (uStyle == 2) {
        // Slow molten magma heave
        wp.y += sin(wp.x * 0.18 + uTime * 0.9) * cos(wp.z * 0.16 - uTime * 0.7) * 0.06;
      }
      vWorldPos = wp.xyz;
      vec4 mvPosition = viewMatrix * wp;
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }
  `;

  const fragmentShader = /* glsl */ `
    #include <common>
    #include <fog_pars_fragment>
    varying vec3 vWorldPos;
    varying vec2 vUv;
    uniform float uTime;
    uniform vec3 uSunDir;
    uniform vec3 uSky;
    uniform sampler2D uShoreMap;
    uniform float uShoreSize;
    uniform vec2 uShoreCentre;
    uniform vec3 uDeepColor;
    uniform vec3 uShallowColor;
    uniform vec3 uAccentColor;
    uniform int uStyle;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    void finish() {
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }

    void main() {
      vec2 p = vWorldPos.xz;
      vec3 viewDir = normalize(cameraPosition - vWorldPos);

      if (uStyle == 2) {
        // Flowing volcanic magma veins with HDR bloom glow
        float n1 = noise(p * 0.18 + vec2(uTime * 0.22, -uTime * 0.35));
        float n2 = noise(p * 0.42 - vec2(uTime * 0.18, uTime * 0.28));
        float vein = smoothstep(0.42, 0.82, n1 * 0.65 + n2 * 0.35);
        float hotCore = smoothstep(0.68, 0.92, n1 * 0.55 + n2 * 0.55);
        vec3 col = mix(uDeepColor, uShallowColor * 1.45, vein);
        col += uAccentColor * hotCore * 1.35;
        gl_FragColor = vec4(col, 1.0);
        finish();
        return;
      }

      if (uStyle == 1) {
        // Frozen alpine lake with crystalline specular & subtle ice fissures
        float n1 = noise(p * 0.25);
        float crack = smoothstep(0.47, 0.50, abs(noise(p * 0.55) - 0.5) * 2.0);
        vec3 normal = normalize(vec3((n1 - 0.5) * 0.15, 1.0, (noise(p * 0.3 + 4.0) - 0.5) * 0.15));
        float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.0);
        vec3 halfVec = normalize(uSunDir + viewDir);
        float spec = pow(max(dot(normal, halfVec), 0.0), 72.0);
        vec3 col = mix(uDeepColor, uShallowColor, 0.45 + fresnel * 0.45);
        col = mix(col, uAccentColor, (1.0 - crack) * 0.42 + spec * 0.85);
        gl_FragColor = vec4(col, 0.9);
        finish();
        return;
      }

      // Painted river: calm body colour, sky reflection at grazing angles, thin drifting highlights.
      float dist = length(cameraPosition - vWorldPos);
      float calm = 1.0 / (1.0 + dist * 0.035);
      float w1 = noise(p * 0.20 + vec2(uTime * 0.26, uTime * 0.44));
      float w2 = noise(p * 0.42 + vec2(-uTime * 0.22, uTime * 0.34));
      float w3 = noise(p * 0.95 + vec2(uTime * 0.35, -uTime * 0.28));
      vec3 normal = normalize(vec3(
        ((w1 - 0.5) * 0.16 + (w2 - 0.5) * 0.2 + (w3 - 0.5) * 0.18) * calm,
        1.0,
        ((noise(p * 0.42 + vec2(3.7, uTime * 0.3)) - 0.5) * 0.3 + (noise(p * 0.95 + vec2(11.3, uTime * 0.25)) - 0.5) * 0.2) * calm
      ));
      float ndotv = max(dot(viewDir, normal), 0.0);
      float fresnel = 0.03 + 0.97 * pow(1.0 - ndotv, 3.6);
      vec3 halfVec = normalize(uSunDir + viewDir);
      float spec = smoothstep(0.3, 0.7, pow(max(dot(normal, halfVec), 0.0), 240.0));

      vec3 waterBody = mix(uDeepColor, uShallowColor, 0.5 + (w1 - 0.5) * 0.3);
      vec3 col = mix(waterBody, uSky * 0.92, min(fresnel * 0.85, 0.72));
      // Ripple lines: the ridges of two scrolling noises, stretched along the view.
      float ridge = 1.0 - abs(noise(p * vec2(0.55, 0.9) + vec2(uTime * 0.22, uTime * 0.12)) - noise(p * vec2(0.6, 0.8) - vec2(uTime * 0.16, uTime * 0.2)));
      float line = smoothstep(0.965, 0.995, ridge) * (1.0 - smoothstep(25.0, 90.0, dist));
      col += uAccentColor * (line * 0.16 + spec * 0.9);

      // Shoreline foam: two noisy bands that breathe against the bank.
      if (uShoreSize > 0.0) {
        // The map wraps, so the foam ends just before the edge of the area it currently covers.
        vec2 fromCentre = abs(p - uShoreCentre) / uShoreSize;
        float inside = 1.0 - smoothstep(0.42, 0.48, max(fromCentre.x, fromCentre.y));
        float h = (texture2D(uShoreMap, p / uShoreSize).r - 0.5) * 8.0;
        float depth = max(0.0, -h);
        float wave = sin(uTime * 0.9 + noise(p * 0.12) * 6.28) * 0.12;
        float foam = 1.0 - smoothstep(0.02, 0.24 + wave * 0.5, depth + (w3 - 0.5) * 0.3);
        col = mix(col, uAccentColor * 0.86, clamp(foam, 0.0, 1.0) * 0.6 * inside);
      }

      if (!gl_FrontFacing) {
        // Soft underwater turquoise sheen if camera ever grazes right under a wave crest
        col = mix(uDeepColor, uShallowColor, 0.42) ;
        gl_FragColor = vec4(col, 0.72);
        finish();
        return;
      }

      gl_FragColor = vec4(col, clamp(0.78 + fresnel * 0.2, 0.78, 0.96));
      finish();
    }
  `;

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    fog: true,
    side: THREE.DoubleSide,
    transparent: style !== 'lava',
    depthWrite: style === 'lava',
  });

  return {
    material,
    update: (elapsed: number, sunDir?: THREE.Vector3) => {
      uniforms.uTime.value = elapsed;
      if (sunDir) {
        uniforms.uSunDir.value.copy(sunDir).normalize();
      }
    },
  };
}
