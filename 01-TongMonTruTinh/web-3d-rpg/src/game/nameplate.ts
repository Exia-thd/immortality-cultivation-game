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
  return toSprite(canvas, 3);
}

export function disposeSprite(sprite: THREE.Sprite): void {
  sprite.material.map?.dispose();
  sprite.material.dispose();
}
