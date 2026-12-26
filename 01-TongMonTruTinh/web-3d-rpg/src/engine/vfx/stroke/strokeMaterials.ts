import * as THREE from 'three';
import { makePalette, paletteFor } from './palette';
import { ATLAS_GRID, CELL_SIZE, strokeTextures } from './strokeAtlas';

/** Corners of a lightning line; the mesh has two steps between corners. */
export const LINK_BENDS = 12;

/**
 * Flat three-tone shading shared by every stroke. `d` is 0 at the edge and 1 in the middle.
 * Output is premultiplied: only the core adds light, the rest covers what is behind it, which
 * keeps the colour on bright backgrounds.
 */
export const TONE_GLSL = /* glsl */ `
  vec4 inkTone(float d, vec3 core, vec3 body, vec3 rim, float rimAt, float coreAt, float glow) {
    float aa = clamp(fwidth(d) * 0.9, 0.004, 0.25);
    float alpha = smoothstep(0.0, aa, d);
    float b = smoothstep(rimAt - aa, rimAt + aa, d);
    float c = smoothstep(coreAt - aa, coreAt + aa, d) * glow;
    vec3 col = mix(rim, body * 1.35, b);
    col = mix(col, core * 1.5, c);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return vec4(gl_FragColor.rgb * alpha, alpha * (1.0 - 0.45 * c));
  }
`;

/** Distance from the camera to the hero; set once per frame. */
export const viewDistance: THREE.IUniform<number> = { value: 0 };

/** Scale of a shape by its depth: small between the camera and the hero, so that it does not hide the fight. */
export const NEAR_GLSL = /* glsl */ `
  uniform float uViewDistance;
  float nearScale(float depth, float least) {
    return mix(least, 1.0, smoothstep(0.35, 0.85, depth / max(uViewDistance, 0.01)));
  }
`;

export function strokeMaterial(name: string, uniforms: Record<string, THREE.IUniform>, vertexShader: string, fragmentShader: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name,
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
}

export function paletteUniforms(): Record<string, THREE.IUniform> {
  const p = paletteFor(0xffffff);
  return {
    uNoise: { value: strokeTextures().noise },
    uViewDistance: viewDistance,
    uCore: { value: p.core.clone() },
    uBody: { value: p.body.clone() },
    uRim: { value: p.rim.clone() },
    uGlow: { value: 1 },
    uSeed: { value: 0 },
  };
}

export function setStrokeColor(mat: THREE.ShaderMaterial, color: number | THREE.Color, glow = 1): void {
  const p = typeof color === 'number' ? paletteFor(color) : makePalette(color);
  mat.uniforms.uCore.value.copy(p.core);
  mat.uniforms.uBody.value.copy(p.body);
  mat.uniforms.uRim.value.copy(p.rim);
  mat.uniforms.uGlow.value = glow;
}

export const SURFACE_FRAGMENT_HEAD = /* glsl */ `
  uniform sampler2D uNoise;
  uniform vec3 uCore;
  uniform vec3 uBody;
  uniform vec3 uRim;
  uniform float uGlow;
  uniform float uSeed;
  varying vec2 vUv;
  ${TONE_GLSL}
`;

const PLAIN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** Strokes on the ground are pulled towards the camera, so small bumps of the floor do not hide them. */
export const GROUND_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    view.xyz *= 0.93;
    gl_Position = projectionMatrix * view;
  }
`;

/**
 * Crescent left by a blade. The mesh lies in the local XZ plane; angle 0 points forward (+Z) and
 * positive angles go to the wielder's left (+X). uv.x runs along the swing, uv.y from hilt to tip.
 */
export function createArcMaterial(): THREE.ShaderMaterial {
  return strokeMaterial(
    'StrokeArc',
    {
      ...paletteUniforms(),
      uFrom: { value: -1 },
      uTo: { value: 1 },
      uRadius: { value: 2.5 },
      uInner: { value: 0.4 },
      uFloor: { value: 0 },
      uHead: { value: 1 },
      uTail: { value: 0 },
      uErode: { value: 0 },
      uDry: { value: 0 },
    },
    /* glsl */ `
      uniform float uFrom;
      uniform float uTo;
      uniform float uRadius;
      uniform float uInner;
      uniform float uFloor;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float a = mix(uFrom, uTo, uv.x);
        float belly = pow(sin(3.14159 * pow(uv.x, 0.85)), 1.15);
        float r = uRadius * mix(1.0, uInner + (1.0 - uInner) * uv.y, belly);
        vec4 world = modelMatrix * vec4(sin(a) * r, 0.0, cos(a) * r, 1.0);
        world.y = max(world.y, uFloor); // A tilted cut skims the ground instead of sinking in.
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    /* glsl */ `
      ${SURFACE_FRAGMENT_HEAD}
      uniform float uHead;
      uniform float uTail;
      uniform float uErode;
      uniform float uDry;
      void main() {
        float u = vUv.x;
        float v = vUv.y;
        float front = clamp((uHead - u) / 0.05, 0.0, 1.0);
        float back = clamp((u - uTail - abs(v - 0.8) * 0.3) / 0.3, 0.0, 1.0);
        float across = min(v * 1.15, (1.0 - v) * 7.0);
        // Bristle lines along the swing, denser towards the hilt.
        float bristle = texture2D(uNoise, vec2(u * 0.35 + uSeed, v * 1.7 + uSeed)).r;
        float grain = texture2D(uNoise, vec2(u * 1.3 - uSeed, v * 3.1)).r;
        float wear = (bristle * 0.75 + grain * 0.25);
        float d = across * front * sqrt(back) - wear * (uErode + uDry * (1.15 - v) + (1.0 - back) * 0.55);
        if (d <= 0.0) discard;
        // Thins out towards the hilt, so fighters stay visible through a wide cut.
        gl_FragColor = inkTone(d, uCore, uBody, uRim, 0.06, 0.7, uGlow) * mix(0.28, 1.0, smoothstep(0.05, 0.7, v));
      }
    `
  );
}

/** Ring that runs outwards over the ground. uv.x is the angle (0..1), uv.y the radius (0..1). */
export function createRingMaterial(): THREE.ShaderMaterial {
  return strokeMaterial(
    'StrokeRing',
    { ...paletteUniforms(), uFront: { value: 0.5 }, uWidth: { value: 0.2 }, uErode: { value: 0 } },
    GROUND_VERTEX,
    /* glsl */ `
      ${SURFACE_FRAGMENT_HEAD}
      uniform float uFront;
      uniform float uWidth;
      uniform float uErode;
      void main() {
        float wobble = texture2D(uNoise, vec2(vUv.x * 2.0 + uSeed, uSeed)).r - 0.5;
        float x = (uFront + wobble * 0.07 - vUv.y) / uWidth;
        // Steep in front, long brush tail behind.
        float body = x < 0.0 ? 1.0 + x * 5.0 : 1.0 - x;
        float wear = texture2D(uNoise, vec2(vUv.x * 7.0 + uSeed, vUv.y * 0.8 - uFront * 0.4)).r;
        float d = min(body, (1.0 - vUv.y) * 14.0) - wear * (uErode + max(0.0, x) * 0.75);
        if (d <= 0.0) discard;
        gl_FragColor = inkTone(d, uCore, uBody, uRim, 0.12, 0.66, uGlow);
      }
    `
  );
}

/** Cut or crack along the ground. uv.x runs forward, uv.y across. */
export function createStripMaterial(): THREE.ShaderMaterial {
  return strokeMaterial(
    'StrokeStrip',
    { ...paletteUniforms(), uHead: { value: 1 }, uErode: { value: 0 }, uLength: { value: 8 }, uJagged: { value: 1 } },
    GROUND_VERTEX,
    /* glsl */ `
      ${SURFACE_FRAGMENT_HEAD}
      uniform float uHead;
      uniform float uErode;
      uniform float uLength;
      uniform float uJagged;
      void main() {
        float along = vUv.x * uLength;
        float bend = (texture2D(uNoise, vec2(along * 0.11 + uSeed, uSeed)).r - 0.5) * 0.7 * uJagged;
        float y = abs(vUv.y * 2.0 - 1.0 + bend);
        float bite = texture2D(uNoise, vec2(along * 0.24 + uSeed, vUv.y * 0.35 + uSeed)).r;
        float ends = min(clamp(vUv.x * 9.0, 0.0, 1.0), clamp((uHead - vUv.x) * 5.0, 0.0, 1.0));
        float width = (0.34 + 0.5 * bite * uJagged + 0.3 * (1.0 - uJagged)) * ends;
        float wear = texture2D(uNoise, vec2(along * 0.09 - uSeed, vUv.y * 1.9)).r;
        float d = (width - y) / 0.6 - wear * uErode;
        if (d <= 0.0) discard;
        gl_FragColor = inkTone(d, uCore, uBody, uRim, 0.16, 0.62, uGlow);
      }
    `
  );
}

/** Ribbon that follows the blade. uv.x is the age (0 newest, 1 gone), uv.y runs from hilt to tip. */
export function createRibbonMaterial(): THREE.ShaderMaterial {
  return strokeMaterial(
    'StrokeRibbon',
    { ...paletteUniforms(), uStrength: { value: 0 } },
    PLAIN_VERTEX,
    /* glsl */ `
      ${SURFACE_FRAGMENT_HEAD}
      uniform float uStrength;
      void main() {
        float v = vUv.y;
        float across = min(v * 1.1, (1.0 - v) * 8.0);
        float wear = texture2D(uNoise, vec2(vUv.x * 0.4 + uSeed, v * 1.8)).r;
        float d = across * (1.0 - vUv.x) - wear * (vUv.x * 0.8 + (1.0 - uStrength) * 1.2);
        if (d <= 0.0) discard;
        gl_FragColor = inkTone(d, uCore, uBody, uRim, 0.05, 0.6, uGlow);
      }
    `
  );
}

/**
 * Line between two points that always faces the camera. uv.x runs from start to end. The bends sit in
 * the vertices, so lightning keeps its sharp corners.
 */
export function createLinkMaterial(): THREE.ShaderMaterial {
  return strokeMaterial(
    'StrokeLink',
    {
      ...paletteUniforms(),
      uA: { value: new THREE.Vector3() },
      uB: { value: new THREE.Vector3(0, 1, 0) },
      uWidth: { value: 0.2 },
      uTaper: { value: new THREE.Vector2(1, 0.3) },
      uJag: { value: 0 },
      uWave: { value: 0 },
      uTurns: { value: 2 },
      uBow: { value: 0 },
      uHead: { value: 1 },
      uTail: { value: 0 },
      uErode: { value: 0 },
    },
    /* glsl */ `
      uniform vec3 uA;
      uniform vec3 uB;
      uniform float uWidth;
      uniform vec2 uTaper;
      uniform float uJag;
      uniform float uWave;
      uniform float uTurns;
      uniform float uBow;
      uniform float uSeed;
      varying vec2 vUv;
      ${NEAR_GLSL}
      float rnd(float n) { return fract(sin(n * 91.7 + uSeed * 57.3) * 4375.85) * 2.0 - 1.0; }
      vec3 point(float u, vec3 s1, vec3 s2) {
        float free = min(1.0, min(u, 1.0 - u) * 7.0); // The ends stay where they are.
        float k = u * ${LINK_BENDS}.0;
        float i = floor(k);
        float f = fract(k);
        float a = u * 6.2832 * uTurns + uSeed * 6.2832;
        vec3 p = mix(uA, uB, u);
        p.y += uBow * 4.0 * u * (1.0 - u);
        p += s1 * free * (uJag * mix(rnd(i), rnd(i + 1.0), f) + uWave * sin(a));
        return p + s2 * free * (uJag * mix(rnd(i + 40.0), rnd(i + 41.0), f) + uWave * cos(a));
      }
      void main() {
        vUv = uv;
        vec3 along = normalize(uB - uA + vec3(0.0, 1e-4, 0.0));
        vec3 s1 = normalize(cross(along, abs(along.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
        vec3 s2 = cross(along, s1);
        vec3 p = point(uv.x, s1, s2);
        vec4 view = viewMatrix * vec4(p, 1.0);
        vec3 next = (viewMatrix * vec4(point(uv.x + 0.03, s1, s2), 1.0)).xyz;
        vec3 last = (viewMatrix * vec4(point(uv.x - 0.03, s1, s2), 1.0)).xyz;
        vec3 side = normalize(cross(next - last, view.xyz) + vec3(1e-5, 0.0, 0.0));
        view.xyz += side * (uv.y * 2.0 - 1.0) * uWidth * mix(uTaper.x, uTaper.y, uv.x) * nearScale(-view.z, 0.15);
        view.z += 0.12;
        gl_Position = projectionMatrix * view;
      }
    `,
    /* glsl */ `
      ${SURFACE_FRAGMENT_HEAD}
      uniform float uHead;
      uniform float uTail;
      uniform float uErode;
      void main() {
        float ends = min(clamp((uHead - vUv.x) * 12.0, 0.0, 1.0), clamp((vUv.x - uTail) * 8.0, 0.0, 1.0));
        float wear = texture2D(uNoise, vec2(vUv.x * 0.9 + uSeed, vUv.y * 0.8 + uSeed)).r;
        float d = (1.0 - abs(vUv.y * 2.0 - 1.0)) * ends - wear * uErode;
        if (d <= 0.0) discard;
        gl_FragColor = inkTone(d, uCore, uBody, uRim, 0.3, 0.62, uGlow);
      }
    `
  );
}

/** All particles in one draw. The motion runs in the vertex shader, see `ParticlePool`. */
export function createParticleMaterial(): THREE.ShaderMaterial {
  const { atlas, noise } = strokeTextures();
  return strokeMaterial(
    'StrokeParticles',
    { uAtlas: { value: atlas }, uNoise: { value: noise }, uTime: { value: 0 }, uViewDistance: viewDistance },
    /* glsl */ `
      attribute vec4 iPosBirth;
      attribute vec4 iVelLife;
      attribute vec4 iShape;  // size, gravity, drag, cell
      attribute vec4 iPose;   // angle, spin, stretch (-1: flat on the plane whose normal is the velocity), growth
      attribute vec4 iColor;  // body colour, glow
      attribute vec4 iExtra;  // sway, age at which it starts to dissolve, floor height, softness of the rim
      uniform float uTime;
      varying vec2 vCorner;
      varying vec2 vAtlasUv;
      varying vec3 vBody;
      varying vec3 vLook;     // glow, dissolve, softness
      ${NEAR_GLSL}

      void main() {
        float t = uTime - iPosBirth.w;
        float age = t / iVelLife.w;
        if (age < 0.0 || age >= 1.0) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }
        float size = iShape.x * min(1.0, 0.35 + t * 14.0) * mix(1.0, iPose.w, age);
        float angle = iPose.x + iPose.y * t;
        vec2 corner = position.xy;
        vec4 view;
        if (iPose.z < -0.5) {
          vec3 n = normalize(iVelLife.xyz);
          vec3 side = normalize(abs(n.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : cross(vec3(0.0, 1.0, 0.0), n));
          vec3 up = cross(n, side);
          vec2 q = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * corner * size;
          view = viewMatrix * vec4(iPosBirth.xyz + side * q.x + up * q.y, 1.0);
          view.xyz *= 0.95; // In front of the bumps of the ground it lies on.
        } else {
          float k = iShape.z;
          float decay = exp(-k * t);
          float travel = k > 0.001 ? (1.0 - decay) / k : t;
          vec3 p = iPosBirth.xyz + iVelLife.xyz * travel;
          p.y -= 0.5 * iShape.y * t * t;
          p.x += iExtra.x * sin(t * 5.0 + iPose.x * 3.0) * min(1.0, t * 3.0);
          p.z += iExtra.x * cos(t * 4.2 + iPose.x * 5.0) * min(1.0, t * 3.0);
          float rest = iExtra.z + size * 0.35;
          bool landed = p.y < rest;
          p.y = max(p.y, rest);
          view = viewMatrix * vec4(p, 1.0);
          vec2 axis = vec2(cos(angle), sin(angle));
          float longer = 1.0;
          if (iPose.z > 0.001 && !landed) {
            vec3 v = iVelLife.xyz * decay;
            v.y -= iShape.y * t;
            vec3 vv = (viewMatrix * vec4(v, 0.0)).xyz;
            float len = length(vv.xy);
            if (len > 0.01) axis = vv.xy / len;
            longer += iPose.z * len;
          }
          size *= nearScale(-view.z, 0.3);
          vec2 q = corner * vec2(size * longer, size);
          view.xy += axis * q.x + vec2(-axis.y, axis.x) * q.y;
          view.z += size * 0.4; // Keeps the sprite from cutting into the body it hits.
        }
        gl_Position = projectionMatrix * view;
        vCorner = corner;
        float cell = iShape.w;
        vec2 cellPos = vec2(mod(cell, ${ATLAS_GRID}.0), floor(cell / ${ATLAS_GRID}.0));
        vAtlasUv = (cellPos + clamp(corner * 0.5 + 0.5, ${(1 / CELL_SIZE).toFixed(5)}, ${(1 - 1 / CELL_SIZE).toFixed(5)})) / ${ATLAS_GRID}.0;
        vBody = iColor.rgb;
        vLook = vec3(iColor.w, clamp((age - iExtra.y) / max(0.01, 1.0 - iExtra.y), 0.0, 1.0), iExtra.w);
      }
    `,
    /* glsl */ `
      uniform sampler2D uAtlas;
      uniform sampler2D uNoise;
      varying vec2 vCorner;
      varying vec2 vAtlasUv;
      varying vec3 vBody;
      varying vec3 vLook;
      ${TONE_GLSL}
      void main() {
        float d = (texture2D(uAtlas, vAtlasUv).r * 255.0 - 64.0) / 191.0;
        float wear = texture2D(uNoise, vCorner * 0.31 + vBody.xy).r;
        d -= vLook.y * (0.35 + wear * 1.1);
        if (d <= 0.0) discard;
        vec3 core = mix(vBody, vec3(1.0), 0.82);
        vec3 rim = vBody * vec3(0.26, 0.2, 0.36) + vec3(0.004, 0.003, 0.012);
        rim = mix(rim, vBody * 0.62, vLook.z);
        gl_FragColor = inkTone(d, core, vBody, rim, 0.16, 0.6, vLook.x);
      }
    `
  );
}
