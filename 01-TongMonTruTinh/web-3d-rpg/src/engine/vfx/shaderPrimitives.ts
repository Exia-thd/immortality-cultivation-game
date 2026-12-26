import * as THREE from 'three';

export interface AnimatedVfxHandle {
  group: THREE.Group;
  duration: number;
  update: (t: number, dt: number) => void;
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
