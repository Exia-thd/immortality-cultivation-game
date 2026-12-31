export const STELES_PER_SCROLL = 5;
export const HERB_COOLDOWN = 600;

/** A repeat run still pays, but only a quarter. */
export function trialReward(tier: number, firstClear: boolean, xp = 70 * tier): { stones: number; xp: number; skillPoints: number } {
  const k = firstClear ? 1 : 0.25;
  return { stones: Math.round(130 * tier * k), xp: Math.round(xp * k), skillPoints: firstClear ? 1 : 0 };
}
