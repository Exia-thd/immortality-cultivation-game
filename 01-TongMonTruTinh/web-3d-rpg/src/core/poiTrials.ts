/** Pure rules of the short open-world trials. */
export const LAMP_COUNT = 4;
export const LAMP_TIME_LIMIT = 45;
export const RING_COUNT = 7;
export const RING_TIME_LIMIT = 50;
export const RING_RADIUS = 3.2;
export const STELES_PER_SCROLL = 5;
export const HERB_COOLDOWN = 600;

export function rollLampOrder(rng: () => number): number[] {
  const order = Array.from({ length: LAMP_COUNT }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export type LampResult = 'ok' | 'wrong' | 'done';

export function lightLamp(order: readonly number[], lit: number, lamp: number): LampResult {
  if (order[lit] !== lamp) return 'wrong';
  return lit + 1 === order.length ? 'done' : 'ok';
}

/** Ring centres relative to the pedestal: a climbing spiral that ends overhead. */
export function ringPath(): Array<{ x: number; y: number; z: number; yaw: number }> {
  return Array.from({ length: RING_COUNT }, (_, i) => {
    const a = i * 0.85;
    const r = 13 + i * 2.4;
    return { x: Math.cos(a) * r, y: 5 + i * 3.1, z: Math.sin(a) * r, yaw: -a };
  });
}

/** A repeat run still pays, but only a quarter. */
export function trialReward(tier: number, firstClear: boolean, xp = 70 * tier): { stones: number; xp: number; skillPoints: number } {
  const k = firstClear ? 1 : 0.25;
  return { stones: Math.round(130 * tier * k), xp: Math.round(xp * k), skillPoints: firstClear ? 1 : 0 };
}
