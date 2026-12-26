import * as THREE from 'three';
import { ATLAS_GRID, CELL_SIZE, strokeTextures } from './strokeAtlas';
import { GROUND_VERTEX, NEAR_GLSL, paletteUniforms, strokeMaterial, SURFACE_FRAGMENT_HEAD } from './strokeMaterials';

const ATLAS_GLSL = /* glsl */ `
  uniform sampler2D uAtlas;
  /** Depth inside a drawing: 0 at its edge, 1 in its brightest part. */
  float drawing(float cell, vec2 corner) {
    vec2 cellPos = vec2(mod(cell, ${ATLAS_GRID}.0), floor(cell / ${ATLAS_GRID}.0));
    vec2 inCell = clamp(corner * 0.5 + 0.5, ${(1 / CELL_SIZE).toFixed(5)}, ${(1 - 1 / CELL_SIZE).toFixed(5)});
    return (texture2D(uAtlas, (cellPos + inCell) / ${ATLAS_GRID}.0).r * 255.0 - 64.0) / 191.0;
  }
`;

const atlasUniforms = (): Record<string, THREE.IUniform> => ({ ...paletteUniforms(), uAtlas: { value: strokeTextures().atlas }, uCell: { value: 0 } });

/** A large drawing that faces the camera: phoenix, butterfly, moon, imperial seal. Wings can beat. */
export function createFigureMaterial(): THREE.ShaderMaterial {
  return strokeMaterial(
    'StrokeFigure',
    {
      ...atlasUniforms(),
      uAt: { value: new THREE.Vector3() },
      uSize: { value: new THREE.Vector2(1, 1) },
      uAngle: { value: 0 },
      uBeat: { value: 0 },
      uReveal: { value: 1 },
      uErode: { value: 0 },
    },
    /* glsl */ `
      uniform vec3 uAt;
      uniform vec2 uSize;
      uniform float uAngle;
      uniform float uBeat;  // -1 wings down, 1 wings up
      varying vec2 vUv;
      ${NEAR_GLSL}
      void main() {
        vUv = uv;
        vec2 q = uv * 2.0 - 1.0;
        float out1 = abs(q.x);
        q.y += uBeat * 0.3 * out1 * out1;
        q.x *= 1.0 - 0.16 * abs(uBeat) * out1;
        q *= uSize;
        float c = cos(uAngle);
        float s = sin(uAngle);
        vec4 view = viewMatrix * vec4(uAt, 1.0);
        view.xy += vec2(c * q.x - s * q.y, s * q.x + c * q.y) * nearScale(-view.z, 0.2);
        gl_Position = projectionMatrix * view;
      }
    `,
    /* glsl */ `
      ${SURFACE_FRAGMENT_HEAD}
      ${ATLAS_GLSL}
      uniform float uCell;
      uniform float uReveal;
      uniform float uErode;
      void main() {
        float d = drawing(uCell, vUv * 2.0 - 1.0);
        float wear = texture2D(uNoise, vUv * 0.55 + uSeed).r;
        // Grows out of its own ink from the bottom up.
        d -= max(0.0, vUv.y - uReveal * 1.35 + wear * 0.35) * 4.0;
        d -= uErode * (0.2 + wear * 1.3);
        if (d <= 0.0) discard;
        gl_FragColor = inkTone(d, uCore, uBody, uRim, 0.16, 0.6, uGlow);
      }
    `
  );
}

/** Steps along the body of a serpent; one more quad carries its head. */
export const SERPENT_STEPS = 56;

export function serpentGeometry(): THREE.BufferGeometry {
  const uv: number[] = [];
  const part: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= SERPENT_STEPS; i++) {
    for (let j = 0; j <= 1; j++) {
      uv.push(i / SERPENT_STEPS, j);
      part.push(0);
    }
    if (i < SERPENT_STEPS) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 2, i * 2 + 3, i * 2 + 1);
  }
  const head = uv.length / 2;
  uv.push(0, 0, 1, 0, 1, 1, 0, 1);
  part.push(1, 1, 1, 1);
  index.push(head, head + 1, head + 2, head, head + 2, head + 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((uv.length / 2) * 3), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('part', new THREE.Float32BufferAttribute(part, 1));
  geo.setIndex(index);
  return geo;
}

/**
 * Long body on a winding path around a point: a dragon with fins, scales and a head, or a plain
 * tail or ribbon. The path runs from (uR.x, uH.x) to (uR.y, uH.y) while it turns `uTurns` times.
 */
export function createSerpentMaterial(): THREE.ShaderMaterial {
  return strokeMaterial(
    'StrokeSerpent',
    {
      ...atlasUniforms(),
      uAt: { value: new THREE.Vector3() },
      uR: { value: new THREE.Vector2(1, 4) },
      uH: { value: new THREE.Vector2(0, 5) },
      uTurns: { value: 1 },
      uPhase: { value: 0 },
      uFront: { value: 0 },
      uLength: { value: 0.8 },
      uWidth: { value: 0.4 },
      uWave: { value: 0.2 },
      uTime: { value: 0 },
      uDragon: { value: 1 },
      uTip: { value: 0.3 },
      uErode: { value: 0 },
    },
    /* glsl */ `
      attribute float part;
      uniform vec3 uAt;
      uniform vec2 uR;
      uniform vec2 uH;
      uniform float uTurns;
      uniform float uPhase;
      uniform float uFront;
      uniform float uLength;
      uniform float uWidth;
      uniform float uWave;
      uniform float uTime;
      uniform float uDragon;
      varying vec2 vUv;
      varying float vPart;
      varying float vAlong;
      ${NEAR_GLSL}
      vec3 path(float q) {
        float a = uPhase + q * uTurns * 6.2832;
        float r = mix(uR.x, uR.y, q);
        float sway = uWave * sin(q * 15.0 - uTime * 7.0) * smoothstep(0.0, 0.25, q);
        return uAt + vec3(sin(a) * (r + sway * 0.5), mix(uH.x, uH.y, q) + sway, cos(a) * (r + sway * 0.5));
      }
      void main() {
        vUv = uv;
        vPart = part;
        float s = part > 0.5 ? 0.0 : uv.x;
        float q = uFront - s * uLength;
        vAlong = q;
        vec4 view = viewMatrix * vec4(path(q), 1.0);
        vec3 ahead = (viewMatrix * vec4(path(q + 0.02), 1.0)).xyz;
        vec3 behind = (viewMatrix * vec4(path(q - 0.02), 1.0)).xyz;
        vec2 dir = ahead.xy - behind.xy;
        dir /= max(length(dir), 1e-4);
        vec2 up = vec2(-dir.y, dir.x);
        if (up.y < 0.0) up = -up; // Fins and horns stay on top.
        if (part > 0.5) {
          if (uDragon < 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float size = uWidth * 2.7 * nearScale(-view.z, 0.3);
          view.xy += dir * ((uv.x * 2.0 - 1.0) * size + size * 0.45) + up * ((uv.y * 2.0 - 1.0) * size);
          view.z += uWidth * 1.2;
        } else {
          float w = uDragon > 0.5
            ? pow(max(0.0, 1.0 - s), 0.55) * (0.78 + 0.22 * min(1.0, s * 6.0))
            : pow(sin(3.1416 * pow(min(1.0, s * 0.98 + 0.01), 0.62)), 0.8) + 0.02;
          view.xy += up * (uv.y * 2.0 - 1.0) * uWidth * 1.35 * w * nearScale(-view.z, 0.3);
        }
        gl_Position = projectionMatrix * view;
      }
    `,
    /* glsl */ `
      ${SURFACE_FRAGMENT_HEAD}
      ${ATLAS_GLSL}
      varying float vPart;
      varying float vAlong;
      uniform float uCell;
      uniform float uDragon;
      uniform float uTip;
      uniform float uErode;
      void main() {
        float d;
        if (vPart > 0.5) {
          d = drawing(uCell, vUv * 2.0 - 1.0);
        } else {
          float y = vUv.y * 2.0 - 1.0;
          if (uDragon > 0.5) {
            float fin = fract(vUv.x * 26.0);
            float top = 0.62 + 0.38 * (1.0 - fin);
            float edge = (y > 0.0 ? top : 0.7) - abs(y);
            d = min(0.42, edge * 2.2);
            float row = floor((y + 1.0) * 3.5);
            vec2 scale = vec2(fract(vUv.x * 44.0 + mod(row, 2.0) * 0.5) - 0.5, fract((y + 1.0) * 3.5) - 0.5);
            float arc = abs(length(scale * vec2(1.0, 0.9)) - 0.42);
            if (y > -0.2 && y < 0.6 && scale.x > 0.0) d = min(d, 0.06 + arc * 4.0);
            if (y > 0.6) d = min(d, 0.1 + (y - 0.6) * 3.0);
            // Pale belly.
            d = max(d, min(1.0, (0.13 - abs(y + 0.42)) * 9.0) * step(0.1, edge));
          } else {
            d = min(0.42, (1.0 - abs(y)) * 1.6);
            float bristle = texture2D(uNoise, vec2(vUv.x * 0.7 + uSeed, y * 1.4)).r;
            d = min(d, 0.08 + abs(bristle - 0.5) * 3.2);
            // Bright tip and a light along the middle.
            d = max(d, min(1.0, (uTip - vUv.x + (bristle - 0.5) * 0.2) * 5.0) * smoothstep(1.0, 0.75, abs(y)));
            d = max(d, 0.95 - abs(y + 0.15) * 7.0 - vUv.x * 0.5);
          }
        }
        float wear = texture2D(uNoise, vec2(vUv.x * 1.4 + uSeed, vUv.y * 0.7)).r;
        d -= smoothstep(0.02, -0.03, vAlong) * 2.0; // Not out of the ground yet.
        d -= uErode * (0.2 + wear * 1.4);
        if (d <= 0.0) discard;
        gl_FragColor = inkTone(d, uCore, uBody, uRim, 0.16, 0.6, uGlow);
      }
    `
  );
}

/** A drawing that lies on the terrain. */
export function createSignMaterial(): THREE.ShaderMaterial {
  return strokeMaterial(
    'StrokeSign',
    { ...atlasUniforms(), uAngle: { value: 0 }, uReveal: { value: 1 }, uErode: { value: 0 }, uOpacity: { value: 1 }, uClear: { value: 0 } },
    GROUND_VERTEX,
    /* glsl */ `
      ${SURFACE_FRAGMENT_HEAD}
      ${ATLAS_GLSL}
      uniform float uCell;
      uniform float uAngle;
      uniform float uReveal;
      uniform float uErode;
      uniform float uOpacity;
      uniform float uClear; // How much of its solid parts has cleared, so that only the lines stay.
      void main() {
        vec2 q = vUv * 2.0 - 1.0;
        float r = length(q);
        float d = drawing(uCell, mat2(cos(uAngle), sin(uAngle), -sin(uAngle), cos(uAngle)) * q);
        float wear = texture2D(uNoise, vUv * 1.1 + uSeed).r;
        d -= max(0.0, r - uReveal * 1.5 + wear * 0.3) * 4.0;
        d -= uErode * (0.2 + wear * 1.3);
        if (r > 1.0 || d <= 0.0) discard;
        float solid = smoothstep(0.2, 0.34, d);
        gl_FragColor = inkTone(d, uCore, uBody, uRim, 0.16, 0.6, uGlow) * uOpacity * (1.0 - uClear * solid);
      }
    `
  );
}

/**
 * Area on the ground that is about to be hit, or that hurts. `vPos` is in metres, so the pattern has
 * the same size on every area. Dodge areas have diagonal stripes, block areas have dots.
 */
export function createWarningMaterial(): THREE.ShaderMaterial {
  const mat = strokeMaterial(
    'StrokeWarning',
    {
      uNoise: { value: strokeTextures().noise },
      uColor: { value: new THREE.Color(1, 0, 0) },
      /** 0 circle, 1 cone, 2 lane, 3 hurting ground */
      uKind: { value: 0 },
      /** Circle: radius. Cone: radius, angle. Lane: length, width. */
      uSize: { value: new THREE.Vector2(3, 1) },
      uFill: { value: 0 },
      uStripes: { value: 1 },
      uFade: { value: 1 },
      uFlash: { value: 0 },
      uTime: { value: 0 },
    },
    /* glsl */ `
      varying vec2 vUv;
      varying vec2 vPos;
      void main() {
        vUv = uv;
        vPos = position.xz;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        view.xyz *= 0.93;
        gl_Position = projectionMatrix * view;
      }
    `,
    /* glsl */ `
      uniform sampler2D uNoise;
      uniform vec3 uColor;
      uniform float uKind;
      uniform vec2 uSize;
      uniform float uFill;
      uniform float uStripes;
      uniform float uFade;
      uniform float uFlash;
      uniform float uTime;
      varying vec2 vUv;
      varying vec2 vPos;
      void main() {
        // uv.y runs outwards or forwards, uv.x around or across.
        float along = vUv.y * uSize.x;
        float edge = uSize.x - along;
        if (uKind > 2.5) {
          vec2 dir = vPos / max(0.05, length(vPos));
          edge -= 0.12 * uSize.x * texture2D(uNoise, dir * 0.23 + uTime * 0.012).r;
        } else if (uKind > 1.5) edge = min(min(edge, along), min(vUv.x, 1.0 - vUv.x) * uSize.y);
        else if (uKind > 0.5) edge = min(edge, along * sin(min(1.5, min(vUv.x, 1.0 - vUv.x) * uSize.y)));
        if (edge <= 0.0) discard;
        float aa = fwidth(along) + fwidth(edge);
        float line = 1.0 - smoothstep(0.15, 0.15 + aa, edge);
        float ink = 1.0 - smoothstep(0.05, 0.05 + aa * 0.5, edge) + (1.0 - smoothstep(0.02, 0.02 + aa, abs(edge - 0.2)));
        vec3 col = uColor;
        float alpha;
        if (uKind > 2.5) {
          vec2 flow = vPos * 0.16;
          float a = texture2D(uNoise, flow + vec2(uTime * 0.03, uTime * 0.021)).r;
          float b = texture2D(uNoise, flow * 1.7 - vec2(uTime * 0.026, -uTime * 0.034)).r;
          float veins = 1.0 - smoothstep(0.02, 0.06, abs(a - b));
          float depth = smoothstep(0.42, 0.6, a);
          col = mix(uColor * 0.32, uColor * 0.8, depth);
          col = mix(col, uColor * 1.5 + 0.12, max(veins * 0.8, line));
          alpha = mix(0.62, 0.95, max(veins, line));
        } else {
          float done = step(vUv.y, uFill);
          float front = 1.0 - smoothstep(0.1, 0.1 + aa, abs(along - uFill * uSize.x));
          float stripes = smoothstep(0.42, 0.5, abs(fract((vPos.x + vPos.y) * 0.75) - 0.5) * 2.0);
          vec2 cell = fract(vPos * 1.15) - 0.5;
          float dots = 1.0 - smoothstep(0.16, 0.2, length(cell));
          float pattern = uStripes > 0.5 ? stripes : dots;
          alpha = mix(0.16 + 0.12 * pattern, 0.34 + 0.28 * pattern, done);
          col = mix(uColor, vec3(1.0), 0.75 * max(front, uFlash * 0.6));
          col = mix(col, uColor * 1.35, line);
          alpha = max(alpha + uFlash * 0.25, max(front * 0.9, line));
        }
        float rim = clamp(ink, 0.0, 1.0);
        col = mix(col, uColor * 0.12, rim * 0.85);
        alpha = max(alpha, rim * 0.85);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * alpha, alpha) * uFade;
      }
    `
  );
  return mat;
}

/** Darkens the picture behind the effects, so that they stand out without getting brighter. */
export function createBackdropMaterial(): THREE.ShaderMaterial {
  const mat = strokeMaterial(
    'StrokeBackdrop',
    { uAmount: { value: 0 } },
    /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
      }
    `,
    /* glsl */ `
      uniform float uAmount;
      varying vec2 vUv;
      void main() {
        float edge = smoothstep(0.2, 0.75, length(vUv - 0.5));
        gl_FragColor = vec4(vec3(0.012, 0.014, 0.035) * uAmount, uAmount * (0.72 + 0.28 * edge));
      }
    `
  );
  mat.depthTest = false;
  return mat;
}
