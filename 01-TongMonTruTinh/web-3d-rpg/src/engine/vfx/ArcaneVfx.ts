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
import type { VfxSystem } from '../vfxSystem';

/** Ultimates. */
export class ArcaneVfx {
  constructor(private readonly vfx: VfxSystem) {}

  /** Unique Signature Ultimate VFX for all 22 Playable Heroes (19 Female + 3 Male)! */
  spawnUniqueUltimateVfx(kind: UltimateKind, center: THREE.Vector3, radius: number, colorHex: number): void {
    const gy = this.vfx.groundY(center.x, center.z);
    if (kind === 'thunder_ancestor') {
      this.vfx.spawnThunderDomain(center, radius, 2.75, colorHex);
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
}
