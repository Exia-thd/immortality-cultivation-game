import { type RealmDefinition } from '../core/types';

export const REALMS: readonly RealmDefinition[] = [
  { index: 0, name: 'Luyện Khí', minLevel: 1, stoneCost: 0, powerMultiplier: 1.0, bonusHp: 0, bonusMp: 0, auraColor: 0x38bdf8 },
  { index: 1, name: 'Trúc Cơ', minLevel: 2, stoneCost: 35, powerMultiplier: 1.35, bonusHp: 55, bonusMp: 28, auraColor: 0x34d399 },
  { index: 2, name: 'Kim Đan', minLevel: 4, stoneCost: 85, powerMultiplier: 1.8, bonusHp: 125, bonusMp: 60, auraColor: 0xfbbf24 },
  { index: 3, name: 'Nguyên Anh', minLevel: 6, stoneCost: 150, powerMultiplier: 2.35, bonusHp: 220, bonusMp: 100, auraColor: 0xc084fc },
  { index: 4, name: 'Hóa Thần', minLevel: 9, stoneCost: 260, powerMultiplier: 3.1, bonusHp: 360, bonusMp: 155, auraColor: 0xf43f5e },
  { index: 5, name: 'Hợp Thể', minLevel: 13, stoneCost: 420, powerMultiplier: 4.2, bonusHp: 560, bonusMp: 230, auraColor: 0xf97316 },
  { index: 6, name: 'Đại Thừa', minLevel: 18, stoneCost: 680, powerMultiplier: 5.8, bonusHp: 850, bonusMp: 330, auraColor: 0x22d3ee },
  { index: 7, name: 'Tiên Đế', minLevel: 25, stoneCost: 1100, powerMultiplier: 8.2, bonusHp: 1350, bonusMp: 480, auraColor: 0xfef08a },
] as const;
