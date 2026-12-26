import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { setAtmosphereDirectOutput } from '../../engine/atmosphere';
import { createColorGradePass, createInkEdgePass, GodRaysPass } from '../../engine/postEffects';
import { sharedStyleUniforms } from '../../engine/stylizedShaders';
import { updateCharacterVisibility } from '../../engine/toonCharacter';
import { EFFECT_LEVELS, loadEffectSettings, saveEffectSettings } from '../../engine/vfx/effectSettings';
import { viewDistance } from '../../engine/vfx/stroke/strokeMaterials';
import { GraphicsQualityPreset, TimeOfDayMode } from '../../engine/worldTypes';
import type { GameApp } from '../../game/gameApp';

/**
 * Keeps glows, light beams, grass and cut-out leaves out of the AO depth/normal pass: it draws
 * every mesh as solid, so a light beam would otherwise get a dark outline.
 */
function limitAoToSolids(pass: GTAOPass, scene: THREE.Scene): void {
  const hidden: THREE.Object3D[] = [];
  const solid = (m: THREE.Material): boolean => m.visible && !m.transparent && m.depthWrite && m.alphaTest === 0 && !m.alphaToCoverage;
  const target = pass as unknown as { overrideVisibility: () => void; restoreVisibility: () => void };
  target.overrideVisibility = () => {
    scene.traverseVisible((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) return;
        const m = mesh.material;
        if (mesh.userData.noAo || !(Array.isArray(m) ? m.some(solid) : solid(m))) hidden.push(mesh);
      } else if ((o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite) {
        hidden.push(o);
      }
    });
    for (const o of hidden) o.layers.disable(0);
  };
  target.restoreVisibility = () => {
    for (const o of hidden) o.layers.enable(0);
    hidden.length = 0;
  };
}

/** Post-processing chain, quality presets, HDRI sky and resizing. */
export class RenderSystem {
  private readonly effects = loadEffectSettings();
  composer: EffectComposer | null = null;
  gtaoPass: GTAOPass | null = null;
  bloomPass: UnrealBloomPass | null = null;
  colorGradePass: ShaderPass | null = null;
  smaaPass: SMAAPass | null = null;
  godRaysPass: GodRaysPass | null = null;
  inkEdgePass: ShaderPass | null = null;

  constructor(private readonly app: GameApp) {}

  ensureUltraComposer(): void {
    if (this.composer) return;
    const dpr = this.app.renderer.getPixelRatio();
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const physW = Math.max(1, Math.floor(w * dpr));
    const physH = Math.max(1, Math.floor(h * dpr));

    // Standard non-MSAA HalfFloat HDR EffectComposer (avoids Intel UHD / ANGLE D3D11 MSAA-FBO + Bloom black-screen corruption!)
    this.composer = new EffectComposer(this.app.renderer);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.composer.addPass(new RenderPass(this.app.scene, this.app.camera));

    try {
      const gtaoW = Math.max(1, Math.floor(physW * 0.5));
      const gtaoH = Math.max(1, Math.floor(physH * 0.5));
      this.gtaoPass = new GTAOPass(this.app.scene, this.app.camera, gtaoW, gtaoH);
      this.gtaoPass.output = GTAOPass.OUTPUT.Default;
      this.gtaoPass.updateGtaoMaterial({
        radius: 0.42,
        distanceExponent: 1.8,
        thickness: 1.0,
        scale: 1.0,
        samples: 6,
        distanceFallOff: 0.9,
        screenSpaceRadius: false,
      });
      this.gtaoPass.blendIntensity = 0.62;
      limitAoToSolids(this.gtaoPass, this.app.scene);
      this.gtaoPass.enabled = this.app.graphicsQuality === 'ultra';
      this.composer.addPass(this.gtaoPass);
      this.inkEdgePass = createInkEdgePass(this.app.camera, this.gtaoPass.depthTexture, this.gtaoPass.normalTexture);
      this.inkEdgePass.enabled = this.gtaoPass.enabled;
      this.composer.addPass(this.inkEdgePass);
    } catch {
      this.gtaoPass = null;
    }

    this.godRaysPass = new GodRaysPass(this.app.camera, physW, physH);
    this.composer.addPass(this.godRaysPass);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(physW * 0.5)), Math.max(1, Math.floor(physH * 0.5))),
      0.22,
      0.48,
      0.94
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
    this.colorGradePass = createColorGradePass();
    this.composer.addPass(this.colorGradePass);
    this.smaaPass = new SMAAPass(physW, physH);
    this.composer.addPass(this.smaaPass);
  }

  renderScene(): void {
    if (this.effects.calm) sharedStyleUniforms.uImpactPulse.value = 0;
    viewDistance.value = this.app.camera.position.distanceTo(this.app.playerPos);
    updateCharacterVisibility(this.app.camera, this.app.graphicsQuality !== 'fast');
    if (this.app.graphicsQuality === 'ultra' || this.app.graphicsQuality === 'balanced') {
      this.ensureUltraComposer();
      if (this.gtaoPass) this.gtaoPass.enabled = this.app.graphicsQuality === 'ultra';
      if (this.inkEdgePass) this.inkEdgePass.enabled = this.app.graphicsQuality === 'ultra';
      if (this.godRaysPass) {
        this.godRaysPass.strength = this.app.world?.godRays ?? 0;
        this.godRaysPass.sunDirection.copy(sharedStyleUniforms.uSunDir.value);
      }
      this.composer!.render();
    } else {
      // Fast preset: Direct Native WebGL2 Hardware MSAA (zero post-processing FBO overhead!)
      this.app.renderer.render(this.app.scene, this.app.camera);
    }
  }

  /**
   * Compiles the shaders of everything in the scene side by side, for the target `renderScene` draws
   * to. Drawing straight away would compile them one after the other.
   */
  async compileScene(): Promise<void> {
    const { renderer, scene, camera } = this.app;
    if (this.app.graphicsQuality !== 'fast') this.ensureUltraComposer();
    renderer.setRenderTarget(this.app.graphicsQuality === 'fast' ? null : this.composer!.readBuffer);
    const ready = renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
    await ready;
  }

  applyGraphicsQuality(showToast: boolean): void {
    const rawDpr = window.devicePixelRatio || 1;
    const targetDpr =
      this.app.graphicsQuality === 'ultra'
        ? Math.min(rawDpr, 1.35)
        : this.app.graphicsQuality === 'balanced'
          ? Math.min(rawDpr, 1.15)
          : 1.0;
    setAtmosphereDirectOutput(this.app.graphicsQuality === 'fast');
    this.applyEffectSettings();
    this.app.renderer.setPixelRatio(targetDpr);
    this.app.renderer.shadowMap.enabled = this.app.graphicsQuality !== 'fast';
    if (this.app.graphicsQuality !== 'fast') {
      this.ensureUltraComposer();
      if (this.gtaoPass) this.gtaoPass.enabled = this.app.graphicsQuality === 'ultra';
    }
    this.handleResize();
    this.app.world?.setGraphicsQuality?.(this.app.graphicsQuality);
    this.app.hud.setGraphicsQualityLabel(this.app.graphicsQuality);

    if (showToast) {
      const msg: Record<GraphicsQualityPreset, string> = {
        fast: '⚡ Đồ họa: Mượt',
        balanced: '✨ Đồ họa: Cân bằng',
        ultra: '💎 Đồ họa: Cực đẹp (cần GPU rời)',
      };
      this.app.hud.showToast(msg[this.app.graphicsQuality]);
    }
  }

  private applyEffectSettings(): void {
    this.app.vfx.configure(this.effects, this.app.graphicsQuality === 'fast' ? 0.6 : 1);
    this.app.cameraRig.shakeScale = this.effects.calm ? 0.2 : 1;
    this.app.hud.setEffectLabels(this.effects);
  }

  cycleEffectLevel(): void {
    this.effects.level = EFFECT_LEVELS[(EFFECT_LEVELS.indexOf(this.effects.level) + 1) % EFFECT_LEVELS.length];
    saveEffectSettings(this.effects);
    this.applyEffectSettings();
  }

  toggleCalmEffects(): void {
    this.effects.calm = !this.effects.calm;
    saveEffectSettings(this.effects);
    this.applyEffectSettings();
  }

  toggleGraphicsQuality(): GraphicsQualityPreset {
    const order: GraphicsQualityPreset[] = ['balanced', 'ultra', 'fast'];
    this.app.graphicsQuality = order[(order.indexOf(this.app.graphicsQuality) + 1) % order.length];
    this.applyGraphicsQuality(true);
    try {
      localStorage.setItem('thanh-van-gfx-v2', this.app.graphicsQuality);
    } catch {
      // Ignore
    }
    return this.app.graphicsQuality;
  }

  async applyHdriSky(timeOfDay: TimeOfDayMode): Promise<void> {
    const hdri = await this.app.assets.loadHdriEnvironment(timeOfDay, this.app.renderer);
    if (!hdri) return;
    if (this.app.world?.isOpenWorld) {
      this.app.scene.background = hdri.skyTexture;
      this.app.scene.backgroundBlurriness = 0.04;
      this.app.scene.backgroundIntensity = timeOfDay === 'night' ? 0.68 : timeOfDay === 'sunset' ? 0.92 : 1.05;
    }
    this.app.scene.environment = hdri.envMap;
    this.app.scene.environmentIntensity = timeOfDay === 'night' ? 0.28 : timeOfDay === 'sunset' ? 0.50 : 0.62;
  }

  handleResize(): void {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const dpr = this.app.renderer.getPixelRatio();
    const physW = Math.max(1, Math.floor(w * dpr));
    const physH = Math.max(1, Math.floor(h * dpr));
    this.app.camera.aspect = w / h;
    this.app.camera.updateProjectionMatrix();
    this.app.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
    }
    if (this.gtaoPass) {
      // Keep GTAO at crisp half-res (4x faster AO pass with smooth Poisson denoising!)
      this.gtaoPass.setSize(Math.max(1, Math.floor(physW * 0.5)), Math.max(1, Math.floor(physH * 0.5)));
    }
    this.inkEdgePass?.uniforms.uTexel.value.set(1 / physW, 1 / physH);
    if (this.bloomPass) {
      this.bloomPass.setSize(Math.max(1, Math.floor(physW * 0.5)), Math.max(1, Math.floor(physH * 0.5)));
    }
  }
}
