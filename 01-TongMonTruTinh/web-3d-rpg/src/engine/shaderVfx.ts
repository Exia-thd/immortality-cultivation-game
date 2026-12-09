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
function createGlowingRuneDomain(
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

/** ❄️ Bạch Tuyết Nhi: Tuyệt Đối Băng Phong Kiếm Vực (8 rising crystal ice pillars + frost nova!) */
export function createFrostDomainUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.2;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0x38bdf8, duration);
  const pillars: THREE.Mesh[] = [];
  const crystalGeo = new THREE.ConeGeometry(0.68, 5.2, 6);
  const crystalMat = new THREE.MeshBasicMaterial({
    color: 0xa5f3fc,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = radius * 0.62;
    const m = new THREE.Mesh(crystalGeo, crystalMat);
    m.position.set(Math.cos(a) * r, 2.2, Math.sin(a) * r);
    m.rotation.z = Math.cos(a) * 0.22;
    m.rotation.x = Math.sin(a) * 0.22;
    dom.group.add(m);
    pillars.push(m);
  }

  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const pop = Math.min(1, t * 5.5);
      const fade = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      crystalMat.opacity = 0.88 * fade;
      pillars.forEach((p, idx) => {
        p.scale.set(0.8 + pop * 0.35, pop * (0.85 + 0.2 * Math.sin(t * 9 + idx)), 0.8 + pop * 0.35);
      });
    },
  };
}

/** 🔥 Lâm Thanh Nguyệt: Phượng Hoàng Phần Thiên Viêm (5 spiraling magma-flame pillars + phoenix vortex!) */
export function createPhoenixFlameUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.3;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0xf97316, duration);
  const pillars: Array<{ mesh: THREE.Mesh; angle: number; dist: number }> = [];
  const pGeo = new THREE.CylinderGeometry(0.45, 1.25, 10.5, 12, 1, true);
  const pMat = new THREE.MeshBasicMaterial({
    color: 0xff6b2b,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const dist = radius * 0.56;
    const m = new THREE.Mesh(pGeo, pMat);
    m.position.set(Math.cos(angle) * dist, 5.2, Math.sin(angle) * dist);
    dom.group.add(m);
    pillars.push({ mesh: m, angle, dist });
  }

  // Phoenix wing arcs soaring upward
  const wingGeo = new THREE.TorusGeometry(radius * 0.55, 0.22, 8, 28, Math.PI * 1.4);
  const wingMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const wing = new THREE.Mesh(wingGeo, wingMat);
  wing.rotation.x = Math.PI / 2;
  wing.position.y = 1.6;
  dom.group.add(wing);

  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const fade = t > 0.7 ? Math.max(0, (1 - t) / 0.3) : 1;
      pMat.opacity = 0.85 * fade;
      wingMat.opacity = 0.9 * fade;
      wing.position.y = 1.2 + t * 8.5;
      wing.rotation.z = t * 6.5;
      wing.scale.setScalar(0.75 + t * 0.7);
      for (const p of pillars) {
        const a = p.angle + t * 3.8;
        p.mesh.position.x = Math.cos(a) * p.dist * (1 - t * 0.25);
        p.mesh.position.z = Math.sin(a) * p.dist * (1 - t * 0.25);
        p.mesh.scale.set(1 + Math.sin(t * 16) * 0.14, Math.min(1, t * 4.5), 1 + Math.sin(t * 16) * 0.14);
      }
    },
  };
}

/** 🌿 Tô Mộc Tuyết: Thanh Đế Vạn Hoa Kiếm Trận (blooming lotus sanctuary + swirling emerald petal tornado!) */
export function createLotusBloomUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.4;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0x34d399, duration);
  const petals: Array<{ mesh: THREE.Mesh; angle: number; r: number; speed: number; h: number }> = [];
  const pGeo = new THREE.OctahedronGeometry(0.28, 0);
  const pMat = new THREE.MeshBasicMaterial({
    color: 0xf9a8d4,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  for (let i = 0; i < 36; i++) {
    const m = new THREE.Mesh(pGeo, pMat);
    const angle = (i / 36) * Math.PI * 2;
    const r = 1.5 + (i % 6) * (radius * 0.14);
    const h = 0.5 + (i % 5) * 1.1;
    m.scale.set(1.5, 0.35, 0.8);
    dom.group.add(m);
    petals.push({ mesh: m, angle, r, speed: 2.8 + (i % 4) * 0.6, h });
  }

  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const fade = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      pMat.opacity = 0.92 * fade;
      for (const p of petals) {
        const a = p.angle + t * p.speed * 2.2;
        p.mesh.position.set(Math.cos(a) * p.r, p.h + t * 3.8, Math.sin(a) * p.r);
        p.mesh.rotation.set(t * 5, a, t * 4);
      }
    },
  };
}

/** 💧 Thẩm Thủy Liên: Bích Ba Thanh Long Cuồng Triều (swirling turquoise water dragon vortex!) */
export function createWaterDragonUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.3;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0x22d3ee, duration);
  const rings: THREE.Mesh[] = [];
  const rMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  for (let i = 0; i < 4; i++) {
    const tGeo = new THREE.TorusGeometry(radius * (0.35 + i * 0.16), 0.24, 8, 32);
    const m = new THREE.Mesh(tGeo, rMat);
    m.rotation.x = Math.PI / 2;
    m.position.y = 0.6 + i * 1.45;
    dom.group.add(m);
    rings.push(m);
  }

  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const fade = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      rMat.opacity = 0.86 * fade;
      rings.forEach((m, idx) => {
        m.rotation.z = t * (idx % 2 === 0 ? 5.2 : -4.6);
        m.position.y = 0.5 + idx * 1.55 + Math.sin(t * 7 + idx) * 0.55;
        m.scale.setScalar(0.85 + Math.sin(t * 3.14) * 0.3);
      });
    },
  };
}

/** 🩸 Sở Hồng Loan: Huyết Nguyệt Vô Ảnh Trảm (crimson moon hovering + crisscrossing shadow blade slashes!) */
export function createBloodMoonUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.2;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0xf43f5e, duration);

  const moonMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(2.1, 20, 16), moonMat);
  moon.position.y = 7.2;
  dom.group.add(moon);

  const slashes: THREE.Mesh[] = [];
  const sGeo = new THREE.PlaneGeometry(radius * 1.55, 0.34);
  const sMat = new THREE.MeshBasicMaterial({
    color: 0xfda4af,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(sGeo, sMat);
    m.position.set((Math.random() - 0.5) * radius * 0.9, 1.4 + Math.random() * 3.2, (Math.random() - 0.5) * radius * 0.9);
    m.rotation.set((Math.random() - 0.5) * 1.4, Math.random() * Math.PI, (Math.random() - 0.5) * 1.4);
    dom.group.add(m);
    slashes.push(m);
  }

  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const fade = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      moonMat.opacity = 0.92 * fade;
      moon.scale.setScalar(0.85 + Math.sin(t * 3.14) * 0.35);
      sMat.opacity = 0.95 * fade;
      slashes.forEach((s, idx) => {
        const pulse = Math.sin(t * 22 + idx * 1.3);
        s.scale.set(0.4 + Math.abs(pulse) * 0.9, 0.6 + Math.abs(pulse) * 0.8, 1);
      });
    },
  };
}

/** 🪨 Mộ Dung Cẩm: Thiên Tinh Trấn Nhạc Đao (colossal Golden-Jade Meteor descending from heaven!) */
export function createGoldenMeteorUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.1;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0xfbbf24, duration);

  const meteorMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.96,
  });
  const meteor = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 1), meteorMat);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const halo = new THREE.Mesh(new THREE.SphereGeometry(3.5, 16, 12), haloMat);
  meteor.add(halo);
  meteor.position.y = 26;
  dom.group.add(meteor);

  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const fallT = Math.min(1, t / 0.42);
      const easeFall = fallT * fallT;
      meteor.position.y = THREE.MathUtils.lerp(26, 2.2, easeFall);
      meteor.rotation.x += 0.08;
      meteor.rotation.y += 0.11;
      if (t > 0.42) {
        const afterT = (t - 0.42) / 0.58;
        meteor.scale.setScalar(1 + afterT * 1.4);
        meteorMat.opacity = Math.max(0, 1 - afterT * 1.25);
        haloMat.opacity = Math.max(0, 0.55 * (1 - afterT));
      }
    },
  };
}

/** ✨ Hạ Tinh Hà: Tinh Hà Vạn Kiếm Tề Phát (multicolor starlight sword constellation raining down!) */
export function createStarlightRainUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.3;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0xe879f9, duration);

  const swords: Array<{ mesh: THREE.Mesh; startY: number; delay: number }> = [];
  const bladeGeo = new THREE.ConeGeometry(0.18, 3.6, 4);
  bladeGeo.rotateX(Math.PI);
  const palette = [0xe879f9, 0x38bdf8, 0xfde047, 0xc084fc];

  for (let i = 0; i < 24; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: palette[i % palette.length],
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m = new THREE.Mesh(bladeGeo, mat);
    const a = (i / 24) * Math.PI * 2 + Math.random() * 0.3;
    const r = Math.sqrt(Math.random()) * radius * 0.85;
    const startY = 18 + Math.random() * 10;
    m.position.set(Math.cos(a) * r, startY, Math.sin(a) * r);
    dom.group.add(m);
    swords.push({ mesh: m, startY, delay: (i / 24) * 0.38 });
  }

  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const fade = t > 0.78 ? Math.max(0, (1 - t) / 0.22) : 1;
      for (const s of swords) {
        const localT = THREE.MathUtils.clamp((t - s.delay) / 0.34, 0, 1);
        s.mesh.position.y = THREE.MathUtils.lerp(s.startY, 1.5, localT * localT);
        (s.mesh.material as THREE.MeshBasicMaterial).opacity = 0.95 * fade;
      }
    },
  };
}

/** 🐱 Bạch Linh Miêu: Linh Miêu Vô Ảnh Liên Trảm (pink-cyan afterimage cross-slashes & sakura claw rings!) */
export function createCatFlashDanceUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.15;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0xf472b6, duration);
  const arcs: THREE.Mesh[] = [];
  const geo = new THREE.TorusGeometry(radius * 0.55, 0.16, 8, 28, Math.PI * 1.15);
  const palette = [0xf472b6, 0x38bdf8, 0xfda4af, 0xffffff];
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: palette[i % palette.length],
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(0, 1.1 + (i % 4) * 0.8, 0);
    m.rotation.set((i - 3.5) * 0.28, (i / 8) * Math.PI * 2, (i % 2 === 0 ? 1 : -1) * 0.45);
    dom.group.add(m);
    arcs.push(m);
  }
  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const fade = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      arcs.forEach((m, idx) => {
        m.rotation.y += (idx % 2 === 0 ? 0.28 : -0.24);
        m.scale.setScalar(0.55 + Math.sin(t * 3.14) * 0.65);
        (m.material as THREE.MeshBasicMaterial).opacity = 0.92 * fade;
      });
    },
  };
}

/** ⛩️ Lý Thanh Phong: Cư Hợp · Cửu Thiên Lôi Thiểm (Japanese Kimono Iaido lightning dome + 6 razor-thin thunder slashes!) */
export function createKimonoIaidoUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.3;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0x818cf8, duration);
  const domeMat = new THREE.MeshBasicMaterial({
    color: 0x6366f1,
    transparent: true,
    opacity: 0.26,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.92, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), domeMat);
  dom.group.add(dome);

  const slashes: THREE.Mesh[] = [];
  const sGeo = new THREE.PlaneGeometry(radius * 1.9, 0.26);
  for (let i = 0; i < 9; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xa5b4fc : 0x38bdf8,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const m = new THREE.Mesh(sGeo, mat);
    m.position.set(0, 1.3 + (i % 3) * 1.1, 0);
    m.rotation.set((i % 3 - 1) * 0.52, (i / 9) * Math.PI, (i % 2 === 0 ? 0.35 : -0.35));
    dom.group.add(m);
    slashes.push(m);
  }
  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const fade = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      domeMat.opacity = 0.28 * fade;
      dome.scale.setScalar(0.8 + Math.min(1, t * 2.2) * 0.25);
      slashes.forEach((m, idx) => {
        const flash = Math.abs(Math.sin(t * 24 + idx * 1.1));
        m.scale.set(0.5 + flash * 0.75, 0.6 + flash * 0.9, 1);
        (m.material as THREE.MeshBasicMaterial).opacity = 0.96 * fade;
      });
    },
  };
}

/** 🐉 Triệu Vô Cực: Chân Long Cổ Phục · Trấn Thiên Ấn (colossal crimson-gold imperial seal descending with flame dragon coils!) */
export function createDragonEmperorSealUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.35;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0xef4444, duration);

  const sealMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const seal = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.8, 3.8), sealMat);
  seal.position.y = 22;
  dom.group.add(seal);

  const coils: THREE.Mesh[] = [];
  const cMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.84,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(radius * (0.28 + i * 0.16), 0.22, 8, 28), cMat);
    r.rotation.x = Math.PI / 2;
    r.position.y = 0.7 + i * 1.6;
    dom.group.add(r);
    coils.push(r);
  }
  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const drop = Math.min(1, t / 0.4);
      seal.position.y = THREE.MathUtils.lerp(22, 1.8, drop * drop);
      seal.rotation.y = t * 2.4;
      const fade = t > 0.68 ? Math.max(0, (1 - t) / 0.32) : 1;
      sealMat.opacity = 0.94 * fade;
      cMat.opacity = 0.84 * fade;
      coils.forEach((c, idx) => {
        c.rotation.z = t * (idx % 2 === 0 ? 4.4 : -3.8);
        c.scale.setScalar(0.85 + Math.sin(t * Math.PI) * 0.35);
      });
    },
  };
}

/** 🛡️ Lục Hắc Uyên: Hắc Uyên Chiến Thần · Phá Quân Trảm (violet-crimson abyssal pillars & demonic shockwave!) */
export function createAbyssArmorBreakerUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.25;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0x9333ea, duration);
  const pillars: THREE.Mesh[] = [];
  const pGeo = new THREE.CylinderGeometry(0.65, 1.1, 12, 10, 1, true);
  for (let i = 0; i < 6; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0x9333ea : 0xf43f5e,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const m = new THREE.Mesh(pGeo, mat);
    const a = (i / 6) * Math.PI * 2;
    m.position.set(Math.cos(a) * radius * 0.62, 6, Math.sin(a) * radius * 0.62);
    dom.group.add(m);
    pillars.push(m);
  }
  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const fade = t > 0.7 ? Math.max(0, (1 - t) / 0.3) : 1;
      pillars.forEach((p, idx) => {
        const a = (idx / 6) * Math.PI * 2 + t * 2.0;
        const r = radius * (0.68 - Math.sin(t * Math.PI) * 0.25);
        p.position.x = Math.cos(a) * r;
        p.position.z = Math.sin(a) * r;
        p.scale.set(0.8 + t * 0.45, Math.min(1.15, t * 2.8), 0.8 + t * 0.45);
        (p.material as THREE.MeshBasicMaterial).opacity = 0.85 * fade;
      });
    },
  };
}

/** 🌺 Hạ Nhật Dao: Sóng Biển Nhiệt Đới (tropical turquoise-coral wave rings & water plumes!) */
export function createTropicalWaveUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.25;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0x06b6d4, duration);
  const rings: THREE.Mesh[] = [];
  const palette = [0x22d3ee, 0x38bdf8, 0xfb7185, 0x67e8f9];
  for (let i = 0; i < 4; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: palette[i],
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const r = new THREE.Mesh(new THREE.TorusGeometry(radius * (0.25 + i * 0.2), 0.26, 10, 32), mat);
    r.rotation.x = Math.PI / 2;
    r.position.y = 0.5 + i * 1.1;
    dom.group.add(r);
    rings.push(r);
  }
  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const fade = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      rings.forEach((r, idx) => {
        r.rotation.z = t * (idx % 2 === 0 ? 4.8 : -4.2);
        r.scale.setScalar(0.65 + Math.sin(t * Math.PI) * 0.55);
        r.position.y = 0.5 + idx * 1.15 + Math.sin(t * 8 + idx) * 0.45;
        (r.material as THREE.MeshBasicMaterial).opacity = 0.88 * fade;
      });
    },
  };
}

/** 🌴 Linh San Nhi: Gió Biển Bích Lam (emerald-aqua cyclone spiral + rising wind ribbons!) */
export function createOceanBreezeVortexUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.2;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0x34d399, duration);
  const bands: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0x34d399 : 0x67e8f9,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(radius * (0.3 + i * 0.14), radius * (0.18 + i * 0.1), 1.4, 24, 1, true), mat);
    m.position.y = 0.8 + i * 1.45;
    dom.group.add(m);
    bands.push(m);
  }
  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const fade = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      bands.forEach((b, idx) => {
        b.rotation.y = t * (6.5 - idx * 0.6);
        b.position.y = 0.8 + idx * 1.45 + t * 2.2;
        (b.material as THREE.MeshBasicMaterial).opacity = 0.82 * fade;
      });
    },
  };
}

/** 🦊 Tô Cửu Vĩ: Cửu Vĩ Hồ Hỏa Trận (9 luminous rose-gold foxfire pillars swirling inward!) */
export function createNineTailFoxFireUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.35;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0xf472b6, duration);
  const flames: THREE.Mesh[] = [];
  const geo = new THREE.ConeGeometry(0.75, 6.2, 8);
  for (let i = 0; i < 9; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xf472b6 : 0xfb923c,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    dom.group.add(m);
    flames.push(m);
  }
  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const fade = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      flames.forEach((f, idx) => {
        const a = (idx / 9) * Math.PI * 2 + t * 3.2;
        const r = radius * (0.72 - Math.sin(t * Math.PI) * 0.28);
        f.position.set(Math.cos(a) * r, 2.8 + Math.sin(t * 10 + idx) * 0.6, Math.sin(a) * r);
        f.scale.set(0.85 + t * 0.35, 0.75 + Math.sin(t * Math.PI) * 0.6, 0.85 + t * 0.35);
        (f.material as THREE.MeshBasicMaterial).opacity = 0.9 * fade;
      });
    },
  };
}

/** 🦋 Hoa Mộng Điệp: Mộng Điệp Vạn Hoa (shimmering magenta-violet butterfly petal swarm!) */
export function createDreamButterflyStormUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.3;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0xe879f9, duration);
  const swarm: Array<{ mesh: THREE.Mesh; angle: number; r: number; h: number }> = [];
  const geo = new THREE.OctahedronGeometry(0.32, 0);
  const colors = [0xf472b6, 0xe879f9, 0xc084fc, 0xfda4af];
  for (let i = 0; i < 32; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: colors[i % colors.length],
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(1.7, 0.3, 1.1);
    dom.group.add(m);
    swarm.push({ mesh: m, angle: (i / 32) * Math.PI * 2, r: 1.6 + (i % 5) * (radius * 0.16), h: 0.6 + (i % 6) * 0.9 });
  }
  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const fade = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      for (const s of swarm) {
        const a = s.angle + t * 5.2;
        s.mesh.position.set(Math.cos(a) * s.r, s.h + t * 3.5 + Math.sin(t * 14 + s.angle) * 0.4, Math.sin(a) * s.r);
        s.mesh.rotation.set(t * 8, a, Math.sin(t * 20) * 0.6);
        (s.mesh.material as THREE.MeshBasicMaterial).opacity = 0.94 * fade;
      }
    },
  };
}

/** 🌻 Đào Nguyệt Ly: Nhật Hoa Thiên Vũ (golden solar beams descending into a radiant blossom ring!) */
export function createSunflowerRadianceUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.3;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0xfacc15, duration);
  const beams: THREE.Mesh[] = [];
  const geo = new THREE.CylinderGeometry(0.45, 0.85, 16, 10, 1, true);
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xfde047 : 0xfb923c,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    const a = (i / 8) * Math.PI * 2;
    m.position.set(Math.cos(a) * radius * 0.56, 8, Math.sin(a) * radius * 0.56);
    dom.group.add(m);
    beams.push(m);
  }
  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const fade = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      beams.forEach((b, idx) => {
        const a = (idx / 8) * Math.PI * 2 + t * 1.4;
        b.position.x = Math.cos(a) * radius * 0.56;
        b.position.z = Math.sin(a) * radius * 0.56;
        b.scale.set(0.7 + Math.sin(t * Math.PI) * 0.5, 1, 0.7 + Math.sin(t * Math.PI) * 0.5);
        (b.material as THREE.MeshBasicMaterial).opacity = 0.82 * fade;
      });
    },
  };
}

/** 🖤 Mặc Điệp Yến: Mị Ảnh Hắc Lôi Vũ (violet-black electric storm vortex with orbiting blades) */
export function createShadowVelvetStormUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.3;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0xc084fc, duration);
  const blades: Array<{ mesh: THREE.Mesh; a: number; r: number }> = [];
  const geo = new THREE.ConeGeometry(0.24, 3.2, 5);
  for (let i = 0; i < 14; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xc084fc : 0xf472b6,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    dom.group.add(m);
    blades.push({ mesh: m, a: (i / 14) * Math.PI * 2, r: 2.2 + (i % 3) * (radius * 0.22) });
  }
  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const fade = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      for (const b of blades) {
        const ang = b.a + t * 5.8;
        b.mesh.position.set(Math.cos(ang) * b.r, 1.8 + Math.sin(t * 10 + b.a) * 0.7, Math.sin(ang) * b.r);
        b.mesh.rotation.set(Math.PI * 0.5, ang, 0);
        (b.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * fade;
      }
    },
  };
}

/** 🌊 Miêu Hạ San: Hải Triều Mị Ảnh Bộc (aqua-cyan ascending tidal vortex + splash rings) */
export function createBikiniTidalBloomUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.3;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0x06b6d4, duration);
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const geo = new THREE.TorusGeometry(radius * (0.28 + i * 0.16), 0.14, 8, 36);
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0x22d3ee : 0x7dd3fc,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = Math.PI / 2;
    dom.group.add(m);
    rings.push(m);
  }
  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const fade = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      rings.forEach((r, idx) => {
        r.position.y = 0.4 + ((t * 2.2 + idx * 0.25) % 1) * 5.5;
        r.rotation.z = t * (3.5 + idx);
        const s = 0.8 + t * 0.45;
        r.scale.set(s, s, 1);
        (r.material as THREE.MeshBasicMaterial).opacity = 0.72 * fade;
      });
    },
  };
}

/** 🔥 Dạ Miêu Linh: Dạ Miêu Phượng Hỏa Trảm (crimson-rose inferno pillars spiraling inward) */
export function createMidnightCatInfernoUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.3;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0xf43f5e, duration);
  const pillars: THREE.Mesh[] = [];
  const geo = new THREE.CylinderGeometry(0.35, 0.75, 11, 10, 1, true);
  for (let i = 0; i < 7; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xf43f5e : 0xfb923c,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    dom.group.add(m);
    pillars.push(m);
  }
  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const fade = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      pillars.forEach((p, idx) => {
        const a = (idx / 7) * Math.PI * 2 + t * 3.8;
        const r = radius * (0.68 - t * 0.28);
        p.position.set(Math.cos(a) * r, 5.5, Math.sin(a) * r);
        (p.material as THREE.MeshBasicMaterial).opacity = 0.78 * fade;
      });
    },
  };
}

/** 🌸 Lâm Đào Tiên: Đào Hoa Mị Vũ Bão (pink sakura petal whirlwind storm!) */
export function createSakuraCharmTempestUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.3;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0xf472b6, duration);
  const petals: Array<{ mesh: THREE.Mesh; a: number; r: number; h: number }> = [];
  const geo = new THREE.PlaneGeometry(0.46, 0.28);
  for (let i = 0; i < 36; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 3 === 0 ? 0xfda4af : i % 3 === 1 ? 0xf472b6 : 0xfef08a,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    dom.group.add(m);
    petals.push({ mesh: m, a: (i / 36) * Math.PI * 2, r: 1.4 + (i % 6) * (radius * 0.14), h: 0.4 + (i % 7) * 0.7 });
  }
  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const fade = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      for (const p of petals) {
        const ang = p.a + t * 5.0;
        p.mesh.position.set(Math.cos(ang) * p.r, p.h + t * 3.6, Math.sin(ang) * p.r);
        p.mesh.rotation.set(t * 7, ang, t * 5);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * fade;
      }
    },
  };
}

/** 💎 Tử Vi Nhi: Tử Tinh Vạn Kiếm Vực (descending amethyst crystal greatswords!) */
export function createAmethystBladeSanctumUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.3;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0xa78bfa, duration);
  const swords: Array<{ mesh: THREE.Mesh; x: number; z: number; delay: number }> = [];
  const geo = new THREE.ConeGeometry(0.26, 4.4, 4);
  geo.rotateX(Math.PI);
  for (let i = 0; i < 16; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xa78bfa : 0xe0e7ff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    const a = (i / 16) * Math.PI * 2;
    const r = radius * (0.28 + (i % 3) * 0.24);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    m.position.set(x, 14, z);
    dom.group.add(m);
    swords.push({ mesh: m, x, z, delay: (i % 5) * 0.06 });
  }
  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const fade = t > 0.74 ? Math.max(0, (1 - t) / 0.26) : 1;
      for (const s of swords) {
        const lt = Math.max(0, Math.min(1, (t - s.delay) / 0.28));
        s.mesh.position.set(s.x, 14 - lt * 12.1, s.z);
        (s.mesh.material as THREE.MeshBasicMaterial).opacity = 0.92 * fade;
      }
    },
  };
}

/** 👑 Phượng Kim Hoàng: Phượng Hoàng Niết Bàn · Phần Thiên (ascending golden phoenix flame pillars + solar halo!) */
export function createPhoenixEmpressAscensionUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.45;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0xf59e0b, duration);
  const pillars: THREE.Mesh[] = [];
  const geo = new THREE.CylinderGeometry(0.42, 0.95, 14, 10, 1, true);
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xfbbf24 : 0xf97316,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    dom.group.add(m);
    pillars.push(m);
  }
  const crown = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.55, 0.16, 8, 40),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  crown.rotation.x = Math.PI / 2;
  dom.group.add(crown);
  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const fade = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      pillars.forEach((p, idx) => {
        const a = (idx / 8) * Math.PI * 2 + t * 3.2;
        const r = radius * (0.62 - t * 0.18);
        p.position.set(Math.cos(a) * r, 7, Math.sin(a) * r);
        (p.material as THREE.MeshBasicMaterial).opacity = 0.85 * fade;
      });
      crown.position.y = 1.2 + t * 6.5;
      crown.scale.setScalar(0.85 + t * 0.55);
      (crown.material as THREE.MeshBasicMaterial).opacity = 0.9 * fade;
    },
  };
}

/** ❄️ Bạch Ngưng Băng: Tuyệt Đối Băng Vực (crimson-ice crystal monoliths erupting around a frost seal!) */
export function createAbyssalEmpressDomainUltimate(center: THREE.Vector3, groundY: number, radius: number): AnimatedVfxHandle {
  const duration = 2.4;
  const dom = createGlowingRuneDomain(center, groundY, radius, 0x38bdf8, duration);
  const crystals: THREE.Mesh[] = [];
  const geo = new THREE.OctahedronGeometry(0.65, 0);
  for (let i = 0; i < 12; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 3 === 0 ? 0xf43f5e : 0x7dd3fc,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    const a = (i / 12) * Math.PI * 2;
    const r = radius * (0.4 + (i % 2) * 0.32);
    m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    m.scale.set(0.85, 3.6, 0.85);
    dom.group.add(m);
    crystals.push(m);
  }
  return {
    group: dom.group,
    duration,
    update: (t) => {
      dom.update(t);
      const fade = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      const rise = Math.min(1, t / 0.22);
      crystals.forEach((c, idx) => {
        c.position.y = rise * (1.8 + (idx % 3) * 0.65);
        c.rotation.y = t * 2.4 + idx;
        (c.material as THREE.MeshBasicMaterial).opacity = 0.9 * fade;
      });
    },
  };
}
