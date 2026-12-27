import * as THREE from 'three';
import { setStrokeSeed } from '../engine/vfx/stroke/palette';
import { isValidZoneId } from '../core/openWorldGenerator';
import type { GameApp } from '../game/gameApp';
import { EFFECT_CATALOG, type EffectEntry, type HitArea } from './effectCatalog';

const STEP = 1 / 60;

/**
 * Effect viewer, development builds only: open the game with `?fx`. It takes over the game clock, so
 * an effect can be stopped at any moment and shows the same picture every time.
 */
export class EffectViewer {
  private entry: EffectEntry = EFFECT_CATALOG[0];
  private playing = false;
  private showArea = false;
  private time = 0;
  private clock = 0;
  private readonly home: THREE.Vector3;
  private readonly target: THREE.Vector3;
  private readonly tick: (now: number) => void;
  private readonly draw: () => void;
  private areaLine: THREE.LineLoop | null = null;
  private readonly slider = document.createElement('input');
  private readonly label = document.createElement('span');

  constructor(private readonly app: GameApp) {
    this.home = app.playerPos.clone();
    const yaw = app.playerYaw;
    // Ahead and to the left, so that the hero does not stand in front of it.
    this.target = this.home.clone().add(new THREE.Vector3(Math.sin(yaw + 0.6), 0, Math.cos(yaw + 0.6)).multiplyScalar(2.6));
    this.target.y = app.vfx.groundY(this.target.x, this.target.z);
    this.tick = app.loop.bind(app);
    this.draw = app.render.renderScene.bind(app.render);
    app.loop = () => undefined;
    this.clock = app.lastTime;
    this.buildPanel();
    this.show(this.entry.id, 0);
    let last = performance.now();
    const run = (now: number): void => {
      requestAnimationFrame(run);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!this.playing) return;
      if (this.time + dt > this.entry.seconds) this.show(this.entry.id, 0);
      else this.advance(dt, true);
    };
    requestAnimationFrame(run);
  }

  /** Restarts the effect and stops it at the given second. */
  show(id: string, at: number): void {
    this.entry = EFFECT_CATALOG.find((e) => e.id === id) ?? EFFECT_CATALOG[0];
    const { app } = this;
    app.vfx.clearTransientForMapChange();
    app.playerPos.copy(this.home);
    app.lungeVel.set(0, 0, 0);
    app.hitStopTimer = 0;
    app.combatSlowMoTimer = 0;
    app.player.hp = app.player.maxHp;
    Object.assign(app.cds, { basic: 0, vertical: 0, parry: 0 });
    app.playerAnimator?.cancelOneShot();
    this.time = 0;
    setStrokeSeed(7);
    // Lets the previous pose settle and the blade ribbon run out.
    for (let i = 0; i < 24; i++) this.advance(STEP, false);
    this.time = 0;
    setStrokeSeed(7);
    this.entry.play(app, this.target);
    this.drawArea();
    const steps = Math.round(at / STEP);
    for (let i = 0; i < steps; i++) this.advance(STEP, false);
    this.draw();
    this.refresh();
  }

  setArea(on: boolean): void {
    this.showArea = on;
    this.drawArea();
    this.draw();
  }

  private advance(dt: number, render: boolean): void {
    this.time += dt;
    this.clock += dt * 1000;
    this.app.render.renderScene = render ? this.draw : () => undefined;
    this.tick(this.clock);
    this.app.render.renderScene = this.draw;
    if (render) this.refresh();
  }

  private drawArea(): void {
    this.areaLine?.removeFromParent();
    this.areaLine = null;
    const area = this.showArea ? this.entry.area?.(this.app) : undefined;
    if (!area) return;
    const { app } = this;
    const center = area.kind === 'circle' && this.entry.id.startsWith('ult-') ? this.target : app.playerPos;
    const pts = outline(area).map(([side, ahead]) => {
      const x = center.x + Math.sin(app.playerYaw) * ahead + Math.cos(app.playerYaw) * side;
      const z = center.z + Math.cos(app.playerYaw) * ahead - Math.sin(app.playerYaw) * side;
      return new THREE.Vector3(x, app.vfx.groundY(x, z) + 0.12, z);
    });
    this.areaLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x00ff66, depthTest: false }));
    this.areaLine.renderOrder = 99;
    app.scene.add(this.areaLine);
  }

  private refresh(): void {
    this.slider.max = String(this.entry.seconds);
    this.slider.value = String(this.time);
    this.label.textContent = `${this.time.toFixed(2)} / ${this.entry.seconds.toFixed(2)} s`;
  }

  private buildPanel(): void {
    const panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:9999;display:flex;gap:8px;align-items:center;padding:10px;background:#111c;color:#fff;font:14px sans-serif;border-radius:8px';
    const select = document.createElement('select');
    const groups = new Map<string, HTMLOptGroupElement>();
    for (const e of EFFECT_CATALOG) {
      let g = groups.get(e.group);
      if (!g) {
        g = document.createElement('optgroup');
        g.label = e.group;
        groups.set(e.group, g);
        select.append(g);
      }
      g.append(new Option(e.id, e.id));
    }
    select.onchange = () => this.show(select.value, 0);
    const button = (text: string, run: () => void): HTMLButtonElement => {
      const b = document.createElement('button');
      b.textContent = text;
      b.onclick = run;
      return b;
    };
    Object.assign(this.slider, { type: 'range', min: '0', step: String(STEP) });
    this.slider.style.width = '260px';
    this.slider.oninput = () => {
      this.playing = false;
      this.show(this.entry.id, Number(this.slider.value));
    };
    panel.append(
      select,
      button('Chạy / Dừng', () => (this.playing = !this.playing)),
      this.slider,
      this.label,
      button('Vùng trúng', () => this.setArea(!this.showArea)),
      button('Chụp ảnh', () => this.savePicture())
    );
    document.body.append(panel);
    document.getElementById('ui-layer')?.style.setProperty('display', 'none');
  }

  private savePicture(): void {
    this.draw();
    const a = document.createElement('a');
    a.href = this.app.renderer.domElement.toDataURL('image/png');
    a.download = `${this.entry.id}-${this.time.toFixed(2)}.png`;
    a.click();
  }
}

/** Points as [left, ahead]. */
function outline(area: HitArea): Array<[number, number]> {
  if (area.kind === 'line') return [[-area.half, 0], [-area.half, area.length], [area.half, area.length], [area.half, 0]];
  const angle = area.kind === 'cone' ? area.angle : Math.PI * 2;
  const pts: Array<[number, number]> = area.kind === 'cone' ? [[0, 0]] : [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40 - 0.5) * angle;
    pts.push([Math.sin(a) * area.radius, Math.cos(a) * area.radius]);
  }
  return pts;
}

/** Starts a new game with a hero and opens the viewer in it. */
export async function openEffectViewer(app: GameApp): Promise<EffectViewer> {
  while (app.mode !== 'title') await new Promise((r) => setTimeout(r, 200));
  await app.session.startNewGame('ThuyTien', 'tu_la');
  app.quests.skipTutorialGating();
  const zone = new URLSearchParams(location.search).get('zone') ?? undefined;
  if (isValidZoneId(zone)) await app.zones.enterOpenZone(zone, 'tu_la');
  // An open, level piece of the square.
  else app.playerPos.set(-14, app.vfx.groundY(-14, 14), 14);
  app.cameraControl.closeModalAndResume(false);
  await new Promise((r) => setTimeout(r, 1200));
  return new EffectViewer(app);
}
