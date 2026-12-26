import * as THREE from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import type { ZonePalette } from '../data/zones/palettes';
import { sharedStyleUniforms } from './stylizedShaders';

const FULLSCREEN_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/** Per-zone colour grade shared by the grade pass; eased so zone and mood changes never pop. */
const gradeUniforms = {
  uShadowTone: { value: new THREE.Color(1, 1, 1) },
  uHighlightTone: { value: new THREE.Color(1, 1, 1) },
  uSaturation: { value: 1.05 },
  uContrast: { value: 1.05 },
};

const NEUTRAL_GRADE: ZonePalette['grade'] = { shadow: 0xf0f2ff, highlight: 0xfff8ee, saturation: 1.05, contrast: 1.06 };

export function setColorGrade(grade: ZonePalette['grade'] | null): void {
  const g = grade ?? NEUTRAL_GRADE;
  gradeUniforms.uShadowTone.value.setHex(g.shadow, THREE.LinearSRGBColorSpace);
  gradeUniforms.uHighlightTone.value.setHex(g.highlight, THREE.LinearSRGBColorSpace);
  gradeUniforms.uSaturation.value = g.saturation;
  gradeUniforms.uContrast.value = g.contrast;
}

/** Final grade: gentle S-curve, zone split-tone, vignette, impact pulse and tribulation darkness. */
export function createColorGradePass(): ShaderPass {
  const pass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uImpactPulse: { value: 0 },
      uTribulationDarkness: { value: 0 },
      uShadowTone: { value: null },
      uHighlightTone: { value: null },
      uSaturation: { value: 1 },
      uContrast: { value: 1 },
    },
    vertexShader: FULLSCREEN_VERTEX,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform float uImpactPulse;
      uniform float uTribulationDarkness;
      uniform vec3 uShadowTone;
      uniform vec3 uHighlightTone;
      uniform float uSaturation;
      uniform float uContrast;
      varying vec2 vUv;

      void main() {
        vec2 centered = vUv - 0.5;
        float dist = length(centered);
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

        // Contrast works on brightness alone. Per channel it cut the weakest colours of dark things to nothing and left
        // only the blue of the sky light: tree trunks in the shade turned navy.
        float raw = dot(col, vec3(0.299, 0.587, 0.114));
        float lum = clamp((raw - 0.5) * uContrast + 0.5, raw * 0.7, 1.0);
        col *= lum / max(raw, 0.001);
        col = max(vec3(0.0), mix(vec3(lum), col, uSaturation * mix(0.55, 1.0, smoothstep(0.03, 0.26, lum))));
        col *= mix(uShadowTone, uHighlightTone, smoothstep(0.15, 0.8, lum));

        if (uTribulationDarkness > 0.01) {
          vec3 stormCol = mix(col * vec3(0.68, 0.74, 0.94), vec3(lum * 0.62, lum * 0.70, lum * 0.92), 0.35);
          col = mix(col, stormCol, uTribulationDarkness * 0.72);
        }
        float vigAmt = 0.2 + uTribulationDarkness * 0.2;
        col *= 1.0 - smoothstep(0.45, 0.95, dist) * vigAmt;
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  });
  // ShaderPass clones its uniforms; point the shared ones back at the live values.
  Object.assign(pass.uniforms, gradeUniforms, {
    uImpactPulse: sharedStyleUniforms.uImpactPulse,
    uTribulationDarkness: sharedStyleUniforms.uTribulationDarkness,
  });
  return pass;
}

/**
 * Light shafts: bright sky pixels are blurred away from the sun at quarter resolution, then added.
 * Uses one half-float, non-multisampled target like the rest of the chain (multisampled targets
 * plus bloom have produced black frames on some ANGLE/D3D11 drivers).
 */
export class GodRaysPass extends Pass {
  /** 0 disables the pass for the current zone and time of day. */
  strength = 0;
  readonly sunDirection = new THREE.Vector3(0, 1, 0);
  private readonly target: THREE.WebGLRenderTarget;
  private readonly blur: THREE.ShaderMaterial;
  private readonly composite: THREE.ShaderMaterial;
  private readonly quad = new FullScreenQuad();
  private readonly sun = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();

  constructor(private readonly camera: THREE.PerspectiveCamera, width: number, height: number) {
    super();
    this.needsSwap = false;
    this.target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.blur = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uSun: { value: new THREE.Vector2() }, uAspect: { value: 1 } },
      vertexShader: FULLSCREEN_VERTEX,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform vec2 uSun;
        uniform float uAspect;
        varying vec2 vUv;
        void main() {
          vec2 stepUv = (uSun - vUv) * 0.85 / 24.0;
          float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
          vec2 p = vUv + stepUv * jitter;
          vec3 sum = vec3(0.0);
          float decay = 1.0;
          for (int i = 0; i < 24; i++) {
            vec3 c = min(texture2D(tDiffuse, clamp(p, 0.001, 0.999)).rgb, vec3(4.0));
            float lum = dot(c, vec3(0.299, 0.587, 0.114));
            float near = 1.0 - smoothstep(0.05, 0.55, length((p - uSun) * vec2(uAspect, 1.0)));
            sum += c * smoothstep(0.55, 1.3, lum) * near * decay;
            decay *= 0.965;
            p += stepUv;
          }
          gl_FragColor = vec4(sum / 24.0, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });
    this.composite = new THREE.ShaderMaterial({
      uniforms: { tRays: { value: this.target.texture }, uStrength: { value: 0 } },
      vertexShader: FULLSCREEN_VERTEX,
      fragmentShader: /* glsl */ `
        uniform sampler2D tRays;
        uniform float uStrength;
        varying vec2 vUv;
        void main() { gl_FragColor = vec4(texture2D(tRays, vUv).rgb * uStrength, 1.0); }
      `,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.setSize(width, height);
  }

  override setSize(width: number, height: number): void {
    this.target.setSize(Math.max(1, Math.floor(width / 4)), Math.max(1, Math.floor(height / 4)));
    this.blur.uniforms.uAspect.value = width / Math.max(1, height);
  }

  override render(renderer: THREE.WebGLRenderer, _write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget): void {
    if (this.strength <= 0.01) return;
    this.camera.getWorldDirection(this.forward);
    const facing = this.forward.dot(this.sunDirection);
    if (facing < 0.15) return;
    this.sun.copy(this.sunDirection).multiplyScalar(1000).add(this.camera.position).project(this.camera);
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    this.blur.uniforms.tDiffuse.value = read.texture;
    this.blur.uniforms.uSun.value.set(this.sun.x * 0.5 + 0.5, this.sun.y * 0.5 + 0.5);
    this.quad.material = this.blur;
    renderer.setRenderTarget(this.target);
    this.quad.render(renderer);
    this.composite.uniforms.uStrength.value = this.strength * THREE.MathUtils.smoothstep(facing, 0.15, 0.6);
    this.quad.material = this.composite;
    renderer.setRenderTarget(read);
    this.quad.render(renderer);
    renderer.autoClear = autoClear;
  }

  override dispose(): void {
    this.target.dispose();
    this.blur.dispose();
    this.composite.dispose();
    this.quad.dispose();
  }
}

/** Ink edges for scenery on the ultra preset, read from the depth and normals the AO pass already made. */
export function createInkEdgePass(camera: THREE.PerspectiveCamera, depth: THREE.Texture, normals: THREE.Texture): ShaderPass {
  const pass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      tDepth: { value: null },
      tNormal: { value: null },
      uTexel: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
      uNear: { value: camera.near },
      uFar: { value: camera.far },
    },
    vertexShader: FULLSCREEN_VERTEX,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform sampler2D tDepth;
      uniform sampler2D tNormal;
      uniform vec2 uTexel;
      uniform float uNear;
      uniform float uFar;
      varying vec2 vUv;
      float viewZ(vec2 uv) {
        float d = texture2D(tDepth, uv).x;
        return (uNear * uFar) / (uFar - d * (uFar - uNear));
      }
      void main() {
        vec4 base = texture2D(tDiffuse, vUv);
        float z = viewZ(vUv);
        vec2 dx = vec2(uTexel.x, 0.0);
        vec2 dy = vec2(0.0, uTexel.y);
        // Second derivative: flat ground seen at a grazing angle has none, silhouettes do.
        float lap = abs(viewZ(vUv + dx) + viewZ(vUv - dx) - 2.0 * z) + abs(viewZ(vUv + dy) + viewZ(vUv - dy) - 2.0 * z);
        float edgeZ = smoothstep(0.04, 0.12, lap / z);
        vec3 n = texture2D(tNormal, vUv).rgb;
        float edgeN = smoothstep(0.35, 0.8, distance(n, texture2D(tNormal, vUv + dx).rgb) + distance(n, texture2D(tNormal, vUv + dy).rgb));
        float edge = max(edgeZ, edgeN * 0.5) * (1.0 - smoothstep(35.0, 130.0, z));
        gl_FragColor = vec4(mix(base.rgb, base.rgb * vec3(0.30, 0.28, 0.34), edge * 0.6), base.a);
      }
    `,
  });
  pass.uniforms.tDepth.value = depth;
  pass.uniforms.tNormal.value = normals;
  return pass;
}
