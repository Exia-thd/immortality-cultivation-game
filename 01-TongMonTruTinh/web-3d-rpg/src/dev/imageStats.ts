/** From this brightness up a surface reads as blank white: tone mapping never reaches 255, so 250 would miss it. */
const BLOWN = 225;

const luma = (rgba: ArrayLike<number>, i: number): number => rgba[i] * 0.299 + rgba[i + 1] * 0.587 + rgba[i + 2] * 0.114;

/** Share of pixels washed out to near white. `rgba` is canvas image data. */
export function blownShare(rgba: ArrayLike<number>): number {
  const pixels = Math.floor(rgba.length / 4);
  if (pixels === 0) return 0;
  let blown = 0;
  for (let i = 0; i < pixels * 4; i += 4) if (luma(rgba, i) >= BLOWN) blown++;
  return blown / pixels;
}

/** Average brightness, 0..1. */
export function meanLuminance(rgba: ArrayLike<number>): number {
  const pixels = Math.floor(rgba.length / 4);
  if (pixels === 0) return 0;
  let sum = 0;
  for (let i = 0; i < pixels * 4; i += 4) sum += luma(rgba, i);
  return sum / pixels / 255;
}
