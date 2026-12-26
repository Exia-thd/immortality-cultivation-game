import type { MechanicWidget } from '../../systems/world/zoneMechanics/types';
import type { HudManager } from '../hudManager';

/** Small gauge above the hotbar for the zone mechanic or a running trial. */
export class MechanicWidgetView {
  private root: HTMLDivElement | null = null;
  private icon!: HTMLSpanElement;
  private label!: HTMLSpanElement;
  private hint!: HTMLDivElement;
  private fill!: HTMLDivElement;
  private lastKey = '';

  constructor(private readonly hud: HudManager) {}

  set(w: MechanicWidget | null): void {
    if (!w) {
      if (this.root) this.root.hidden = true;
      this.lastKey = '';
      return;
    }
    const key = `${w.icon}|${w.label}|${w.hint}|${Math.round(w.value * 100)}|${w.color}|${w.alert ?? false}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    if (!this.root) this.mount();
    const root = this.root!;
    root.hidden = false;
    root.classList.toggle('alert', Boolean(w.alert));
    root.style.setProperty('--mech', w.color);
    this.icon.textContent = w.icon;
    this.label.textContent = w.label;
    this.hint.textContent = w.hint;
    this.fill.style.transform = `scaleX(${Math.max(0, Math.min(1, w.value))})`;
  }

  private mount(): void {
    const root = document.createElement('div');
    root.id = 'mechanic-widget';
    const head = document.createElement('div');
    head.className = 'mech-head';
    this.icon = document.createElement('span');
    this.label = document.createElement('span');
    head.append(this.icon, this.label);
    const bar = document.createElement('div');
    bar.className = 'mech-bar';
    this.fill = document.createElement('div');
    bar.append(this.fill);
    this.hint = document.createElement('div');
    this.hint.className = 'mech-hint';
    root.append(head, bar, this.hint);
    this.hud.hudWrap.append(root);
    this.root = root;
  }
}
