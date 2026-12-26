import * as THREE from 'three';
import { disposeSkeletons } from '../../engine/disposal';
import { releaseMaterial } from '../../engine/shaderStability';
import { getOutfitById } from '../../core/outfitCatalog';
import { HeroClassId } from '../../core/types';
import { HERO_CLASSES } from '../../data/heroes/index';
import { BLADE_FORMS } from '../../data/bladeForms';
import { CharacterAnimator } from '../../engine/animator';
import { CharacterModelKey } from '../../data/assetManifest';
import { ATTACK_SWINGS, type SwingId } from '../../data/attackSwings';
import { HengdaoWeapon } from '../../engine/hengdaoWeapon';
import { applyOutfitStylingToCharacter } from '../../engine/outfitApplier';
import { createContactShadowMesh, createEnergyShieldMaterial } from '../../engine/stylizedShaders';
import type { GameApp } from '../../game/gameApp';

/** Spawns the hero model, mounts the weapon, loads custom VRM files. */
export class AvatarSystem {
  handGripSocket: THREE.Group | null = null;
  backMountSocket: THREE.Group | null = null;
  previewDebounceTimer: number | null = null;
  avatarSpawnSeq = 0;
  previewLoadChain: Promise<void> = Promise.resolve();

  constructor(private readonly app: GameApp) {}

  /**
   * Debounced, serialized, race-free Title Screen hero preview switcher:
   * - Clicking rapidly across 10+ heroes ONLY loads the final hero you land on (zero parallel 30MB VRM pile-ups!)
   * - Automatically evicts previously previewed VRMs so RAM/VRAM never explodes!
   */
  requestPreviewClass(classId: HeroClassId): void {
    const seq = ++this.avatarSpawnSeq;
    if (this.previewDebounceTimer !== null) {
      window.clearTimeout(this.previewDebounceTimer);
      this.previewDebounceTimer = null;
    }

    const cls = HERO_CLASSES[classId];
    const outfit = getOutfitById(this.app.wardrobe.equippedByHero[classId]);
    const activeModelKey = outfit ? outfit.baseModelKey : cls.modelKey;

    if (this.app.assets.isCharacterLoaded(activeModelKey)) {
      this.app.hud.hidePreviewLoading();
      void this.spawnPlayerAvatar(classId, seq, true);
      return;
    }

    // Show Xianxia 3D Summon Loading Card INSTANTLY and hide previous model so transition feels intentional & silky!
    this.app.hud.showPreviewLoading(classId);
    if (this.app.playerRoot) {
      this.app.playerRoot.visible = false;
    }

    this.previewDebounceTimer = window.setTimeout(() => {
      this.previewDebounceTimer = null;
      if (seq !== this.avatarSpawnSeq || this.app.mode !== 'title') return;

      this.previewLoadChain = this.previewLoadChain
        .catch(() => { })
        .then(async () => {
          if (seq !== this.avatarSpawnSeq || this.app.mode !== 'title') return;
          // Give WebView2 1 clean animation frame to paint the loading card before parsing GLB
          await new Promise<void>((r) => requestAnimationFrame(() => r()));
          if (seq !== this.avatarSpawnSeq || this.app.mode !== 'title') return;
          await this.spawnPlayerAvatar(classId, seq, true);
          if (seq === this.avatarSpawnSeq) {
            this.app.hud.hidePreviewLoading();
            this.app.vfx.spawnShockwave(this.app.playerPos, 2.2, 0x38bdf8, 0.35);
          }
        });
    }, 150);
  }

  async spawnPlayerAvatar(classId: HeroClassId, expectedSeq?: number, previewIdleOnly = false): Promise<void> {
    const mySeq = expectedSeq ?? ++this.avatarSpawnSeq;
    if (expectedSeq === undefined && this.previewDebounceTimer !== null) {
      window.clearTimeout(this.previewDebounceTimer);
      this.previewDebounceTimer = null;
    }

    const cls = HERO_CLASSES[classId];
    const equippedOutfitId = this.app.wardrobe.equippedByHero[classId];
    const outfit = getOutfitById(equippedOutfitId);
    const activeModelKey = outfit ? outfit.baseModelKey : cls.modelKey;
    await this.app.assets.ensureCharactersLoaded([activeModelKey]);

    // Stale request guard: if user already clicked another hero or started the game, discard!
    if (mySeq !== this.avatarSpawnSeq) return;

    // Keep RAM/VRAM strictly bounded when previewing across all 24 VRM heroes!
    const keepKeys = new Set<CharacterModelKey>(this.app.activeZoneCharKeys);
    keepKeys.add(activeModelKey);
    if (this.app.mode !== 'title') for (const key of this.app.warmup.squadModelKeys()) keepKeys.add(key);
    this.app.assets.trimCharacterCache(keepKeys, this.app.mode === 'title' ? 7 : 8);

    if (this.app.hengdao) {
      this.app.hengdao.dispose();
      this.app.hengdao = null;
    }
    if (this.app.playerAuraRing) {
      this.app.playerAuraRing.geometry.dispose();
      releaseMaterial(this.app.playerAuraRing.material as THREE.Material);
      this.app.playerAuraRing = null;
    }
    if (this.app.playerShieldMesh) {
      this.app.playerShieldMesh.geometry.dispose();
      releaseMaterial(this.app.playerShieldMesh.material as THREE.Material);
      this.app.playerShieldMesh = null;
    }
    if (this.app.chargeAuraRing) {
      this.app.chargeAuraRing.geometry.dispose();
      releaseMaterial(this.app.chargeAuraRing.material as THREE.Material);
      this.app.chargeAuraRing = null;
    }
    this.app.playerOutfitAccessory = null;
    if (this.app.playerRoot) {
      this.app.scene.remove(this.app.playerRoot);
      disposeSkeletons(this.app.playerRoot);
      this.app.assets.flushEvictedCharacters(this.app.scene);
    }

    const cloned = this.app.assets.cloneCharacter(activeModelKey, 1.74, previewIdleOnly);
    if (outfit) {
      this.app.playerOutfitAccessory = applyOutfitStylingToCharacter(cloned.model, cloned.backBone, outfit);
    }

    // Wrap character inside a visual tilt group so turning smoothly banks the body without altering world physics
    const outerRoot = new THREE.Group();
    outerRoot.name = 'PlayerRoot';
    const tiltGroup = new THREE.Group();
    tiltGroup.name = 'PlayerVisualTilt';
    tiltGroup.add(cloned.root);
    outerRoot.add(tiltGroup);

    this.app.playerRoot = outerRoot;
    this.app.playerVisualTilt = tiltGroup;
    this.app.playerRoot.position.copy(this.app.playerPos);
    this.app.playerRoot.rotation.y = this.app.playerYaw;
    this.app.scene.add(this.app.playerRoot);

    this.app.playerAnimator = new CharacterAnimator(cloned.model, cloned.animations, 'upright_female');

    this.app.hengdao = new HengdaoWeapon(this.app.scene);
    this.app.hengdao.setForm(this.app.player.bladeForm);
    tiltGroup.add(this.app.hengdao.backHalo);

    this.app.playerRoot.updateMatrixWorld(true);
    this.handGripSocket = null;
    this.backMountSocket = null;

    if (cloned.rightHandBone) {
      const handWorldScale = new THREE.Vector3();
      cloned.rightHandBone.getWorldScale(handWorldScale);
      const invScale = handWorldScale.y > 1e-4 ? 1 / handWorldScale.y : 1;

      const grip = new THREE.Group();
      grip.name = 'HengdaoGripSocket';
      if (cloned.vrmSpec === 'vrm0') {
        // VRM 0.x J_Bip_R_Hand extends along +X (right in -Z-forward frame); seat hilt in palm pointing forward!
        grip.position.set(0.075 * invScale, -0.018 * invScale, 0);
        grip.rotation.set(-Math.PI * 0.5, 0, -Math.PI * 0.05);
      } else if (cloned.vrmSpec === 'vrm1') {
        // VRM 1.0 faces +Z directly: J_Bip_R_Hand extends along -X; seat hilt in palm pointing forward along +Z!
        grip.position.set(-0.075 * invScale, -0.018 * invScale, 0);
        grip.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.05);
      } else {
        grip.position.set(0.015 * invScale, 0.085 * invScale, 0.025 * invScale);
        grip.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.04);
      }
      grip.scale.setScalar(invScale);
      cloned.rightHandBone.add(grip);
      this.handGripSocket = grip;
    }

    // Diagonal Wuxia/Xianxia back sling socket: hilt & crimson tassel rising above right shoulder, blade down-left!
    if (cloned.backBone) {
      const backWorldScale = new THREE.Vector3();
      cloned.backBone.getWorldScale(backWorldScale);
      const backInvScale = backWorldScale.y > 1e-4 ? 1 / backWorldScale.y : 1;

      const backMount = new THREE.Group();
      backMount.name = 'HengdaoBackSocket';
      // Measure backBone's local +Z axis in pure character space (immune to world/title-screen yaw!):
      cloned.root.updateMatrixWorld(true);
      const rootWorldQ = new THREE.Quaternion();
      cloned.root.getWorldQuaternion(rootWorldQ);
      const backWorldQ = new THREE.Quaternion();
      cloned.backBone.getWorldQuaternion(backWorldQ);
      const backRelQ = rootWorldQ.invert().multiply(backWorldQ);
      const localZInChar = new THREE.Vector3(0, 0, 1).applyQuaternion(backRelQ);
      const usePositiveBackZ = localZInChar.z < 0;
      if (usePositiveBackZ) {
        // Local +Z = behind back, +X = right shoulder, +Y = up; +140° Z puts hilt up-right & blade down-left!
        backMount.position.set(0.08 * backInvScale, 0.08 * backInvScale, 0.18 * backInvScale);
        backMount.rotation.set(0.06, 0.12, Math.PI * 0.78);
      } else {
        backMount.position.set(-0.08 * backInvScale, 0.08 * backInvScale, -0.18 * backInvScale);
        backMount.rotation.set(-0.06, -0.12, -Math.PI * 0.78);
      }
      backMount.scale.setScalar(backInvScale);
      cloned.backBone.add(backMount);
      this.backMountSocket = backMount;
    } else {
      const backFallback = new THREE.Group();
      backFallback.name = 'HengdaoBackSocketFallback';
      backFallback.position.set(-0.08, 1.32, -0.2);
      backFallback.rotation.set(0, 0, -Math.PI * 0.78);
      tiltGroup.add(backFallback);
      this.backMountSocket = backFallback;
    }

    // Default stance: gracefully slung diagonally across her back!
    this.app.weaponMount = 'back';
    this.app.weaponDrawTimer = 0;
    this.attachHengdaoTo('back', false);

    // Subtle circular contact shadow under heroine's feet (auto-hides in air/water/GTAO Ultra so zero floating decal!)
    this.app.playerAuraRing = createContactShadowMesh(0.46, 0.34);
    outerRoot.add(this.app.playerAuraRing);

    this.app.playerShieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.32, 24, 18),
      createEnergyShieldMaterial(0xfbbf24)
    );
    this.app.playerShieldMesh.position.y = 1.05;
    this.app.playerShieldMesh.visible = false;
    outerRoot.add(this.app.playerShieldMesh);

    this.app.chargeAuraRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.55, 32),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.app.chargeAuraRing.rotation.x = -Math.PI / 2;
    this.app.chargeAuraRing.position.y = 0.12;
    this.app.chargeAuraRing.visible = false;
    outerRoot.add(this.app.chargeAuraRing);
  }

  async handleLoadCustomVrm(heroId: HeroClassId, buffer: ArrayBuffer, fileName: string): Promise<void> {
    const hero = HERO_CLASSES[heroId];
    try {
      const spec = await this.app.assets.loadCustomVrmFromBuffer(hero.modelKey, buffer);
      if (this.app.player.classId === heroId) {
        await this.spawnPlayerAvatar(heroId);
      }
      this.app.audio.playBreakthrough();
      this.app.hud.showToast(`✨ Đã nạp ${fileName} (${spec.toUpperCase()}) cho ${hero.heroName}!`);
    } catch {
      this.app.hud.showToast('❌ File .vrm không hợp lệ hoặc bị lỗi cấu trúc!');
    }
  }

  async handleRestoreDefaultVrm(heroId: HeroClassId): Promise<void> {
    const hero = HERO_CLASSES[heroId];
    if (this.app.assets.restoreDefaultVrm(hero.modelKey)) {
      if (this.app.player.classId === heroId) {
        await this.spawnPlayerAvatar(heroId);
      }
      this.app.hud.showToast(`↺ Đã khôi phục ngoại hình mặc định cho ${hero.heroName}.`);
    }
  }

  attachHengdaoTo(mount: 'back' | 'hand', withBurst: boolean): void {
    if (!this.app.hengdao) return;
    const targetSocket =
      mount === 'hand' ? (this.handGripSocket ?? this.backMountSocket) : (this.backMountSocket ?? this.handGripSocket);
    if (!targetSocket) return;

    this.app.hengdao.root.removeFromParent();
    targetSocket.add(this.app.hengdao.root);
    this.app.hengdao.setSheathed(mount === 'back');
    this.app.weaponMount = mount;

    if (withBurst) {
      const col = BLADE_FORMS[this.app.player.bladeForm].colorHex;
      this.app.vfx.spawnBurst(this.app.playerPos.clone().add(new THREE.Vector3(0, 1.32, 0)), col, 6);
    }
  }

  /** Plays a sword cut from just before the blade moves, see `ATTACK_SWINGS`. */
  /** The shield takes the colour of the element that raised it. */
  setShieldColor(color: number): void {
    const mat = this.app.playerShieldMesh?.material as THREE.ShaderMaterial | undefined;
    mat?.uniforms.uColor.value.setHex(color);
  }

  playSwing(id: SwingId): void {
    const s = ATTACK_SWINGS[id];
    this.app.playerAnimator?.playOnce(s.clip, s.lock, s.speed, 0.05, s.startAt);
  }

  drawWeaponToHand(keepDrawnSec = 2.6): void {
    this.app.weaponDrawTimer = Math.max(this.app.weaponDrawTimer, keepDrawnSec);
    if (this.app.weaponMount !== 'hand') {
      this.attachHengdaoTo('hand', true);
    }
  }

  toggleWeaponMount(): void {
    if (this.app.player.hp <= 0) return;
    if (this.app.weaponMount === 'back') {
      this.app.weaponDrawTimer = 999; // Keep drawn until player presses F again or attacks reset timer
      this.attachHengdaoTo('hand', true);
      this.app.audio.playDrawSword();
      this.app.hud.showToast('⚔️ Đã rút Trảm Yêu Hoành Đao ra tay!');
    } else {
      this.app.weaponDrawTimer = 0;
      this.attachHengdaoTo('back', true);
      this.app.audio.playDrawSword();
      this.app.hud.showToast('✨ Đã vắt Trảm Yêu Hoành Đao sau lưng!');
    }
  }
}
