import * as THREE from 'three';

const SIZE = 1024;

/**
 * One RGBA texel per ground texel: brightness relative to the layer's mean (128 = mean), roughness and
 * the two sideways parts of the normal. Colours come from the zone palette, so hue is not stored.
 */
export function packGroundTexels(diff: ArrayLike<number>, nor: ArrayLike<number>, rough: ArrayLike<number>, out: Uint8Array): void {
  const luma = (i: number): number => diff[i] * 0.299 + diff[i + 1] * 0.587 + diff[i + 2] * 0.114;
  let sum = 0;
  for (let i = 0; i < out.length; i += 4) sum += luma(i);
  const mean = Math.max(1, sum / (out.length / 4));
  for (let i = 0; i < out.length; i += 4) {
    out[i] = Math.min(255, Math.round((luma(i) / mean) * 128));
    out[i + 1] = rough[i];
    out[i + 2] = nor[i];
    out[i + 3] = nor[i + 1];
  }
}

/** `layers`: for each layer its diffuse, normal and roughness image. */
export function packGroundLayers(layers: ReadonlyArray<readonly CanvasImageSource[]>): THREE.DataArrayTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const read = (image: CanvasImageSource): Uint8ClampedArray => {
    ctx.drawImage(image, 0, 0, SIZE, SIZE);
    return ctx.getImageData(0, 0, SIZE, SIZE).data;
  };
  const bytes = SIZE * SIZE * 4;
  const data = new Uint8Array(bytes * layers.length);
  layers.forEach(([diff, nor, rough], n) => packGroundTexels(read(diff), read(nor), read(rough), data.subarray(n * bytes, (n + 1) * bytes)));
  const texture = new THREE.DataArrayTexture(data, SIZE, SIZE, layers.length);
  texture.format = THREE.RGBAFormat;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}
