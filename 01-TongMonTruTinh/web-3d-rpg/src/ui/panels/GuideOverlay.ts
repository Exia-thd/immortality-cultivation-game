import * as THREE from 'three';
import type { Lesson } from '../../core/cultivation/lessons';
import { tr } from '../../core/i18n';
import { boundName, relabelKey } from '../../core/keybinds';
import { el } from './dom';

export interface PointerTarget {
  x: number;
  y: number;
  z: number;
  color: string;
  label: string;
  /** Length of the way there when it is not a straight line. */
  distance?: number;
}

/** The lesson strip above the hotbar and the arrow that leads to the current objective. */
export class GuideOverlay {
  private readonly card = el('div', 'lesson-card');
  private readonly pointer = el('div', 'goal-pointer');
  private readonly arrow = el('div', 'goal-arrow');
  private readonly range = el('div', 'goal-range');
  private readonly v = new THREE.Vector3();
  private lastRange = '';

  constructor(host: HTMLElement) {
    this.card.hidden = true;
    this.pointer.hidden = true;
    this.card.setAttribute('role', 'status');
    this.pointer.append(this.arrow, this.range);
    host.append(this.card, this.pointer);
  }

  setHidden(hidden: boolean): void {
    this.card.classList.toggle('lesson-away', hidden);
    if (hidden) this.pointer.hidden = true;
  }

  showLesson(l: Lesson | null): void {
    this.card.hidden = !l;
    if (!l) return;
    const keys = el('div', 'lesson-keys');
    for (const k of l.keys) keys.append(el('span', 'kbd', k === 'Chuột trái' ? tr('Chuột trái', 'Left click') : k === 'Giữ 5' ? `${tr('Giữ', 'Hold')} ${boundName('Digit5')}` : relabelKey(k)));
    const words = el('div', 'lesson-words');
    words.append(el('strong', '', tr(l.title.vi, l.title.en)), el('span', '', tr(l.body.vi, l.body.en)));
    this.card.classList.remove('lesson-done');
    this.card.classList.toggle('lesson-urgent', Boolean(l.urgent));
    this.card.replaceChildren(keys, words);
  }

  praise(): void {
    this.card.classList.add('lesson-done');
  }

  /** Over the target while it is on screen, otherwise at the edge, turned towards it. */
  point(t: PointerTarget | null, camera: THREE.Camera, from: THREE.Vector3): void {
    const away = t ? (t.distance ?? Math.hypot(t.x - from.x, t.z - from.z)) : 0;
    if (!t || away < 7) {
      this.pointer.hidden = true;
      return;
    }
    const w = window.innerWidth;
    const h = window.innerHeight;
    const v = this.v.set(t.x, t.y, t.z).applyMatrix4(camera.matrixWorldInverse);
    const behind = v.z > -0.1;
    v.applyMatrix4(camera.projectionMatrix);
    // Behind the camera the projection is mirrored, and always belongs at the lower edge.
    let x = behind ? -v.x : v.x;
    let y = behind ? -Math.abs(v.y) - 1 : v.y;
    const limitX = 1 - 150 / w;
    const limitY = 1 - 300 / h;
    const over = Math.max(Math.abs(x) / limitX, Math.abs(y) / Math.max(0.2, limitY));
    const outside = behind || over > 1;
    if (outside) {
      x /= over;
      y /= over;
    }
    let px = (x * 0.5 + 0.5) * w;
    let py = (-y * 0.5 + 0.5) * h;
    // Clear of the hero and quest column on the left and the minimap on the right.
    if (py < 350) px = Math.max(px, Math.min(290, w * 0.4));
    if (px > w - 190) py = Math.max(py, 215);
    this.pointer.hidden = false;
    this.pointer.style.color = t.color;
    this.pointer.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%)`;
    this.arrow.style.transform = `rotate(${outside ? Math.atan2(x * w, y * h).toFixed(3) : Math.PI.toFixed(3)}rad)`;
    const text = `${t.label ? `${t.label} · ` : ''}${away >= 1000 ? `${(away / 1000).toFixed(1)} km` : `${Math.round(away)} m`}`;
    if (text !== this.lastRange) this.range.textContent = this.lastRange = text;
  }
}
