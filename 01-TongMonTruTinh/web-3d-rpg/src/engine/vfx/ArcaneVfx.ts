import * as THREE from 'three';
import { UltimateKind } from '../../core/types';
import {
  createAbyssalEmpressDomainUltimate,
  createAbyssArmorBreakerUltimate,
  createAmethystBladeSanctumUltimate,
  createBikiniTidalBloomUltimate,
  createBloodMoonUltimate,
  createCatFlashDanceUltimate,
  createDragonEmperorSealUltimate,
  createDreamButterflyStormUltimate,
  createFrostDomainUltimate,
  createGoldenMeteorUltimate,
  createKimonoIaidoUltimate,
  createLotusBloomUltimate,
  createMidnightCatInfernoUltimate,
  createNineTailFoxFireUltimate,
  createOceanBreezeVortexUltimate,
  createPhoenixEmpressAscensionUltimate,
  createPhoenixFlameUltimate,
  createSakuraCharmTempestUltimate,
  createShadowVelvetStormUltimate,
  createStarlightRainUltimate,
  createSunflowerRadianceUltimate,
  createTropicalWaveUltimate,
  createWaterDragonUltimate,
} from '../shaderVfx';
import { createShaderImpactSphere } from './shaderPrimitives';
import {
  createChainLightning,
  createLightningTrail,
  createSkyThunderStrike,
  createThunderAuraBurst,
  createThunderDomain,
  ThunderVfxTextures,
} from '../thunderVfx';
import type { VfxSystem } from '../vfxSystem';

/** Ultimates, lightning, charge and elemental reactions. */
export class ArcaneVfx {
  constructor(private readonly vfx: VfxSystem) {}

  /** Unique Signature Ultimate VFX for all 22 Playable Heroes (19 Female + 3 Male)! */
  spawnUniqueUltimateVfx(kind: UltimateKind, center: THREE.Vector3, radius: number, colorHex: number): void {
    const gy = this.vfx.groundY(center.x, center.z);
    if (kind === 'thunder_ancestor') {
      this.spawnThunderDomain(center, radius, 2.75, colorHex);
      return;
    }
    const handle =
      kind === 'frost_domain'
        ? createFrostDomainUltimate(center, gy, radius)
        : kind === 'phoenix_flame'
          ? createPhoenixFlameUltimate(center, gy, radius)
          : kind === 'lotus_bloom'
            ? createLotusBloomUltimate(center, gy, radius)
            : kind === 'water_dragon'
              ? createWaterDragonUltimate(center, gy, radius)
              : kind === 'blood_moon'
                ? createBloodMoonUltimate(center, gy, radius)
                : kind === 'golden_meteor'
                  ? createGoldenMeteorUltimate(center, gy, radius)
                  : kind === 'cat_flash_dance'
                    ? createCatFlashDanceUltimate(center, gy, radius)
                    : kind === 'tropical_wave'
                      ? createTropicalWaveUltimate(center, gy, radius)
                      : kind === 'ocean_breeze_vortex'
                        ? createOceanBreezeVortexUltimate(center, gy, radius)
                        : kind === 'nine_tail_fox_fire'
                          ? createNineTailFoxFireUltimate(center, gy, radius)
                          : kind === 'dream_butterfly_storm'
                            ? createDreamButterflyStormUltimate(center, gy, radius)
                            : kind === 'sunflower_radiance'
                              ? createSunflowerRadianceUltimate(center, gy, radius)
                              : kind === 'shadow_velvet_storm'
                                ? createShadowVelvetStormUltimate(center, gy, radius)
                                : kind === 'bikini_tidal_bloom'
                                  ? createBikiniTidalBloomUltimate(center, gy, radius)
                                  : kind === 'midnight_cat_inferno'
                                    ? createMidnightCatInfernoUltimate(center, gy, radius)
                                    : kind === 'sakura_charm_tempest'
                                      ? createSakuraCharmTempestUltimate(center, gy, radius)
                                      : kind === 'amethyst_blade_sanctum'
                                        ? createAmethystBladeSanctumUltimate(center, gy, radius)
                                        : kind === 'phoenix_empress_ascension'
                                          ? createPhoenixEmpressAscensionUltimate(center, gy, radius)
                                          : kind === 'abyssal_empress_domain'
                                            ? createAbyssalEmpressDomainUltimate(center, gy, radius)
                                            : kind === 'kimono_iaido'
                                          ? createKimonoIaidoUltimate(center, gy, radius)
                                          : kind === 'dragon_emperor_seal'
                                            ? createDragonEmperorSealUltimate(center, gy, radius)
                                            : kind === 'abyss_armor_breaker'
                                              ? createAbyssArmorBreakerUltimate(center, gy, radius)
                                              : kind === 'wind_blade_storm'
                                                ? createOceanBreezeVortexUltimate(center, gy, radius)
                                                : kind === 'school_sakura_barrage'
                                                  ? createSakuraCharmTempestUltimate(center, gy, radius)
                                                  : kind === 'bushido_thunder_fang'
                                                    ? createKimonoIaidoUltimate(center, gy, radius)
                                                    : kind === 'summer_spike_tsunami'
                                                      ? createTropicalWaveUltimate(center, gy, radius)
                                                      : kind === 'neon_punk_shockwave'
                                                        ? createAmethystBladeSanctumUltimate(center, gy, radius)
                                                        : kind === 'crimson_velvet_burst'
                                                          ? createBloodMoonUltimate(center, gy, radius)
                                                          : kind === 'violet_acrobat_nova'
                                                            ? createShadowVelvetStormUltimate(center, gy, radius)
                                                            : kind === 'candy_dream_vortex'
                                                              ? createDreamButterflyStormUltimate(center, gy, radius)
                                                              : kind === 'ninefold_wraith_eclipse'
                                                                ? createNineTailFoxFireUltimate(center, gy, radius)
                                                                : kind === 'snowberry_frost_bloom'
                                                                  ? createFrostDomainUltimate(center, gy, radius)
                                                                  : kind === 'vampire_crimson_domain'
                                                                    ? createAbyssalEmpressDomainUltimate(center, gy, radius)
                                                                    : kind === 'hoodie_azure_pulse'
                                                                      ? createWaterDragonUltimate(center, gy, radius)
                                                                      : createStarlightRainUltimate(center, gy, radius);
    this.vfx.scene.add(handle.group);
    this.vfx.effects.push({
      obj: handle.group,
      elapsed: 0,
      duration: handle.duration,
      update: handle.update,
    });
    const sphere = createShaderImpactSphere(center, radius * 0.55, colorHex, 0.55);
    this.vfx.scene.add(sphere.group);
    this.vfx.effects.push({
      obj: sphere.group,
      elapsed: 0,
      duration: sphere.duration,
      update: sphere.update,
    });
  }

  getThunderTextures(): ThunderVfxTextures {
    return {
      spark01: this.vfx.assets.getVfxTexture('spark_01'),
      spark04: this.vfx.assets.getVfxTexture('spark_04'),
      spark05: this.vfx.assets.getVfxTexture('spark_05'),
      spark06: this.vfx.assets.getVfxTexture('spark_06'),
      scorch01: this.vfx.assets.getVfxTexture('scorch_01'),
      scorch02: this.vfx.assets.getVfxTexture('scorch_02'),
      scorch03: this.vfx.assets.getVfxTexture('scorch_03'),
      magic04: this.vfx.assets.getVfxTexture('magic_04'),
      magic05: this.vfx.assets.getVfxTexture('magic_05'),
      smoke07: this.vfx.assets.getVfxTexture('smoke_07'),
      flare01: this.vfx.assets.getVfxTexture('flare_01'),
      light02: this.vfx.assets.getVfxTexture('light_02'),
    };
  }

  spawnLightningBolt(target: THREE.Vector3, color = 0xa855f7, scale = 1.0, withFlashLight = true): void {
    const gy = this.vfx.groundY(target.x, target.z);
    const handle = createSkyThunderStrike(target, gy, color, scale, withFlashLight, this.getThunderTextures());
    this.vfx.scene.add(handle.group);
    this.vfx.spawnShockwave(target, 3.6 * scale, color, 0.48);

    this.vfx.effects.push({
      obj: handle.group,
      elapsed: 0,
      duration: handle.duration,
      update: (t, dt) => handle.update(t, dt),
    });
  }

  /** Lôi Xích Liên Hoàn: Jagged Chain Lightning jumping across multiple 3D points! */
  spawnChainLightning(points: readonly THREE.Vector3[], color = 0x38bdf8): void {
    if (points.length < 2) return;
    const handle = createChainLightning(points, color, this.getThunderTextures());
    this.vfx.scene.add(handle.group);
    this.vfx.effects.push({
      obj: handle.group,
      elapsed: 0,
      duration: handle.duration,
      update: (t, dt) => handle.update(t, dt),
    });
  }

  /** Lôi Tổ Lôi Vực: Rotating Textured Arcane Thunder Storm Domain with rising electric arcs! */
  spawnThunderDomain(center: THREE.Vector3, radius = 8.5, duration = 2.6, color = 0xa855f7): void {
    const gy = this.vfx.groundY(center.x, center.z);
    const handle = createThunderDomain(center, gy, radius, duration, color, this.getThunderTextures());
    this.vfx.scene.add(handle.group);
    this.vfx.effects.push({
      obj: handle.group,
      elapsed: 0,
      duration: handle.duration,
      update: (t, dt) => handle.update(t, dt),
    });
  }

  /** Lôi Quang Hộ Thể: Crackling electric aura bursting around the hero! */
  spawnThunderAuraBurst(origin: THREE.Vector3, color = 0x38bdf8): void {
    const handle = createThunderAuraBurst(origin, color, this.getThunderTextures());
    this.vfx.scene.add(handle.group);
    this.vfx.effects.push({
      obj: handle.group,
      elapsed: 0,
      duration: handle.duration,
      update: (t, dt) => handle.update(t, dt),
    });
  }

  /** Lôi Ảnh Thuấn Bộ: Jagged electric trail connecting dash start & end! */
  spawnLightningTrail(from: THREE.Vector3, to: THREE.Vector3, color = 0x38bdf8): void {
    const handle = createLightningTrail(from, to, color, this.getThunderTextures());
    this.vfx.scene.add(handle.group);
    this.vfx.effects.push({
      obj: handle.group,
      elapsed: 0,
      duration: handle.duration,
      update: (t, dt) => handle.update(t, dt),
    });
  }

  /** Genshin-style Elemental Particles / Orbs bursting out of enemies and homing gracefully into the heroine! */
  spawnElementalOrbs(
    origin: THREE.Vector3,
    count: number,
    colorHex: number,
    energyEach = 7,
    mpEach = 4
  ): void {
    for (let i = 0; i < count; i++) {
      if (this.vfx.energyOrbs.length >= 24) break;
      const g = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.18, 0),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 8, 8),
        new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      g.add(glow, core);
      const startPos = origin.clone().add(new THREE.Vector3(0, 1.15, 0));
      g.position.copy(startPos);
      this.vfx.scene.add(g);

      const angle = Math.random() * Math.PI * 2;
      const speed = 3.2 + Math.random() * 2.8;
      this.vfx.energyOrbs.push({
        mesh: g,
        position: startPos,
        velocity: new THREE.Vector3(Math.cos(angle) * speed, 3.8 + Math.random() * 2.4, Math.sin(angle) * speed),
        age: 0,
        energyValue: energyEach,
        mpValue: mpEach,
      });
    }
  }

  /** Inward energy vortex motes pulled into the heroine during 3-Tier Charged Skill buildup! */
  spawnChargeInwardBurst(center: THREE.Vector3, colorHex: number, tier: number): void {
    const group = new THREE.Group();
    const count = 8 + tier * 5;
    const radius = 2.6 + tier * 1.1;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const geo = new THREE.OctahedronGeometry(0.1 + tier * 0.025, 0);
    const motes: Array<{ mesh: THREE.Mesh; start: THREE.Vector3; angle: number }> = [];

    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = radius * (0.65 + Math.random() * 0.5);
      const h = 0.25 + Math.random() * 2.2;
      const start = new THREE.Vector3(center.x + Math.cos(a) * r, center.y + h, center.z + Math.sin(a) * r);
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(start);
      group.add(m);
      motes.push({ mesh: m, start, angle: a });
    }
    this.vfx.scene.add(group);
    const target = center.clone().add(new THREE.Vector3(0, 1.25, 0));

    this.vfx.effects.push({
      obj: group,
      elapsed: 0,
      duration: 0.36,
      update: (t) => {
        const ease = t * t;
        for (const p of motes) {
          p.mesh.position.lerpVectors(p.start, target, ease);
          p.mesh.scale.setScalar(1.1 - t * 0.7);
        }
        mat.opacity = 0.9 * (1 - t * 0.6);
      },
    });
  }

  /** Colossal piercing Thunder Emperor Beam + Ground Cleave for Released Charged Skill! */
  spawnChargedThunderBeam(
    origin: THREE.Vector3,
    yaw: number,
    length: number,
    width: number,
    colorHex: number,
    tier: number
  ): void {
    const group = new THREE.Group();
    const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    group.position.set(origin.x, origin.y + 1.15, origin.z);
    group.rotation.y = yaw;

    // Inner brilliant white plasma core
    const coreGeo = new THREE.CylinderGeometry(width * 0.14, width * 0.24, length, 10, 1, true);
    coreGeo.rotateX(Math.PI / 2);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.z = length * 0.5;
    group.add(core);

    // Outer electric aura sheath
    const outerGeo = new THREE.CylinderGeometry(width * 0.34, width * 0.52, length, 12, 1, true);
    outerGeo.rotateX(Math.PI / 2);
    const outerMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outer = new THREE.Mesh(outerGeo, outerMat);
    outer.position.z = length * 0.5;
    group.add(outer);

    // Sweeping horizontal crescent wave riding down the beam
    const waveGeo = new THREE.TorusGeometry(width * 0.55, 0.14 + tier * 0.04, 8, 20, Math.PI);
    const waveMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const wave = new THREE.Mesh(waveGeo, waveMat);
    wave.rotation.x = Math.PI / 2;
    wave.rotation.z = -Math.PI / 2;
    group.add(wave);

    this.vfx.scene.add(group);
    const duration = 0.42 + tier * 0.1;

    this.vfx.effects.push({
      obj: group,
      elapsed: 0,
      duration,
      update: (t) => {
        const shrink = 1 - t * 0.72;
        core.scale.set(shrink, shrink, 1);
        outer.scale.set(1 + t * 0.4, 1 + t * 0.4, 1);
        wave.position.z = length * Math.min(1, t * 1.45);
        wave.scale.setScalar(1 + t * 0.55);
        coreMat.opacity = 0.96 * (1 - t);
        outerMat.opacity = 0.68 * (1 - t);
        waveMat.opacity = 0.92 * (1 - t);
      },
    });

    // Sequential sky lightning strikes along the cleave lane!
    const bolts = Math.max(1, tier === 3 ? 5 : tier === 2 ? 3 : 1);
    for (let i = 0; i < bolts; i++) {
      const dist = (length / (bolts + 0.5)) * (i + 0.85);
      const p = origin.clone().addScaledVector(dir, dist);
      this.spawnLightningBolt(p, i % 2 === 0 ? colorHex : 0xa855f7, 0.95 + tier * 0.22, i === 0 || i === bolts - 1);
    }
    this.vfx.spawnShockwave(origin, 3.2 + tier * 1.4, colorHex, 0.55);
  }

  /** Spectacular Elemental Reaction visual burst (all 9 Genshin Reactions with GLSL Fresnel Spheres!) */
  spawnElementalReactionVfx(position: THREE.Vector3, reactionId: string, colorHex: number): void {
    this.vfx.spawnShockwave(position, reactionId === 'overload' || reactionId === 'bloom' ? 6.0 : 4.6, colorHex, 0.52);
    const sphere = createShaderImpactSphere(position, reactionId === 'overload' ? 3.4 : 2.5, colorHex, 0.42);
    this.vfx.scene.add(sphere.group);
    this.vfx.effects.push({ obj: sphere.group, elapsed: 0, duration: sphere.duration, update: sphere.update });
    this.vfx.spawnBurst(position.clone().add(new THREE.Vector3(0, 1.1, 0)), colorHex, 20);
    if (reactionId === 'overload') {
      this.vfx.spawnShockwave(position, 4.2, 0xf97316, 0.38);
      this.spawnThunderAuraBurst(position, 0xfb7185);
    } else if (reactionId === 'aggravate' || reactionId === 'superconduct' || reactionId === 'electro_charged') {
      this.spawnThunderAuraBurst(position, colorHex);
    } else if (reactionId === 'melt' || reactionId === 'vaporize') {
      this.vfx.spawnShockwave(position, 3.8, 0x38bdf8, 0.4);
    } else if (reactionId === 'freeze') {
      this.vfx.spawnShockwave(position, 4.4, 0xa5f3fc, 0.65);
    }
  }
}
