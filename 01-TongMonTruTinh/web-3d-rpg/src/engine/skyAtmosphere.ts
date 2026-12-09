import * as THREE from 'three';
import { TimeOfDayMode } from './worldBuilder';
import { createSoftParticleTexture, sharedStyleUniforms } from './stylizedShaders';

export interface SkyAtmosphereSystem {
  group: THREE.Group;
  update: (elapsed: number, playerPos: THREE.Vector3, sunOffset: THREE.Vector3, timeOfDay: TimeOfDayMode) => void;
  dispose: () => void;
}

/**
 * Genshin Impact Stylized Sky Atmosphere:
 * - Soft painted cumulus cloud dome drifting smoothly across the 1.6 km skyline
 * - Glowing Sun / Moon celestial disc with dreamy volumetric radial halo
 * - Floating Luminous Spirit Motes (fireflies / xiangqi sparkles) hovering over meadows & shrines
 */
export function createSkyAtmosphere(accentHex: number): SkyAtmosphereSystem {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Drifting Painterly Cloud Dome (transparent shader layer over the HDRI sky)
  const cloudGeo = new THREE.SphereGeometry(920, 32, 20);
  const cloudUniforms = {
    uTime: sharedStyleUniforms.uTime,
    uCloudLight: { value: new THREE.Color(0xffffff) },
    uCloudShadow: { value: new THREE.Color(0xaec8e8) },
    uOpacity: { value: 0.68 },
  };
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: cloudUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCloudLight;
      uniform vec3 uCloudShadow;
      uniform float uOpacity;
      varying vec3 vDir;

      float cHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float cNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(cHash(i), cHash(i + vec2(1.0, 0.0)), u.x),
          mix(cHash(i + vec2(0.0, 1.0)), cHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 4; i++) {
          v += a * cNoise(p);
          p *= 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        // Keep clouds mostly in the upper sky hemisphere above horizon
        float elev = vDir.y;
        if (elev < 0.03) discard;

        vec2 skyUv = vDir.xz / (elev + 0.28);
        vec2 drift1 = skyUv * 1.15 + vec2(uTime * 0.0085, uTime * 0.004);
        vec2 drift2 = skyUv * 2.35 - vec2(uTime * 0.005, -uTime * 0.0065);
        float n = fbm(drift1) * 0.72 + fbm(drift2) * 0.28;

        float cloud = smoothstep(0.51, 0.78, n);
        float horizonFade = smoothstep(0.06, 0.36, elev) * (1.0 - smoothstep(0.76, 0.98, elev) * 0.35);
        float alpha = cloud * horizonFade * uOpacity;
        if (alpha < 0.01) discard;

        vec3 col = mix(uCloudShadow, uCloudLight, smoothstep(0.50, 0.78, n));
        gl_FragColor = vec4(col, alpha);
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const cloudDome = new THREE.Mesh(cloudGeo, cloudMat);
  cloudDome.frustumCulled = false;
  group.add(cloudDome);
  disposables.push(cloudGeo, cloudMat);

  // 2. Celestial Sun / Moon Disc + Volumetric Radial Halo
  const sunGroup = new THREE.Group();
  const sunDiscGeo = new THREE.PlaneGeometry(175, 175);
  const sunUniforms = {
    uCoreColor: { value: new THREE.Color(0xfffbe0) },
    uHaloColor: { value: new THREE.Color(0xffd27d) },
  };
  const sunDiscMat = new THREE.ShaderMaterial({
    uniforms: sunUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCoreColor;
      uniform vec3 uHaloColor;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        if (d > 1.0) discard;
        float core = smoothstep(0.24, 0.14, d);
        float halo = pow(clamp(1.0 - d, 0.0, 1.0), 2.8) * 0.85;
        vec3 col = uHaloColor * halo + uCoreColor * core * 1.8;
        float alpha = clamp(core + halo, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const sunMesh = new THREE.Mesh(sunDiscGeo, sunDiscMat);
  sunGroup.add(sunMesh);
  group.add(sunGroup);
  disposables.push(sunDiscGeo, sunDiscMat);

  // 3. Luminous Spirit Motes (Genshin-style drifting golden/emerald fireflies near the heroine)
  const moteCount = 90;
  const moteSpread = 34;
  const motePos = new Float32Array(moteCount * 3);
  const motePhase = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * moteSpread * 2;
    motePos[i * 3 + 1] = 0.8 + Math.random() * 7.5;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * moteSpread * 2;
    motePhase[i] = Math.random() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: accentHex,
    map: createSoftParticleTexture(),
    size: 0.38,
    transparent: true,
    opacity: 0.74,
    alphaTest: 0.01,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  group.add(motes);
  disposables.push(moteGeo, moteMat);

  const sunDirNorm = new THREE.Vector3();

  return {
    group,
    update: (elapsed: number, playerPos: THREE.Vector3, sunOffset: THREE.Vector3, timeOfDay: TimeOfDayMode) => {
      // Keep sky dome & sun centered on player so horizon never shifts!
      cloudDome.position.set(playerPos.x, 0, playerPos.z);

      sunDirNorm.copy(sunOffset).normalize();
      sunGroup.position.set(
        playerPos.x + sunDirNorm.x * 780,
        Math.max(95, sunDirNorm.y * 780),
        playerPos.z + sunDirNorm.z * 780
      );
      sunGroup.lookAt(playerPos.x, playerPos.y + 4, playerPos.z);

      if (timeOfDay === 'sunset') {
        cloudUniforms.uCloudLight.value.setHex(0xffcca0);
        cloudUniforms.uCloudShadow.value.setHex(0x8c5368);
        cloudUniforms.uOpacity.value = 0.78;
        sunUniforms.uCoreColor.value.setHex(0xfff1c1);
        sunUniforms.uHaloColor.value.setHex(0xff7b47);
        moteMat.opacity = 0.85;
      } else if (timeOfDay === 'night') {
        cloudUniforms.uCloudLight.value.setHex(0x88b4e8);
        cloudUniforms.uCloudShadow.value.setHex(0x1b294a);
        cloudUniforms.uOpacity.value = 0.52;
        sunUniforms.uCoreColor.value.setHex(0xe8f4ff);
        sunUniforms.uHaloColor.value.setHex(0x60a5fa);
        moteMat.opacity = 0.96;
      } else {
        cloudUniforms.uCloudLight.value.setHex(0xffffff);
        cloudUniforms.uCloudShadow.value.setHex(0xa8ccf0);
        cloudUniforms.uOpacity.value = 0.66;
        sunUniforms.uCoreColor.value.setHex(0xfffbe6);
        sunUniforms.uHaloColor.value.setHex(0xffd780);
        moteMat.opacity = 0.62;
      }

      // Gently drift glowing spirit motes around player
      const attr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < moteCount; i++) {
        const i3 = i * 3;
        const ph = motePhase[i];
        arr[i3] += Math.sin(elapsed * 0.7 + ph) * 0.015;
        arr[i3 + 1] += Math.cos(elapsed * 1.15 + ph * 1.3) * 0.012;
        arr[i3 + 2] += Math.cos(elapsed * 0.65 + ph * 0.9) * 0.015;

        if (arr[i3] - playerPos.x > moteSpread) arr[i3] -= moteSpread * 2;
        if (arr[i3] - playerPos.x < -moteSpread) arr[i3] += moteSpread * 2;
        if (arr[i3 + 2] - playerPos.z > moteSpread) arr[i3 + 2] -= moteSpread * 2;
        if (arr[i3 + 2] - playerPos.z < -moteSpread) arr[i3 + 2] += moteSpread * 2;
        if (arr[i3 + 1] < playerPos.y + 0.5) arr[i3 + 1] = playerPos.y + 7.2;
        if (arr[i3 + 1] > playerPos.y + 9.0) arr[i3 + 1] = playerPos.y + 1.0;
      }
      attr.needsUpdate = true;
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
