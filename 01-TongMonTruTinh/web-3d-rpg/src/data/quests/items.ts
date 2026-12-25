import type { ItemId, L10n } from '../../core/quest/questTypes';
import type { EnemyKind } from '../../core/types';

export const ITEMS: Record<ItemId, { name: L10n; icon: string }> = {
  linh_thao: { name: { vi: 'Linh Thảo', en: 'Spirit Herb' }, icon: '🌿' },
  thiet_khoang: { name: { vi: 'Quặng Sắt', en: 'Iron Ore' }, icon: '⛏️' },
  yeu_dan_ha: { name: { vi: 'Yêu Đan Hạ Phẩm', en: 'Lesser Demon Core' }, icon: '🔮' },
  huyet_tinh: { name: { vi: 'Huyết Tinh', en: 'Blood Crystal' }, icon: '🩸' },
  bia_da_manh: { name: { vi: 'Mảnh Bia Đá', en: 'Stele Fragment' }, icon: '🪨' },
  tien_thao: { name: { vi: 'Tiên Thảo', en: 'Immortal Herb' }, icon: '🌼' },
};

const DEFAULT_DROPS: ReadonlyArray<{ itemId: ItemId; chance: number }> = [{ itemId: 'yeu_dan_ha', chance: 0.6 }];

const DROP_TABLE: Partial<Record<EnemyKind, ReadonlyArray<{ itemId: ItemId; chance: number }>>> = {
  warrior: [{ itemId: 'thiet_khoang', chance: 0.6 }, { itemId: 'yeu_dan_ha', chance: 0.5 }],
  paladin: [{ itemId: 'thiet_khoang', chance: 0.7 }, { itemId: 'yeu_dan_ha', chance: 0.5 }],
  goblin: [{ itemId: 'yeu_dan_ha', chance: 0.6 }, { itemId: 'thiet_khoang', chance: 0.35 }],
  mutant: [{ itemId: 'huyet_tinh', chance: 0.5 }, { itemId: 'yeu_dan_ha', chance: 0.6 }],
  miniboss: [{ itemId: 'huyet_tinh', chance: 1 }, { itemId: 'yeu_dan_ha', chance: 1 }],
  boss: [{ itemId: 'huyet_tinh', chance: 1 }, { itemId: 'bia_da_manh', chance: 1 }],
};

export function rollEnemyDrops(kind: EnemyKind, rng: () => number = Math.random): ItemId[] {
  return (DROP_TABLE[kind] ?? DEFAULT_DROPS).filter((d) => rng() < d.chance).map((d) => d.itemId);
}
