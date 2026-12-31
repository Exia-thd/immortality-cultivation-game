import { describe, expect, it } from 'vitest';
import { blownShare, meanLuminance } from '../src/dev/imageStats';

const image = (...levels: number[]): number[] => levels.flatMap((v) => [v, v, v, 255]);

describe('capture statistics', () => {
  it('counts burnt pixels', () => {
    expect(blownShare(image(255, 255))).toBe(1);
    expect(blownShare(image(0, 0))).toBe(0);
    expect(blownShare(image(255, 0))).toBe(0.5);
    expect(blownShare(image(230, 200))).toBe(0.5);
    expect(blownShare([255, 200, 90, 255])).toBe(0);
    expect(blownShare([])).toBe(0);
  });

  it('averages brightness', () => {
    expect(meanLuminance(image(255, 0))).toBeCloseTo(0.5, 3);
  });
});
