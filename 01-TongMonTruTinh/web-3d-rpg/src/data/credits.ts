import type { L10n } from '../core/quest/questTypes';

/** [work, author, licence]. Only works whose author and licence are known; docs/10 lists what still has to be cleared. */
export interface CreditGroup {
  name: L10n;
  works: ReadonlyArray<readonly [string, string, string]>;
}

export const CREDITS: readonly CreditGroup[] = [
  {
    name: { vi: 'Nhân vật', en: 'Characters' },
    works: [
      ['Beautiful women in ancient China', '799105734 (Sketchfab)', 'CC BY 4.0'],
      ['Ling Xiaoyu', 'vhongliang (Sketchfab)', 'CC BY 4.0'],
      ['Mai Shiranui - Chinese Qipao Edition', 'Sxnneh (Sketchfab)', 'CC BY 4.0'],
      ['黒髪ボブインナーカラーJK · 黒髪ぱっつん優等生JK · オレンジグラデヘアー', '水銀メイド', 'VRoid Hub'],
      ['FREE 1–6', 'AnimeFreak', 'VRoid Hub'],
      ['LS01 · LS21 · SS14', 'とまこ', 'VRoid Hub'],
      ['Savi China · Kimono · Savi battle', 'siroihakumai', 'VRoid Hub'],
      ['haishin_chan', 'Rurune', 'VRoid Hub'],
      ['Mia', 'Lucky', 'VRoid Hub'],
      ['Spring 2026 Free Model', 'Dahlia // Reira', 'VRoid Hub'],
      ['空母棲姫', '魔白ごしっく', 'VRoid Hub'],
      ['AvatarSample A · B', 'VRoid', 'VRoid'],
    ],
  },
  {
    name: { vi: 'Âm thanh', en: 'Sound' },
    works: [
      ['Guzheng Morning', 'Antti Luode', 'CC BY 3.0'],
      ['ダークメルヘン戦闘曲「Thunderclap」', 'Wikimedia Commons', 'CC BY 3.0'],
      ['Sword Clash 1, 3, 5', 'Gravity Sound', 'CC BY 4.0'],
      ['Nosferatu Thunderclap', 'Richard Humphries', 'CC BY 4.0'],
      ['RPG Audio · Impact Sounds', 'Kenney', 'CC0'],
    ],
  },
  {
    name: { vi: 'Cảnh vật và hiệu ứng', en: 'Scenery and effects' },
    works: [
      ['Dungeon Remastered', 'Kay Lousberg (KayKit)', 'CC0'],
      ['Nature packs', 'Quaternius', 'CC0'],
      ['CC0 models', 'Polygonal Mind', 'CC0'],
      ['Particle Pack', 'Kenney', 'CC0'],
      ['three.js', 'three.js authors', 'MIT'],
    ],
  },
];
