import * as THREE from 'three';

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
export function createAnimatedLiquidMaterial(style: LiquidStyle): AnimatedLiquidMaterialResult {
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.35).normalize() },
    uDeepColor: {
      value: new THREE.Color(
        style === 'lava' ? 0x2b0a04 : style === 'ice' ? 0x67a7cf : 0x0b4b61
      ),
    },
    uShallowColor: {
      value: new THREE.Color(
        style === 'lava' ? 0xff5a1f : style === 'ice' ? 0xdbf4ff : 0x22b8cf
      ),
    },
    uAccentColor: {
      value: new THREE.Color(
        style === 'lava' ? 0xffe066 : style === 'ice' ? 0xffffff : 0xb8f2ff
      ),
    },
    uStyle: { value: style === 'lava' ? 2 : style === 'ice' ? 1 : 0 },
  };

  const vertexShader = /* glsl */ `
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
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const fragmentShader = /* glsl */ `
    varying vec3 vWorldPos;
    varying vec2 vUv;
    uniform float uTime;
    uniform vec3 uSunDir;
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
        return;
      }

      // Shimmering Bích Ba Spirit Water: dual scrolling wave layers + Fresnel + sun sparkles!
      vec2 uv1 = p * 0.22 + vec2(uTime * 0.32, uTime * 0.55);
      vec2 uv2 = p * 0.38 + vec2(-uTime * 0.26, uTime * 0.42);
      float w1 = noise(uv1);
      float w2 = noise(uv2);
      float ripple = (w1 + w2) * 0.5;

      vec3 normal = normalize(vec3(
        (w1 - 0.5) * 0.36 + (w2 - 0.5) * 0.24,
        1.0,
        (noise(uv1 + 7.1) - 0.5) * 0.36 + (noise(uv2 + 3.7) - 0.5) * 0.24
      ));

      float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.2);
      vec3 halfVec = normalize(uSunDir + viewDir);
      float spec = pow(max(dot(normal, halfVec), 0.0), 96.0);
      float caustic = smoothstep(0.62, 0.85, ripple);

      vec3 col = mix(uDeepColor, uShallowColor, clamp(0.32 + ripple * 0.45 + fresnel * 0.55, 0.0, 1.0));
      col += uAccentColor * (caustic * 0.24 + spec * 1.15);

      gl_FragColor = vec4(col, 0.84);
    }
  `;

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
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
