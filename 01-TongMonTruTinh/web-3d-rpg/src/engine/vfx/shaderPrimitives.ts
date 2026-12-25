import * as THREE from 'three';

export interface AnimatedVfxHandle {
  group: THREE.Group;
  duration: number;
  update: (t: number, dt: number) => void;
}

/**
 * Custom GLSL Plasma Crescent Slash Arc:
 * Bright white-hot leading edge + turbulent swirling elemental flame/lightning trail!
 */
export function createShaderSlashArc(
  origin: THREE.Vector3,
  yaw: number,
  colorHex: number,
  radius = 2.8,
  tiltZ = 0.14,
  arcSpan = Math.PI * 0.92,
  duration = 0.28,
  innerRatio = 0.42
): AnimatedVfxHandle {
  const group = new THREE.Group();
  group.position.set(origin.x, origin.y + 1.12, origin.z);
  group.rotation.y = yaw;

  const halfArc = arcSpan * 0.5;
  const uniforms = {
    uProgress: { value: 0 },
    uColor: { value: new THREE.Color(colorHex) },
    uCoreColor: { value: new THREE.Color(0xffffff) },
    uHalfArc: { value: halfArc },
  };

  const segments = arcSpan > Math.PI ? 44 : 32;
  const geo = new THREE.RingGeometry(radius * innerRatio, radius * 1.12, segments, 2, -halfArc, arcSpan);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vLocalPos;
      void main() {
        vUv = uv;
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform vec3 uColor;
      uniform vec3 uCoreColor;
      uniform float uHalfArc;
      varying vec2 vUv;
      varying vec3 vLocalPos;

      void main() {
        float angle = atan(vLocalPos.y, vLocalPos.x);
        float arcT = clamp((angle + uHalfArc) / max(0.01, uHalfArc * 2.0), 0.0, 1.0);
        float dist = length(vLocalPos.xy);

        // Sweeping energy ribbon traveling smoothly along the arc
        float sweepHead = smoothstep(uProgress - 0.55, uProgress + 0.08, arcT) * (1.0 - smoothstep(uProgress + 0.08, uProgress + 0.48, arcT));
        float wave = sin(arcT * 24.0 - uProgress * 18.0) * 0.12 + 0.88;
        float radialFade = smoothstep(0.0, 0.25, vUv.x) * (1.0 - smoothstep(0.75, 1.0, vUv.x));
        float tipTaper = sin(arcT * 3.14159);
        float alpha = (0.38 + 0.62 * sweepHead) * tipTaper * (1.0 - uProgress * 0.85) * wave;
        if (alpha < 0.02) discard;

        float coreHot = smoothstep(0.62, 0.96, radialFade * tipTaper + sweepHead * 0.45);
        vec3 col = mix(uColor * 1.45, uCoreColor * 1.9, coreHot);
        gl_FragColor = vec4(col, clamp(alpha * 1.15, 0.0, 1.0));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.z = -Math.PI / 2;
  mesh.rotation.y = tiltZ;
  group.add(mesh);

  return {
    group,
    duration,
    update: (t) => {
      uniforms.uProgress.value = t;
      mesh.scale.setScalar(0.84 + t * 0.34);
    },
  };
}

/**
 * Custom GLSL Expanding Elemental Shockwave + Vertical Energy Flare Ring.
 */
export function createShaderShockwave(
  pos: THREE.Vector3,
  groundY: number,
  maxRadius: number,
  colorHex: number,
  duration = 0.52
): AnimatedVfxHandle {
  const group = new THREE.Group();
  group.position.set(pos.x, groundY + 0.14, pos.z);

  const uniforms = {
    uProgress: { value: 0 },
    uColor: { value: new THREE.Color(colorHex) },
  };

  const discGeo = new THREE.PlaneGeometry(2, 2);
  discGeo.rotateX(-Math.PI / 2);
  const discMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        float r = length(vUv);
        if (r > 1.0) discard;
        float a = atan(vUv.y, vUv.x);
        float ringPos = 0.2 + uProgress * 0.72;
        float ring = exp(-pow((r - ringPos) * 11.0, 2.0));
        float innerRing = exp(-pow((r - ringPos * 0.65) * 14.0, 2.0)) * 0.55;
        float rays = 0.75 + 0.25 * sin(a * 12.0 + uProgress * 8.0);
        float intensity = (ring + innerRing) * rays * (1.0 - uProgress);
        if (intensity < 0.02) discard;

        vec3 col = mix(uColor * 1.4, vec3(1.0, 1.0, 1.0) * 1.8, clamp(ring * 0.8, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(intensity * 1.15, 0.0, 1.0));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const disc = new THREE.Mesh(discGeo, discMat);
  disc.scale.setScalar(maxRadius);
  group.add(disc);

  return {
    group,
    duration,
    update: (t) => {
      uniforms.uProgress.value = t;
      disc.rotation.y = t * 1.4;
    },
  };
}

/**
 * Custom GLSL Fresnel Plasma Explosion Sphere for Reactions, Crit Bursts & Ultimate Impacts.
 */
export function createShaderImpactSphere(
  pos: THREE.Vector3,
  radius: number,
  colorHex: number,
  duration = 0.45
): AnimatedVfxHandle {
  const group = new THREE.Group();
  group.position.set(pos.x, pos.y + 1.1, pos.z);

  const uniforms = {
    uProgress: { value: 0 },
    uColor: { value: new THREE.Color(colorHex) },
  };

  const geo = new THREE.SphereGeometry(1, 20, 16);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vNormalDir;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalDir = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform vec3 uColor;
      varying vec3 vNormalDir;
      varying vec3 vViewDir;

      void main() {
        float fresnel = pow(1.0 - clamp(abs(dot(vNormalDir, vViewDir)), 0.0, 1.0), 2.1);
        float alpha = (0.28 + 0.72 * fresnel) * (1.0 - uProgress);
        vec3 col = mix(uColor * 1.5, vec3(1.0) * 2.0, fresnel * 0.75 + (1.0 - uProgress) * 0.35);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  group.add(mesh);

  return {
    group,
    duration,
    update: (t) => {
      uniforms.uProgress.value = t;
      const ease = 1 - Math.pow(1 - t, 3);
      mesh.scale.setScalar(0.25 + ease * radius);
    },
  };
}

/**
 * Custom GLSL Swirling Rune Domain + Rising Elemental Light Curtain (shared building block for Unique Ultimates!).
 */
export function createGlowingRuneDomain(
  center: THREE.Vector3,
  groundY: number,
  radius: number,
  colorHex: number,
  duration: number
): { group: THREE.Group; update: (t: number) => void } {
  const group = new THREE.Group();
  group.position.set(center.x, groundY + 0.16, center.z);

  const uniforms = {
    uTime: { value: 0 },
    uFade: { value: 1 },
    uColor: { value: new THREE.Color(colorHex) },
  };

  const floorGeo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() {
        vP = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFade;
      uniform vec3 uColor;
      varying vec2 vP;

      void main() {
        float r = length(vP);
        if (r > 1.0) discard;
        float a = atan(vP.y, vP.x);

        float outerRing = smoothstep(0.88, 0.94, r) * (1.0 - smoothstep(0.96, 1.0, r));
        float midRing = exp(-pow((r - 0.62) * 18.0, 2.0)) * 0.85;
        float petals = smoothstep(0.25, 0.92, cos(a * 8.0 + uTime * 2.4) * 0.5 + 0.5) * smoothstep(0.25, 0.88, r) * (1.0 - smoothstep(0.88, 0.96, r));
        float innerGlow = (1.0 - r) * 0.28;
        float alpha = (outerRing * 1.2 + midRing + petals * 0.48 + innerGlow) * uFade;
        if (alpha < 0.02) discard;

        vec3 col = mix(uColor * 1.35, vec3(1.0) * 1.75, clamp(outerRing + midRing * 0.7, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  group.add(floor);

  // Translucent rising perimeter energy curtain
  const wallGeo = new THREE.CylinderGeometry(radius * 0.94, radius * 0.98, 4.2, 32, 1, true);
  const wallMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFade;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        float streak = sin(vUv.x * 48.0 + uTime * 3.5) * 0.5 + 0.5;
        float rise = sin((vUv.y * 5.0 - uTime * 2.8) * 3.14159) * 0.35 + 0.65;
        float vertFade = pow(1.0 - vUv.y, 1.8);
        float alpha = vertFade * (0.28 + 0.52 * streak) * rise * uFade * 0.65;
        gl_FragColor = vec4(uColor * 1.5, clamp(alpha, 0.0, 0.85));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const wall = new THREE.Mesh(wallGeo, wallMat);
  wall.position.y = 2.1;
  group.add(wall);

  return {
    group,
    update: (t) => {
      uniforms.uTime.value = t * duration;
      const fadeIn = Math.min(1, t * 7);
      const fadeOut = t > 0.76 ? Math.max(0, (1 - t) / 0.24) : 1;
      uniforms.uFade.value = fadeIn * fadeOut;
      floor.rotation.y = t * 1.8;
    },
  };
}
