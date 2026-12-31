import { findDrySpot, OPEN_WORLD_REGIONS, type OpenWorldRegionId } from '../core/openWorldGenerator';
import type { GraphicsQualityPreset } from '../engine/worldTypes';
import type { GameApp } from '../game/gameApp';
import { blownShare, meanLuminance } from './imageStats';

/** The acceptance views of every zone. They never change, or before and after stop being comparable. */
const VIEWS = [
  { id: 'arrival', x: null, z: null, yaw: 0 },
  { id: 'heart', x: 300, z: 300, yaw: 2.2 },
  { id: 'wilds', x: 1800, z: 900, yaw: -1.2 },
] as const;

const WIDTH = 1280;
const HEIGHT = 720;

export interface CaptureRow {
  zone: string;
  view: string;
  quality: GraphicsQualityPreset;
  fps: number;
  calls: number;
  triangles: number;
  blown: number;
  luminance: number;
  gpu: string;
}

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function measureFps(ms: number): Promise<number> {
  const start = performance.now();
  let frames = 0;
  return new Promise((done) => {
    const tick = (): void => {
      frames++;
      const spent = performance.now() - start;
      if (spent >= ms) done(Math.round((frames / spent) * 10000) / 10);
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function gpuName(app: GameApp): string {
  const gl = app.renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'unknown';
}

/**
 * Photographs every zone from fixed views, at noon and without weather or HUD, and measures each view.
 * Open the game with `?capture=<label>`; files land in `captures/<label>/`.
 */
export class ZoneCapture {
  readonly rows: CaptureRow[] = [];
  done = false;
  error = '';

  constructor(private readonly app: GameApp, private readonly label: string) {}

  async run(zones: readonly OpenWorldRegionId[] = OPEN_WORLD_REGIONS.map((z) => z.id), quality: GraphicsQualityPreset = 'balanced'): Promise<void> {
    this.done = false;
    this.error = '';
    const { app } = this;
    try {
      app.render.setGraphicsQuality(quality);
      app.timeOfDay = 'day';
      for (const zone of zones) {
        await app.zones.enterOpenZone(zone, 'pham_nhan');
        app.cameraControl.closeModalAndResume(false);
        const spawn = app.playerPos.clone();
        for (const view of VIEWS) await this.shoot(zone, view, spawn, quality);
      }
      await this.save('metrics', 'json', JSON.stringify(this.rows, null, 1));
    } catch (e) {
      this.error = String((e as Error).stack ?? e);
    }
    this.done = true;
  }

  private async shoot(zone: OpenWorldRegionId, view: (typeof VIEWS)[number], spawn: { x: number; z: number }, quality: GraphicsQualityPreset): Promise<void> {
    const { app } = this;
    const at = view.x === null ? spawn : findDrySpot(zone, view.x, view.z);
    app.playerPos.set(at.x, app.world!.getGroundHeight(at.x, at.z) + 0.05, at.z);
    app.playerVel.set(0, 0, 0);
    const hold = (): void => {
      app.player.hp = app.player.maxHp;
      app.cameraRig.yaw = view.yaw;
      app.cameraRig.pitch = 0.16;
    };
    const holding = setInterval(hold, 50);
    hold();
    // Tiles, trees and shaders stream in over the next seconds.
    await wait(5000);
    const fps = await measureFps(1500);
    clearInterval(holding);
    hold();

    const weather = app.world!.weather?.points;
    if (weather) weather.visible = false;
    app.renderer.info.reset();
    app.render.renderScene();
    const { calls, triangles } = app.renderer.info.render;
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(app.renderer.domElement, 0, 0, WIDTH, HEIGHT);
    if (weather) weather.visible = true;
    const pixels = ctx.getImageData(0, 0, WIDTH, HEIGHT).data;
    this.rows.push({
      zone,
      view: view.id,
      quality,
      fps,
      calls,
      triangles,
      blown: Math.round(blownShare(pixels) * 10000) / 10000,
      luminance: Math.round(meanLuminance(pixels) * 1000) / 1000,
      gpu: gpuName(app),
    });
    await this.save(`${zone}-${view.id}`, 'jpg', canvas.toDataURL('image/jpeg', 0.86));
  }

  private async save(name: string, ext: 'jpg' | 'json', body: string): Promise<void> {
    const res = await fetch(`/__capture/${this.label}/${name}.${ext}`, { method: 'POST', body });
    if (!res.ok) throw new Error(`Saving ${name}.${ext} failed: ${res.status}`);
  }
}

/** Starts a new game and leaves the capture tool ready in it. */
export async function openZoneCapture(app: GameApp, label: string): Promise<ZoneCapture> {
  while (app.mode !== 'title') await wait(200);
  await app.session.startNewGame('ThuyTien', 'pham_nhan');
  app.quests.skipTutorialGating();
  app.cameraControl.closeModalAndResume(false);
  return new ZoneCapture(app, label);
}
