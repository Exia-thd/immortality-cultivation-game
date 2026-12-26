import * as THREE from 'three';
import { ELEMENT_BADGES } from '../../core/genshinMechanics';
import { EnemyEntity } from '../../game/enemyController';
import type { HudManager } from '../hudManager';
import { FloatingText } from '../hudManager';

const ENEMY_BAR_LIFT = '-100%';

/** Moves by transform: changing left/top makes the browser lay out and repaint the HUD every frame. */
function screenTransform(proj: THREE.Vector3, w: number, h: number, lift: string): string {
  return `translate3d(${((proj.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-proj.y * 0.5 + 0.5) * h).toFixed(1)}px, 0) translate(-50%, ${lift})`;
}

/** Enemy bars, floating numbers, lock reticle and toasts. */
export class WorldOverlays {
  readonly activeToasts: Array<{ key: string; el: HTMLDivElement; timer: number }> = [];
  readonly floatingTexts: FloatingText[] = [];
  readonly enemyBarMap = new Map<
    string,
    {
      el: HTMLDivElement;
      fillEl: HTMLElement;
      postureEl: HTMLElement | null;
      badgeEl: HTMLElement | null;
      lastWidth: string;
      lastPostureWidth: string;
      lastBroken: boolean;
      lastBadge: string;
      visible: boolean;
    }
  >();
  readonly projVec = new THREE.Vector3();
  readonly activeEnemyIds = new Set<string>();

  constructor(private readonly hud: HudManager) {}

  spawnFloatingNumber(worldPos: THREE.Vector3, text: string, color = '#ffffff', size = 18): void {
    const el = document.createElement('div');
    el.className = 'damage-float';
    el.textContent = text;
    el.style.color = color;
    el.style.fontSize = `${size}px`;
    this.hud.worldLayer.appendChild(el);
    this.floatingTexts.push({
      el,
      worldPos: worldPos.clone(),
      age: 0,
      maxAge: 0.9,
    });
  }

  updateWorldOverlays(
    dt: number,
    camera: THREE.Camera,
    enemies: readonly EnemyEntity[],
    lockedEnemy: EnemyEntity | null = null
  ): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const proj = this.projVec;

    // Naraka / AAA Lock-On target reticle projected smoothly onto locked enemy chest!
    if (lockedEnemy && lockedEnemy.state !== 'dead') {
      proj
        .set(
          lockedEnemy.position.x,
          lockedEnemy.position.y + lockedEnemy.archetype.targetHeight * 0.58,
          lockedEnemy.position.z
        )
        .project(camera);
      if (proj.z <= 1) {
        this.hud.lockReticleEl.classList.remove('hidden');
        this.hud.lockReticleEl.style.left = `${(proj.x * 0.5 + 0.5) * w}px`;
        this.hud.lockReticleEl.style.top = `${(-proj.y * 0.5 + 0.5) * h}px`;
      } else {
        this.hud.lockReticleEl.classList.add('hidden');
      }
    } else {
      this.hud.lockReticleEl.classList.add('hidden');
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.age += dt;
      f.worldPos.y += dt * 1.45;
      if (f.age >= f.maxAge) {
        f.el.remove();
        this.floatingTexts.splice(i, 1);
        continue;
      }
      proj.copy(f.worldPos).project(camera);
      if (proj.z > 1) {
        f.el.style.display = 'none';
      } else {
        f.el.style.display = 'block';
        f.el.style.transform = screenTransform(proj, w, h, '-50%');
        f.el.style.opacity = String(1 - f.age / f.maxAge);
      }
    }

    const activeIds = this.activeEnemyIds;
    activeIds.clear();
    const camPos = camera.position;
    for (const e of enemies) {
      if (e.state === 'dead' || e.archetype.isBoss) continue;
      // Fast distance check BEFORE creating DOM nodes or projecting 3D -> 2D!
      const dx = camPos.x - e.position.x;
      const dy = camPos.y - e.position.y;
      const dz = camPos.z - e.position.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      let rec = this.enemyBarMap.get(e.id);
      if (distSq > 26 * 26) {
        if (rec && rec.visible) {
          rec.el.style.display = 'none';
          rec.visible = false;
        }
        if (rec) activeIds.add(e.id);
        continue;
      }

      activeIds.add(e.id);
      if (!rec) {
        const bar = document.createElement('div');
        bar.className = 'enemy-hp-float';
        const nameCol = e.isHeartDemon ? '#c084fc' : e.archetype.isMiniBoss ? '#e879f9' : e.eliteAffix ? '#fdba74' : '#f8fafc';
        bar.innerHTML = `<div class="enemy-hp-name" style="color:${nameCol}"><span class="enemy-hp-label"></span><span class="enemy-aura-badge"></span></div><div class="enemy-hp-bar"><div class="enemy-hp-fill"></div></div><div class="enemy-posture-bar"><div class="enemy-posture-fill"></div></div>`;
        const nameLabel = bar.querySelector('.enemy-hp-label');
        if (nameLabel) nameLabel.textContent = e.displayName;
        this.hud.worldLayer.appendChild(bar);
        rec = {
          el: bar,
          fillEl: bar.querySelector('.enemy-hp-fill') as HTMLElement,
          postureEl: bar.querySelector('.enemy-posture-fill') as HTMLElement | null,
          badgeEl: bar.querySelector('.enemy-aura-badge') as HTMLElement | null,
          lastWidth: '',
          lastPostureWidth: '',
          lastBroken: false,
          lastBadge: '',
          visible: true,
        };
        this.enemyBarMap.set(e.id, rec);
      }

      proj
        .set(e.position.x, e.position.y + e.archetype.targetHeight + 0.38, e.position.z)
        .project(camera);
      if (proj.z > 1) {
        if (rec.visible) {
          rec.el.style.display = 'none';
          rec.visible = false;
        }
      } else {
        if (!rec.visible) {
          rec.el.style.display = 'block';
          rec.visible = true;
        }
        rec.el.style.transform = screenTransform(proj, w, h, ENEMY_BAR_LIFT);
        const widthStr = `${Math.max(0, (e.hp / e.maxHp) * 100).toFixed(1)}%`;
        if (rec.lastWidth !== widthStr) {
          rec.fillEl.style.width = widthStr;
          rec.lastWidth = widthStr;
        }
        if (rec.postureEl) {
          const pStr = `${Math.min(100, (e.posture.posture / Math.max(1, e.posture.maxPosture)) * 100).toFixed(1)}%`;
          const isBroken = e.posture.brokenTimer > 0;
          if (rec.lastPostureWidth !== pStr) {
            rec.postureEl.style.width = pStr;
            rec.lastPostureWidth = pStr;
          }
          if (rec.lastBroken !== isBroken) {
            rec.postureEl.classList.toggle('broken', isBroken);
            rec.el.classList.toggle('posture-broken', isBroken);
            rec.lastBroken = isBroken;
          }
        }
        if (rec.badgeEl) {
          const auraIcon = e.auraElement ? ELEMENT_BADGES[e.auraElement].icon : '';
          const shredIcon = e.defShredTimer > 0 ? '💔' : '';
          const burnIcon = e.burningTimer > 0 ? '🔥' : '';
          const badgeStr = `${auraIcon}${shredIcon}${burnIcon}`;
          if (rec.lastBadge !== badgeStr) {
            rec.badgeEl.textContent = badgeStr;
            rec.lastBadge = badgeStr;
          }
        }
      }
    }

    for (const [id, rec] of this.enemyBarMap.entries()) {
      if (!activeIds.has(id)) {
        rec.el.remove();
        this.enemyBarMap.delete(id);
      }
    }
  }

  showToast(message: string): void {
    const dedupKey = message.replace(/[\d.,]+/g, '#').trim().slice(0, 40);
    const existingIdx = this.activeToasts.findIndex((t) => t.key === dedupKey);
    const removeToast = (entry: { key: string; el: HTMLDivElement; timer: number }) => {
      window.clearTimeout(entry.timer);
      entry.el.classList.add('toast-fade-out');
      window.setTimeout(() => entry.el.remove(), 180);
      const idx = this.activeToasts.indexOf(entry);
      if (idx >= 0) this.activeToasts.splice(idx, 1);
    };

    if (existingIdx >= 0) {
      const existing = this.activeToasts[existingIdx];
      existing.el.textContent = message;
      existing.el.classList.remove('toast-fade-out');
      window.clearTimeout(existing.timer);
      existing.timer = window.setTimeout(() => removeToast(existing), 2600);
      return;
    }

    // Minimalist strict cap: at most 4 sleek toast pills visible at once!
    while (this.activeToasts.length >= 4) {
      const oldest = this.activeToasts.shift()!;
      window.clearTimeout(oldest.timer);
      oldest.el.remove();
    }

    const el = document.createElement('div');
    el.className = 'toast-item';
    el.textContent = message;
    this.hud.toastStack.appendChild(el);
    const entry = { key: dedupKey, el, timer: 0 };
    entry.timer = window.setTimeout(() => removeToast(entry), 2600);
    this.activeToasts.push(entry);
  }
}
