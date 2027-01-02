import * as THREE from 'three';
import { loc } from '../core/english';

function fontStack(): string {
  return "'Be Vietnam Pro', 'Segoe UI', sans-serif";
}

function toSprite(canvas: HTMLCanvasElement, width: number): THREE.Sprite {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false }));
  sprite.scale.set(width, (width * canvas.height) / canvas.width, 1);
  return sprite;
}

/** Name and trade floating over somebody's head. */
export function createNameplate(viName: string, viTitle: string, titleColor: string): THREE.Sprite {
  const name = loc(viName);
  const title = loc(viTitle);
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 96;
  const g = canvas.getContext('2d')!;
  g.textAlign = 'center';
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(10,16,30,0.85)';
  g.lineWidth = 7;
  g.font = `800 36px ${fontStack()}`;
  g.strokeText(name, 192, 40, 372);
  g.fillStyle = '#ffffff';
  g.fillText(name, 192, 40, 372);
  g.lineWidth = 6;
  g.font = `700 25px ${fontStack()}`;
  g.strokeText(title, 192, 78, 372);
  g.fillStyle = titleColor;
  g.fillText(title, 192, 78, 372);
  return toSprite(canvas, 2);
}

/** Width of a bubble in metres, seen from afar. */
const BUBBLE_WIDTH = 3;

/** A line of talk on a pale scroll. */
export function createSpeechBubble(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  const g = canvas.getContext('2d')!;
  const font = `600 27px ${fontStack()}`;
  g.font = font;
  const lines: string[] = [];
  let line = '';
  for (const word of loc(text).split(' ')) {
    const longer = line ? `${line} ${word}` : word;
    if (g.measureText(longer).width > 460 && line) {
      lines.push(line);
      line = word;
    } else line = longer;
  }
  lines.push(line);
  canvas.height = lines.length * 36 + 32;
  g.fillStyle = 'rgba(250,243,224,0.95)';
  g.strokeStyle = 'rgba(120,84,40,0.9)';
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(3, 3, 506, canvas.height - 6, 16);
  g.fill();
  g.stroke();
  g.font = font;
  g.textAlign = 'center';
  g.fillStyle = '#3b2a17';
  lines.forEach((l, i) => g.fillText(l, 256, 45 + i * 36));
  return toSprite(canvas, BUBBLE_WIDTH);
}

/** Widest a bubble gets, as a share of the screen height, so narrow and wide windows read alike. */
const BUBBLE_MAX_WIDTH = 0.44;
/** Never wider than this share of the screen width either. */
const BUBBLE_MAX_SPAN = 0.6;
/** Free space to the edges of the screen, in normalised device units. */
const BUBBLE_MARGIN = 0.03;
const inView = new THREE.Vector3();

/**
 * Places a bubble with its lower edge on `anchor` (world space): full size from afar, no bigger than a fixed share of
 * the screen up close, and pushed back inside the screen. It never leaves its speaker by more than its own size, so
 * it goes off the screen together with them. The result is in world space; `camera` must already stand where it draws.
 */
export function fitSpeechBubble(sprite: THREE.Sprite, anchor: THREE.Vector3, camera: THREE.PerspectiveCamera): void {
  camera.updateMatrixWorld();
  inView.copy(anchor).applyMatrix4(camera.matrixWorldInverse);
  const depth = -inView.z;
  sprite.visible = depth > camera.near;
  if (!sprite.visible) return;

  const halfH = depth * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / camera.zoom;
  const halfW = halfH * camera.aspect;
  const ratio = sprite.scale.y / sprite.scale.x;
  const width = Math.min(BUBBLE_WIDTH, 2 * halfH * BUBBLE_MAX_WIDTH, 2 * halfW * BUBBLE_MAX_SPAN);
  const height = width * ratio;
  sprite.scale.set(width, height, 1);

  const clamp = THREE.MathUtils.clamp;
  const roomX = halfW * (1 - BUBBLE_MARGIN) - width / 2;
  const roomY = halfH * (1 - BUBBLE_MARGIN) - height / 2;
  const y = inView.y + height / 2;
  inView.x += clamp(clamp(inView.x, -roomX, roomX) - inView.x, -width / 2, width / 2);
  inView.y = y + clamp(clamp(y, -roomY, roomY) - y, -height, height);
  sprite.position.copy(inView).applyMatrix4(camera.matrixWorld);
}

export function disposeSprite(sprite: THREE.Sprite): void {
  sprite.material.map?.dispose();
  sprite.material.dispose();
}
