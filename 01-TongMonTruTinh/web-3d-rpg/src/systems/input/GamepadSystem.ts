import type { GameApp } from '../../game/gameApp';
import { nextFocus, PAD, padJob, stick, type PadJob } from './gamepad';

const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), .hero-card, .class-card, [role="button"], [tabindex="0"]';
const REPEAT_FIRST = 0.38;
const REPEAT_NEXT = 0.13;

/** Plays the game with a pad by pressing the same keys the keyboard would. */
export class GamepadSystem {
  /** Left stick, -1 to 1; `y` points backwards. */
  readonly move = { x: 0, y: 0 };
  private readonly held = new Map<number, PadJob>();
  private down: boolean[] = [];
  private repeat = 0;
  private lastDirection = '';
  private focused: HTMLElement | null = null;
  private announced = false;

  constructor(private readonly app: GameApp) {
    window.addEventListener('gamepaddisconnected', () => this.release());
  }

  private pad(): Gamepad | null {
    for (const p of navigator.getGamepads?.() ?? []) if (p?.connected && p.mapping === 'standard') return p;
    return null;
  }

  private release(): void {
    for (const job of this.held.values()) this.app.input.releaseJob(job);
    this.held.clear();
    this.down = [];
    this.move.x = this.move.y = 0;
    this.focus(null);
  }

  update(dt: number): void {
    const pad = this.pad();
    if (!pad) {
      if (this.down.length) this.release();
      return;
    }
    const now = pad.buttons.map((b) => b.pressed || b.value > 0.5);
    if (now.some(Boolean)) this.app.audio.unlockAndStartBgm();
    if (!this.announced && now.some(Boolean)) {
      this.announced = true;
      this.app.input.onPadFound();
    }
    const windowOpen = this.app.mode === 'title' || this.app.hud.isModalOpen();
    const left = stick(pad.axes[0] ?? 0, pad.axes[1] ?? 0);
    const right = stick(pad.axes[2] ?? 0, pad.axes[3] ?? 0);
    this.move.x = windowOpen ? 0 : left.x;
    this.move.y = windowOpen ? 0 : left.y;

    if (windowOpen) {
      for (const job of this.held.values()) this.app.input.releaseJob(job);
      this.held.clear();
      this.menu(dt, now, left, right.y);
    } else {
      this.focus(null);
      if (this.app.mode === 'playing') this.play(dt, now, right);
    }
    this.down = now;
  }

  private play(dt: number, now: readonly boolean[], right: { x: number; y: number }): void {
    this.app.cameraRig.turn(right.x * dt * 2.7, right.y * dt * 1.7);
    now.forEach((on, button) => {
      if (on === Boolean(this.down[button]) || button === PAD.RB) return;
      if (on) {
        const job = padJob(button, now[PAD.RB]);
        if (!job) return;
        this.held.set(button, job);
        this.app.input.pressJob(job);
      } else {
        const job = this.held.get(button);
        this.held.delete(button);
        if (job) this.app.input.releaseJob(job);
      }
    });
  }

  private menu(dt: number, now: readonly boolean[], left: { x: number; y: number }, scroll: number): void {
    const host = this.app.hud.isModalOpen() ? this.app.hud.modalEl : this.app.hud.titleEl;
    if (this.focused && !host.contains(this.focused)) this.focus(null);
    const pressed = (b: number): boolean => now[b] && !this.down[b];

    const x = now[PAD.LEFT] || left.x < -0.6 ? -1 : now[PAD.RIGHT] || left.x > 0.6 ? 1 : 0;
    const y = x ? 0 : now[PAD.UP] || left.y < -0.6 ? -1 : now[PAD.DOWN] || left.y > 0.6 ? 1 : 0;
    const direction = x || y ? `${x},${y}` : '';
    this.repeat -= dt;
    if (direction && (direction !== this.lastDirection || this.repeat <= 0)) {
      this.repeat = direction === this.lastDirection ? REPEAT_NEXT : REPEAT_FIRST;
      this.step(host, x, y);
    }
    this.lastDirection = direction;

    if (Math.abs(scroll) > 0.1) this.scroller(host)?.scrollBy(0, scroll * dt * 1100);
    if (pressed(PAD.A)) {
      if (this.app.questUi.isDialogueOpen() && !this.focused) this.app.questUi.handleDialogueKey('KeyE');
      else if (this.focused) this.focused.click();
      else this.step(host, 0, 1);
    } else if (pressed(PAD.B) || pressed(PAD.START) || pressed(PAD.BACK)) {
      this.app.input.escape();
    }
  }

  private items(host: HTMLElement): HTMLElement[] {
    return [...host.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((e) => e.offsetParent !== null);
  }

  private step(host: HTMLElement, dx: number, dy: number): void {
    const f = this.focused;
    if (dx && f instanceof HTMLInputElement && f.type === 'range') {
      if (dx > 0) f.stepUp();
      else f.stepDown();
      f.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    const items = this.items(host).filter((e) => e !== f);
    const i = nextFocus(f?.getBoundingClientRect() ?? null, items.map((e) => e.getBoundingClientRect()), dx, dy);
    if (i >= 0) this.focus(items[i]);
  }

  private focus(target: HTMLElement | null): void {
    if (target === this.focused) return;
    this.focused?.classList.remove('pad-focus');
    this.focused = target;
    target?.classList.add('pad-focus');
    target?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  private scroller(host: HTMLElement): HTMLElement | null {
    const all = [host, ...host.querySelectorAll<HTMLElement>('*')];
    return all.find((e) => e.scrollHeight > e.clientHeight + 8 && /auto|scroll/.test(getComputedStyle(e).overflowY)) ?? null;
  }
}
