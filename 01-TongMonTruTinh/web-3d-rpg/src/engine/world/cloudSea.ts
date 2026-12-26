import * as THREE from 'three';
import type { ZonePalette } from '../../data/zones/palettes';
import { sharedStyleUniforms } from '../stylizedShaders';

export interface CloudPuff {
  x: number;
  y: number;
  z: number;
  size: number;
}

export interface CloudSea {
  mesh: THREE.Mesh;
  /** Shifts the whole bank; the horizon clouds travel with the player. */
  offset: THREE.Vector2;
  setLight: (sun: THREE.Color, level: number, haze: THREE.Color) => void;
  dispose: () => void;
}

/** Camera-facing cloud banks around the outer rim and under the sky islands. One instanced draw call. */
export function createCloudSea(puffs: readonly CloudPuff[], palette: ZonePalette['cloudSea']): CloudSea {
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index;
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('uv', quad.attributes.uv);
  const data = new Float32Array(puffs.length * 4);
  puffs.forEach((p, i) => data.set([p.x, p.y, p.z, p.size], i * 4));
  geo.setAttribute('aPuff', new THREE.InstancedBufferAttribute(data, 4));
  geo.instanceCount = puffs.length;

  const uniforms = {
    uTime: sharedStyleUniforms.uTime,
    uOffset: { value: new THREE.Vector2() },
    uLight: { value: new THREE.Color(palette.color) },
    uShade: { value: new THREE.Color(palette.shade) },
    uHaze: { value: new THREE.Color(palette.color) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec4 aPuff;
      uniform float uTime;
      uniform vec2 uOffset;
      varying vec2 vUv;
      varying float vSeed;
      varying float vFade;
      void main() {
        vUv = uv;
        vSeed = fract(aPuff.x * 0.137 + aPuff.z * 0.071);
        vec3 centre = aPuff.xyz + vec3(uOffset.x, 0.0, uOffset.y);
        centre.x += sin(uTime * 0.02 + vSeed * 6.28) * 18.0;
        vec4 mv = viewMatrix * vec4(centre, 1.0);
        float d = -mv.z;
        // Never fill the screen when the camera flies into a cloud.
        vFade = smoothstep(40.0, 150.0, d);
        mv.xy += position.xy * vec2(aPuff.w, aPuff.w * 0.42);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uLight;
      uniform vec3 uShade;
      uniform vec3 uHaze;
      varying vec2 vUv;
      varying float vSeed;
      varying float vFade;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        vec2 q = vUv * vec2(5.0, 2.6) + vSeed * 40.0 + vec2(uTime * 0.012, 0.0);
        float noise = n(q) * 0.55 + n(q * 2.1) * 0.3 + n(q * 4.3) * 0.15;
        float body = 1.0 - length(p * vec2(1.0, p.y < 0.0 ? 1.0 : 1.15));
        float a = smoothstep(0.0, 0.55, body + (noise - 0.5) * 0.95) * smoothstep(0.0, 0.2, body);
        if (a < 0.01) discard;
        vec3 col = mix(uShade, uLight, smoothstep(-0.5, 0.6, p.y + (noise - 0.5) * 1.3));
        gl_FragColor = vec4(mix(col, uHaze, 0.35), a * vFade * 0.86);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'CloudSea';
  mesh.frustumCulled = false;
  const light = new THREE.Color(palette.color);
  const shade = new THREE.Color(palette.shade);
  return {
    mesh,
    offset: uniforms.uOffset.value,
    setLight: (sun, level, haze) => {
      uniforms.uLight.value.copy(light).multiply(sun).multiplyScalar(level);
      uniforms.uShade.value.copy(shade).multiplyScalar(level * 0.9);
      uniforms.uHaze.value.copy(haze);
    },
    dispose: () => {
      geo.dispose();
      quad.dispose();
      mat.dispose();
    },
  };
}
