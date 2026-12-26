import * as THREE from 'three';

interface FloatingText {
  text: string;
  color: string;
  size: number;
  worldPos: THREE.Vector3;
  age: number;
}

interface TextImage {
  canvas: HTMLCanvasElement;
  /** Size on the screen in CSS pixels. */
  width: number;
  height: number;
}

const SECONDS = 0.9;
/** New images per frame: a blow on a whole group brings dozens of texts at once. */
const IMAGES_PER_FRAME = 3;
const CACHED_IMAGES = 160;
const MARGIN = 4;
const FONT = "'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif";

/**
 * Damage numbers and skill names, all on one canvas. As HTML elements each of them was a layer with
 * a blurred shadow of its own, and the browser stood still for up to 0.1 s when many came at once.
 */
export class FloatingTexts {
  readonly canvas = document.createElement('canvas');
  private readonly ctx = this.canvas.getContext('2d')!;
  private readonly texts: FloatingText[] = [];
  private readonly images = new Map<string, TextImage>();
  private readonly proj = new THREE.Vector3();
  private scale = 1;

  constructor() {
    this.canvas.className = 'floating-texts';
    this.canvas.style.display = 'none';
  }

  add(worldPos: THREE.Vector3, text: string, color: string, size: number): void {
    this.texts.push({ text, color, size, worldPos: worldPos.clone(), age: 0 });
  }

  private image(t: Pick<FloatingText, 'text' | 'color' | 'size'>): TextImage {
    const key = `${t.size}|${t.color}|${t.text}`;
    const known = this.images.get(key);
    if (known) {
      // Moves it to the end, so that the first entry is the one not used for the longest time.
      this.images.delete(key);
      this.images.set(key, known);
      return known;
    }
    const canvas = document.createElement('canvas');
    // Drawn by the CPU: the graphics card would need a new pipeline for each kind of glyph.
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    const font = `900 ${t.size}px ${FONT}`;
    ctx.font = font;
    const width = Math.ceil(ctx.measureText(t.text).width) + MARGIN * 2;
    const height = Math.ceil(t.size * 1.4) + MARGIN * 2;
    canvas.width = Math.ceil(width * this.scale);
    canvas.height = Math.ceil(height * this.scale);
    ctx.scale(this.scale, this.scale);
    ctx.font = font;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = t.color;
    // An ink outline; a blurred shadow takes up to 12 ms.
    ctx.strokeStyle = 'rgba(12, 8, 22, 0.85)';
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';
    ctx.strokeText(t.text, MARGIN, height / 2);
    ctx.fillText(t.text, MARGIN, height / 2);
    const image = { canvas, width, height };
    this.images.set(key, image);
    if (this.images.size > CACHED_IMAGES) this.images.delete(this.images.keys().next().value!);
    return image;
  }

  private begin(w: number, h: number): void {
    const scale = Math.min(2, window.devicePixelRatio || 1);
    if (scale !== this.scale) this.images.clear();
    this.scale = scale;
    const pw = Math.round(w * scale);
    const ph = Math.round(h * scale);
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0);
    this.ctx.clearRect(0, 0, w, h);
  }

  update(dt: number, camera: THREE.Camera, w: number, h: number): void {
    if (!this.texts.length) {
      if (this.canvas.style.display !== 'none') this.canvas.style.display = 'none';
      return;
    }
    this.canvas.style.display = 'block';
    this.begin(w, h);
    let fresh = 0;
    let kept = 0;
    for (const t of this.texts) {
      // Texts beyond the share of this frame appear in the next ones.
      if (t.age === 0 && ++fresh > IMAGES_PER_FRAME) {
        this.texts[kept++] = t;
        continue;
      }
      t.age += Math.max(dt, 1e-4);
      if (t.age >= SECONDS) continue;
      this.texts[kept++] = t;
      t.worldPos.y += dt * 1.45;
      this.proj.copy(t.worldPos).project(camera);
      if (this.proj.z > 1) continue;
      const image = this.image(t);
      this.ctx.globalAlpha = 1 - t.age / SECONDS;
      this.ctx.drawImage(image.canvas, (this.proj.x * 0.5 + 0.5) * w - image.width / 2, (-this.proj.y * 0.5 + 0.5) * h - image.height / 2, image.width, image.height);
    }
    this.texts.length = kept;
  }

  /** Draws texts in rows, for the first use of fonts, emoji and the canvas itself. */
  prime(texts: readonly string[], sizes: readonly number[]): void {
    this.canvas.style.display = 'block';
    this.begin(window.innerWidth, window.innerHeight);
    sizes.forEach((size, row) => {
      texts.forEach((text, column) => {
        const image = this.image({ text, color: '#fbbf24', size });
        this.ctx.drawImage(image.canvas, 20 + column * 190, 20 + row * 40, image.width, image.height);
      });
    });
  }
}
