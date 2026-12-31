import * as THREE from 'three';
import { TimeOfDayMode } from './worldTypes';
import { atmosphereUniforms, type AtmosphereState } from './atmosphere';
import { createSoftParticleTexture, sharedStyleUniforms } from './stylizedShaders';

export interface SkyAtmosphereSystem {
  group: THREE.Group;
  update: (elapsed: number, playerPos: THREE.Vector3, sunOffset: THREE.Vector3, timeOfDay: TimeOfDayMode) => void;
  /** Paints the zone palette over the HDRI sky; the horizon band equals the fog colour. */
  setPalette: (state: AtmosphereState) => void;
  dispose: () => void;
}

/** Zone-tinted sky dome with drifting clouds, sun/moon disc and floating spirit motes. */
export function createSkyAtmosphere(accentHex: number): SkyAtmosphereSystem {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Sky dome: palette gradient + clouds over the HDRI. Sits behind every mountain (far plane is 2,700 m).
  const cloudGeo = new THREE.SphereGeometry(2500, 32, 20);
  const cloudUniforms = {
    uTime: sharedStyleUniforms.uTime,
    uCloudLight: { value: new THREE.Color(0xffffff) },
    uCloudShadow: { value: new THREE.Color(0xaec8e8) },
    uOpacity: { value: 0.68 },
    uZenith: { value: new THREE.Color(0x3f86c4) },
    uHorizon: { value: new THREE.Color(0xc3dbe6) },
    uTint: { value: 0 },
    atmoSun: atmosphereUniforms.atmoSun,
    atmoGlow: atmosphereUniforms.atmoGlow,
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
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform float uTint;
      uniform vec3 atmoSun;
      uniform vec3 atmoGlow;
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
        vec3 dir = normalize(vDir);
        float elev = max(dir.y, 0.0);
        // Same glow term as the fog, so a hazy mountain and the sky behind it always match.
        float glow = pow(max(dot(dir, atmoSun), 0.0), 7.0);
        vec3 sky = mix(uHorizon, uZenith, smoothstep(0.02, 0.55, elev));
        sky = mix(sky, atmoGlow, glow * 0.45);
        float cover = mix(1.0, uTint, smoothstep(0.03, 0.42, elev));

        vec2 skyUv = dir.xz / (elev + 0.28);
        vec2 drift1 = skyUv * 1.15 + vec2(uTime * 0.0085, uTime * 0.004);
        vec2 drift2 = skyUv * 2.35 - vec2(uTime * 0.005, -uTime * 0.0065);
        float n = fbm(drift1) * 0.72 + fbm(drift2) * 0.28;
        float cloud = smoothstep(0.51, 0.78, n) * smoothstep(0.05, 0.3, elev) * (1.0 - smoothstep(0.76, 0.98, elev) * 0.35) * uOpacity;
        vec3 cloudCol = mix(uCloudShadow, uCloudLight, smoothstep(0.50, 0.78, n));
        cloudCol = mix(cloudCol, sky, 0.3);

        gl_FragColor = vec4(mix(sky, cloudCol, cloud), max(cover, cloud));
        #include <colorspace_fragment>
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const cloudDome = new THREE.Mesh(cloudGeo, cloudMat);
  cloudDome.frustumCulled = false;
  cloudDome.renderOrder = -20;
  group.add(cloudDome);
  disposables.push(cloudGeo, cloudMat);

  // 2. Celestial Sun / Moon Disc + Volumetric Radial Halo
  const sunGroup = new THREE.Group();
  const sunDiscGeo = new THREE.PlaneGeometry(520, 520);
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
  sunMesh.renderOrder = -19;
  sunGroup.add(sunMesh);
  group.add(sunGroup);
  disposables.push(sunDiscGeo, sunDiscMat);

  // 3. Luminous Spirit Motes drifting around the player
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
    setPalette: (state) => {
      cloudUniforms.uZenith.value.copy(state.zenith);
      cloudUniforms.uHorizon.value.copy(state.horizon);
      cloudUniforms.uTint.value = state.tint;
    },
    update: (elapsed: number, playerPos: THREE.Vector3, sunOffset: THREE.Vector3, timeOfDay: TimeOfDayMode) => {
      // Keep sky dome & sun centered on player so horizon never shifts!
      cloudDome.position.set(playerPos.x, 0, playerPos.z);

      sunDirNorm.copy(sunOffset).normalize();
      sunGroup.position.set(
        playerPos.x + sunDirNorm.x * 2350,
        Math.max(280, sunDirNorm.y * 2350),
        playerPos.z + sunDirNorm.z * 2350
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
