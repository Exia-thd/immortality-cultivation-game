import { HERO_CLASSES } from '../data/heroes';
import { isShelved } from '../data/heroes/shelved';
import { HeroClassId, HeroModelKey } from './types';

export type OutfitCategory = 'sexy_beach' | 'fantasy_elegant';

export type OutfitSubGroup =
  | 'bikini'
  | 'midriff_shorts'
  | 'slit_gothic'
  | 'qipao_summer'
  | 'tuvinhi_style'
  | 'donghua_empress'
  | 'lamdaotien_style'
  | 'hanfu_immortal';

export type OutfitPatternStyle =
  | 'silk'
  | 'lace'
  | 'tropical'
  | 'gold_brocade'
  | 'starlight'
  | 'neon_trim';

export type OutfitAccessoryKind =
  | 'none'
  | 'angel_wings'
  | 'butterfly_wings'
  | 'demon_wings'
  | 'sacred_halo'
  | 'xianxia_ribbon';

export interface OutfitDefinition {
  id: string;
  nameVi: string;
  nameEn: string;
  category: OutfitCategory;
  subGroup: OutfitSubGroup;
  baseModelKey: HeroModelKey;
  primaryHex: number;
  secondaryHex: number;
  emissiveHex: number;
  emissiveIntensity: number;
  metalness: number;
  roughness: number;
  pattern: OutfitPatternStyle;
  accessory: OutfitAccessoryKind;
  accessoryHex: number;
  hairTintHex?: number;
  unlockStoneCost: number;
  badgeColorCss: string;
}

export interface OutfitWardrobeState {
  equippedByHero: Partial<Record<HeroClassId, string>>;
  unlockedIds: string[];
  allUnlocked: boolean;
}

interface ColorTheme {
  vi: string;
  en: string;
  primary: number;
  secondary: number;
  emissive: number;
  css: string;
  pattern: OutfitPatternStyle;
  accessory: OutfitAccessoryKind;
  accHex: number;
  hair?: number;
}

const SEXY_PALETTES: readonly ColorTheme[] = [
  { vi: 'Đỏ San Hô Biển Hạ', en: 'Coral Sunset', primary: 0xf43f5e, secondary: 0xfda4af, emissive: 0x550819, css: '#fb7185', pattern: 'tropical', accessory: 'none', accHex: 0xfb7185 },
  { vi: 'Đen Ren Mị Ảnh', en: 'Midnight Lace', primary: 0x1e1b2e, secondary: 0xc084fc, emissive: 0x2d0e4e, css: '#c084fc', pattern: 'lace', accessory: 'demon_wings', accHex: 0xa855f7 },
  { vi: 'Trắng Ngọc Trai', en: 'Pearl Ivory', primary: 0xf8fafc, secondary: 0x7dd3fc, emissive: 0x1e3a5f, css: '#e0f2fe', pattern: 'silk', accessory: 'angel_wings', accHex: 0xf8fafc },
  { vi: 'Xanh Đại Dương', en: 'Ocean Azure', primary: 0x0ea5e9, secondary: 0x67e8f9, emissive: 0x063b5c, css: '#38bdf8', pattern: 'tropical', accessory: 'xianxia_ribbon', accHex: 0x38bdf8 },
  { vi: 'Hồng Flamingo', en: 'Flamingo Rose', primary: 0xf472b6, secondary: 0xfef08a, emissive: 0x4d0d2d, css: '#f472b6', pattern: 'lace', accessory: 'butterfly_wings', accHex: 0xf9a8d4 },
  { vi: 'Vàng Ánh Nắng', en: 'Solar Gold', primary: 0xf59e0b, secondary: 0xfef08a, emissive: 0x5c2f00, css: '#fbbf24', pattern: 'silk', accessory: 'sacred_halo', accHex: 0xfde047 },
  { vi: 'Tím Cyber Neon', en: 'Cyber Violet', primary: 0x7c3aed, secondary: 0x22d3ee, emissive: 0x3b0764, css: '#a78bfa', pattern: 'neon_trim', accessory: 'butterfly_wings', accHex: 0x22d3ee },
  { vi: 'Đỏ Rượu Vang', en: 'Velvet Crimson', primary: 0xbe123c, secondary: 0xfbbf24, emissive: 0x4c0519, css: '#f43f5e', pattern: 'gold_brocade', accessory: 'xianxia_ribbon', accHex: 0xf43f5e },
  { vi: 'Ngọc Lục Bảo', en: 'Emerald Lagoon', primary: 0x10b981, secondary: 0xa7f3d0, emissive: 0x064e3b, css: '#34d399', pattern: 'tropical', accessory: 'none', accHex: 0x34d399 },
  { vi: 'Bạc Ánh Trăng', en: 'Moonlit Silver', primary: 0xe2e8f0, secondary: 0xa5b4fc, emissive: 0x1e293b, css: '#cbd5e1', pattern: 'starlight', accessory: 'sacred_halo', accHex: 0xe0e7ff },
  { vi: 'Hồng Anh Đào', en: 'Sakura Kiss', primary: 0xfb7185, secondary: 0xfff1f2, emissive: 0x4c0519, css: '#fda4af', pattern: 'lace', accessory: 'none', accHex: 0xfda4af },
  { vi: 'Xanh Bạc Hà', en: 'Mint Breeze', primary: 0x2dd4bf, secondary: 0xecfeff, emissive: 0x115e59, css: '#5eead4', pattern: 'silk', accessory: 'none', accHex: 0x5eead4 },
  { vi: 'Cam Hoàng Hôn', en: 'Tangerine Flame', primary: 0xf97316, secondary: 0xfde047, emissive: 0x5c1f00, css: '#fb923c', pattern: 'tropical', accessory: 'xianxia_ribbon', accHex: 0xfb923c },
  { vi: 'Tím Oải Hương', en: 'Lavender Silk', primary: 0xa855f7, secondary: 0xf5d0fe, emissive: 0x3b0764, css: '#d8b4fe', pattern: 'lace', accessory: 'butterfly_wings', accHex: 0xe879f9 },
  { vi: 'Hắc Kim Quyền Quý', en: 'Obsidian Gold', primary: 0x18181b, secondary: 0xfbbf24, emissive: 0x3b2600, css: '#fcd34d', pattern: 'gold_brocade', accessory: 'demon_wings', accHex: 0xfbbf24 },
  { vi: 'Xanh Ngân Hà', en: 'Galaxy Indigo', primary: 0x3b82f6, secondary: 0xc084fc, emissive: 0x172554, css: '#60a5fa', pattern: 'starlight', accessory: 'sacred_halo', accHex: 0x93c5fd },
  { vi: 'Hồng Neon Đêm', en: 'Neon Magenta', primary: 0xec4899, secondary: 0x38bdf8, emissive: 0x500724, css: '#f472b6', pattern: 'neon_trim', accessory: 'none', accHex: 0xf472b6 },
  { vi: 'Trắng Tuyết Ren', en: 'Snowflake Lace', primary: 0xf1f5f9, secondary: 0xf9a8d4, emissive: 0x334155, css: '#f8fafc', pattern: 'lace', accessory: 'angel_wings', accHex: 0xf8fafc },
  { vi: 'Hổ Phách Nóng Bỏng', en: 'Amber Mirage', primary: 0xd97706, secondary: 0xfef3c7, emissive: 0x451a03, css: '#fbbf24', pattern: 'silk', accessory: 'none', accHex: 0xfbbf24 },
  { vi: 'Tím Hồng Dạ Quỳnh', en: 'Orchid Allure', primary: 0xd946ef, secondary: 0xfce7f3, emissive: 0x4a044e, css: '#e879f9', pattern: 'starlight', accessory: 'butterfly_wings', accHex: 0xf0abfc },
  { vi: 'Xanh Ngọc Lam', en: 'Turquoise Wave', primary: 0x06b6d4, secondary: 0xfef08a, emissive: 0x083344, css: '#22d3ee', pattern: 'tropical', accessory: 'none', accHex: 0x22d3ee },
  { vi: 'Đỏ Đô Huyền Bí', en: 'Ruby Seduction', primary: 0x9f1239, secondary: 0xfda4af, emissive: 0x4c0519, css: '#fb7185', pattern: 'lace', accessory: 'demon_wings', accHex: 0xf43f5e },
  { vi: 'Vàng Chanh Hè', en: 'Citrus Summer', primary: 0xeab308, secondary: 0xfef9c3, emissive: 0x422006, css: '#facc15', pattern: 'tropical', accessory: 'none', accHex: 0xfde047 },
  { vi: 'Xanh Đêm Sao', en: 'Starlit Navy', primary: 0x1d4ed8, secondary: 0x93c5fd, emissive: 0x172554, css: '#60a5fa', pattern: 'starlight', accessory: 'xianxia_ribbon', accHex: 0x93c5fd },
  { vi: 'Bạch Kim Lấp Lánh', en: 'Platinum Shimmer', primary: 0xe2e8f0, secondary: 0xfde047, emissive: 0x334155, css: '#fef08a', pattern: 'neon_trim', accessory: 'sacred_halo', accHex: 0xfef08a },
];

const FANTASY_PALETTES: readonly ColorTheme[] = [
  { vi: 'Tử Vi Thánh Nữ', en: 'Amethyst Saintess', primary: 0x8b5cf6, secondary: 0xe9d5ff, emissive: 0x2e1065, css: '#c4b5fd', pattern: 'starlight', accessory: 'butterfly_wings', accHex: 0xc084fc },
  { vi: 'Phượng Hoàng Kim Diệm', en: 'Golden Phoenix', primary: 0xf59e0b, secondary: 0xfef08a, emissive: 0x5c2d00, css: '#fbbf24', pattern: 'gold_brocade', accessory: 'xianxia_ribbon', accHex: 0xfbbf24 },
  { vi: 'Bạch Kim Thiên Sứ', en: 'Seraphim White', primary: 0xf8fafc, secondary: 0xfde68a, emissive: 0x334155, css: '#f8fafc', pattern: 'silk', accessory: 'angel_wings', accHex: 0xf8fafc },
  { vi: 'Băng Phách Nữ Hoàng', en: 'Cryo Sovereign', primary: 0x38bdf8, secondary: 0xe0f2fe, emissive: 0x0c4a6e, css: '#7dd3fc', pattern: 'starlight', accessory: 'sacred_halo', accHex: 0x7dd3fc },
  { vi: 'Huyết Nguyệt Ma Cơ', en: 'Bloodmoon Empress', primary: 0xbe123c, secondary: 0x1e1b2e, emissive: 0x4c0519, css: '#fb7185', pattern: 'gold_brocade', accessory: 'demon_wings', accHex: 0xf43f5e },
  { vi: 'Đào Hoa Tiên Tử', en: 'Peach Blossom Fairy', primary: 0xf472b6, secondary: 0xfff1f2, emissive: 0x500724, css: '#f9a8d4', pattern: 'silk', accessory: 'butterfly_wings', accHex: 0xf472b6 },
  { vi: 'Phỉ Thúy Ngọc Nữ', en: 'Imperial Jade', primary: 0x10b981, secondary: 0xfde68a, emissive: 0x064e3b, css: '#34d399', pattern: 'gold_brocade', accessory: 'xianxia_ribbon', accHex: 0x34d399 },
  { vi: 'Ngân Hà Tinh Tú', en: 'Celestial Nebula', primary: 0x4f46e5, secondary: 0x38bdf8, emissive: 0x1e1b4b, css: '#818cf8', pattern: 'starlight', accessory: 'sacred_halo', accHex: 0x818cf8 },
  { vi: 'Hoàng Kim Đế Hậu', en: 'Sovereign Gold', primary: 0xd97706, secondary: 0xfef3c7, emissive: 0x451a03, css: '#fcd34d', pattern: 'gold_brocade', accessory: 'sacred_halo', accHex: 0xfbbf24 },
  { vi: 'Hắc Tinh Huyền Nữ', en: 'Obsidian Mystic', primary: 0x1e1b2e, secondary: 0x38bdf8, emissive: 0x1e1b4b, css: '#94a3b8', pattern: 'neon_trim', accessory: 'demon_wings', accHex: 0x38bdf8 },
  { vi: 'Anh Đào Dạ Hội', en: 'Sakura Gala', primary: 0xfb7185, secondary: 0xfde68a, emissive: 0x4c0519, css: '#fda4af', pattern: 'lace', accessory: 'butterfly_wings', accHex: 0xfda4af },
  { vi: 'Nguyệt Cung Bạch Y', en: 'Lunar Palace', primary: 0xe2e8f0, secondary: 0x93c5fd, emissive: 0x1e293b, css: '#e0f2fe', pattern: 'silk', accessory: 'xianxia_ribbon', accHex: 0xbae6fd },
  { vi: 'Tử Đằng Mộng Mơ', en: 'Wisteria Dream', primary: 0xa855f7, secondary: 0xfce7f3, emissive: 0x3b0764, css: '#d8b4fe', pattern: 'lace', accessory: 'butterfly_wings', accHex: 0xd8b4fe },
  { vi: 'Thanh Long Tiên Cơ', en: 'Azure Dragoness', primary: 0x0284c7, secondary: 0x5eead4, emissive: 0x082f49, css: '#38bdf8', pattern: 'gold_brocade', accessory: 'xianxia_ribbon', accHex: 0x22d3ee },
  { vi: 'Hỏa Phượng Hồng Nhan', en: 'Scarlet Phoenix', primary: 0xea580c, secondary: 0xfde047, emissive: 0x431407, css: '#fb923c', pattern: 'gold_brocade', accessory: 'xianxia_ribbon', accHex: 0xf97316 },
  { vi: 'Bích Hải Thanh Liên', en: 'Lotus Sea', primary: 0x0d9488, secondary: 0xccfbf1, emissive: 0x134e4a, css: '#2dd4bf', pattern: 'silk', accessory: 'sacred_halo', accHex: 0x5eead4 },
  { vi: 'Dạ Quỳnh Trắng Bạc', en: 'Moonflower Lace', primary: 0xf1f5f9, secondary: 0xc4b5fd, emissive: 0x334155, css: '#e2e8f0', pattern: 'lace', accessory: 'angel_wings', accHex: 0xe9d5ff },
  { vi: 'Hồng Hạc Tiên Vũ', en: 'Crimson Crane', primary: 0xe11d48, secondary: 0xfef2f2, emissive: 0x4c0519, css: '#fb7185', pattern: 'silk', accessory: 'xianxia_ribbon', accHex: 0xfda4af },
  { vi: 'Lưu Ly Băng Tâm', en: 'Glazed Crystal', primary: 0x06b6d4, secondary: 0xf0f9ff, emissive: 0x083344, css: '#67e8f9', pattern: 'starlight', accessory: 'angel_wings', accHex: 0x67e8f9 },
  { vi: 'Trà Xanh Thanh Nhã', en: 'Matcha Grace', primary: 0x22c55e, secondary: 0xecfccb, emissive: 0x14532d, css: '#4ade80', pattern: 'silk', accessory: 'none', accHex: 0x86efac },
  { vi: 'Kim Điệp Hoàng Hôn', en: 'Dusk Butterfly', primary: 0xc026d3, secondary: 0xfbbf24, emissive: 0x4a044e, css: '#e879f9', pattern: 'gold_brocade', accessory: 'butterfly_wings', accHex: 0xfbbf24 },
  { vi: 'Tuyết Liên Thánh Y', en: 'Snow Lotus Robe', primary: 0xe0f2fe, secondary: 0x7dd3fc, emissive: 0x0c4a6e, css: '#bae6fd', pattern: 'lace', accessory: 'sacred_halo', accHex: 0xe0f2fe },
  { vi: 'Chu Tước Liệt Hỏa', en: 'Vermilion Bird', primary: 0xdc2626, secondary: 0xfacc15, emissive: 0x450a0a, css: '#f87171', pattern: 'gold_brocade', accessory: 'xianxia_ribbon', accHex: 0xfacc15 },
  { vi: 'Lam Ngọc Dạ Quang', en: 'Sapphire Nocturne', primary: 0x2563eb, secondary: 0x93c5fd, emissive: 0x172554, css: '#60a5fa', pattern: 'starlight', accessory: 'sacred_halo', accHex: 0x60a5fa },
  { vi: 'Hồng Điệp Cẩm Tú', en: 'Brocade Rose', primary: 0xdb2777, secondary: 0xfde68a, emissive: 0x500724, css: '#f472b6', pattern: 'gold_brocade', accessory: 'butterfly_wings', accHex: 0xfde68a },
  { vi: 'Tử Lôi Thần Cơ', en: 'Violet Thunder', primary: 0x7c3aed, secondary: 0x38bdf8, emissive: 0x2e1065, css: '#a78bfa', pattern: 'neon_trim', accessory: 'sacred_halo', accHex: 0xc084fc },
  { vi: 'Bạch Hạc Vân Tiêu', en: 'Cloud Crane', primary: 0xf8fafc, secondary: 0x38bdf8, emissive: 0x1e293b, css: '#f1f5f9', pattern: 'silk', accessory: 'angel_wings', accHex: 0x7dd3fc },
  { vi: 'Mị Hồ Tuyết Nguyệt', en: 'Frost Fox', primary: 0xf43f5e, secondary: 0xf8fafc, emissive: 0x4c0519, css: '#fda4af', pattern: 'silk', accessory: 'xianxia_ribbon', accHex: 0xfda4af },
  { vi: 'Ngọc Lan Mùa Xuân', en: 'Magnolia Bloom', primary: 0xf59e0b, secondary: 0xfef9c3, emissive: 0x451a03, css: '#fde047', pattern: 'lace', accessory: 'butterfly_wings', accHex: 0xfef08a },
  { vi: 'Thiên Hà Vĩnh Hằng', en: 'Eternal Astral', primary: 0x6366f1, secondary: 0xf472b6, emissive: 0x1e1b4b, css: '#a5b4fc', pattern: 'starlight', accessory: 'angel_wings', accHex: 0xf472b6 },
];

function buildCatalog(): OutfitDefinition[] {
  const list: OutfitDefinition[] = [];

  // === 100 SEXY / BEACH / MIDRIFF / HIGH-SLIT OUTFITS ===
  // 1) 25 Bikini 2 Mảnh Biển Hè (VrmBeachBikini)
  for (let i = 0; i < 25; i++) {
    const p = SEXY_PALETTES[i];
    list.push({
      id: `sexy_bikini_${i + 1}`,
      nameVi: `Bikini Biển · ${p.vi}`,
      nameEn: `Beach Bikini · ${p.en}`,
      category: 'sexy_beach',
      subGroup: 'bikini',
      baseModelKey: 'VrmBeachBikini',
      primaryHex: p.primary,
      secondaryHex: p.secondary,
      emissiveHex: p.emissive,
      emissiveIntensity: 0.22,
      metalness: p.pattern === 'silk' || p.pattern === 'neon_trim' ? 0.24 : 0.1,
      roughness: 0.44,
      pattern: p.pattern,
      accessory: i % 4 === 0 ? p.accessory : 'none',
      accessoryHex: p.accHex,
      unlockStoneCost: i < 8 ? 0 : 25 + (i % 5) * 10,
      badgeColorCss: p.css,
    });
  }

  // 2) 25 Croptop Hở Eo + Quần Short Ngắn (VrmMidriffShorts)
  for (let i = 0; i < 25; i++) {
    const p = SEXY_PALETTES[(i + 5) % SEXY_PALETTES.length];
    list.push({
      id: `sexy_midriff_${i + 1}`,
      nameVi: `Croptop Hở Eo · ${p.vi}`,
      nameEn: `Midriff & Shorts · ${p.en}`,
      category: 'sexy_beach',
      subGroup: 'midriff_shorts',
      baseModelKey: 'VrmMidriffShorts',
      primaryHex: p.primary,
      secondaryHex: p.secondary,
      emissiveHex: p.emissive,
      emissiveIntensity: 0.2,
      metalness: 0.16,
      roughness: 0.48,
      pattern: p.pattern,
      accessory: i % 4 === 1 ? p.accessory : 'none',
      accessoryHex: p.accHex,
      unlockStoneCost: i < 6 ? 0 : 30 + (i % 5) * 10,
      badgeColorCss: p.css,
    });
  }

  // 3) 25 Váy Xẻ Đùi Cao Trung Hoa & Gothic Hở Vai (VrmPhoenixGoddess, VrmAbyssEmpress, VrmGothCatMini, VrmBloodGirl)
  const slitModels: HeroModelKey[] = ['VrmPhoenixGoddess', 'VrmAbyssEmpress', 'VrmGothCatMini', 'VrmBloodGirl'];
  for (let i = 0; i < 25; i++) {
    const p = SEXY_PALETTES[(i + 11) % SEXY_PALETTES.length];
    const mk = slitModels[i % slitModels.length];
    const prefixVi = mk === 'VrmPhoenixGoddess' ? 'Váy Xẻ Phượng' : mk === 'VrmAbyssEmpress' ? 'Yêu Hậu Xẻ Tà' : mk === 'VrmGothCatMini' ? 'Dạ Miêu Hở Vai' : 'Trễ Vai Quyến Rũ';
    const prefixEn = mk === 'VrmPhoenixGoddess' ? 'Phoenix High-Slit' : mk === 'VrmAbyssEmpress' ? 'Empress Slit' : mk === 'VrmGothCatMini' ? 'Goth Cat Mini' : 'Off-Shoulder Glam';
    list.push({
      id: `sexy_slit_${i + 1}`,
      nameVi: `${prefixVi} · ${p.vi}`,
      nameEn: `${prefixEn} · ${p.en}`,
      category: 'sexy_beach',
      subGroup: 'slit_gothic',
      baseModelKey: mk,
      primaryHex: p.primary,
      secondaryHex: p.secondary,
      emissiveHex: p.emissive,
      emissiveIntensity: 0.26,
      metalness: 0.22,
      roughness: 0.42,
      pattern: p.pattern,
      accessory: i % 3 === 0 ? p.accessory : 'none',
      accessoryHex: p.accHex,
      unlockStoneCost: i < 4 ? 0 : 35 + (i % 5) * 10,
      badgeColorCss: p.css,
    });
  }

  // 4) 25 Sườn Xám Xẻ Tà & Mùa Hè Váy Ngắn / Short (VrmCatQipao, VrmSummerMini, VrmSummerShort, VrmStarlight)
  const summerModels: HeroModelKey[] = ['VrmCatQipao', 'VrmSummerMini', 'VrmSummerShort', 'VrmStarlight'];
  for (let i = 0; i < 25; i++) {
    const p = SEXY_PALETTES[(i + 17) % SEXY_PALETTES.length];
    const mk = summerModels[i % summerModels.length];
    const prefixVi = mk === 'VrmCatQipao' ? 'Sườn Xám Xẻ' : mk === 'VrmSummerMini' ? 'Váy Ngắn Hè' : mk === 'VrmSummerShort' ? 'Short Hè Mát' : 'Trễ Vai Đêm';
    const prefixEn = mk === 'VrmCatQipao' ? 'Slit Qipao' : mk === 'VrmSummerMini' ? 'Summer Mini' : mk === 'VrmSummerShort' ? 'Hot Shorts' : 'Starlit Shoulder';
    list.push({
      id: `sexy_qipao_${i + 1}`,
      nameVi: `${prefixVi} · ${p.vi}`,
      nameEn: `${prefixEn} · ${p.en}`,
      category: 'sexy_beach',
      subGroup: 'qipao_summer',
      baseModelKey: mk,
      primaryHex: p.primary,
      secondaryHex: p.secondary,
      emissiveHex: p.emissive,
      emissiveIntensity: 0.2,
      metalness: 0.16,
      roughness: 0.48,
      pattern: p.pattern,
      accessory: i % 5 === 0 ? p.accessory : 'none',
      accessoryHex: p.accHex,
      unlockStoneCost: i < 2 ? 0 : 25 + (i % 5) * 10,
      badgeColorCss: p.css,
    });
  }

  // === 100 ELEGANT CHINESE FANTASY / COUTURE OUTFITS (Tử Vi Nhi · Phượng Kim Hoàng · Bạch Ngưng Băng · Lâm Đào Tiên) ===
  // 5) 30 Bộ Kiểu Tử Vi Nhi (VrmVioletFantasy)
  for (let i = 0; i < 30; i++) {
    const p = FANTASY_PALETTES[i % FANTASY_PALETTES.length];
    list.push({
      id: `fan_tuvinhi_${i + 1}`,
      nameVi: `Tử Vi Couture · ${p.vi}`,
      nameEn: `Vivian Couture · ${p.en}`,
      category: 'fantasy_elegant',
      subGroup: 'tuvinhi_style',
      baseModelKey: 'VrmVioletFantasy',
      primaryHex: p.primary,
      secondaryHex: p.secondary,
      emissiveHex: p.emissive,
      emissiveIntensity: 0.25,
      metalness: 0.26,
      roughness: 0.4,
      pattern: p.pattern,
      accessory: i % 2 === 0 ? p.accessory : 'none',
      accessoryHex: p.accHex,
      unlockStoneCost: i < 8 ? 0 : 30 + (i % 6) * 10,
      badgeColorCss: p.css,
    });
  }

  // 6) 25 Bộ Kiểu Pháp Sư Trung Hoa Đế Hậu (VrmPhoenixGoddess & VrmAbyssEmpress)
  for (let i = 0; i < 25; i++) {
    const p = FANTASY_PALETTES[(i + 3) % FANTASY_PALETTES.length];
    const isPkh = i % 2 === 0;
    list.push({
      id: `fan_donghua_${i + 1}`,
      nameVi: `${isPkh ? 'Phượng Hoàng Y' : 'Băng Đế Y'} · ${p.vi}`,
      nameEn: `${isPkh ? 'Phoenix Gown' : 'Empress Robe'} · ${p.en}`,
      category: 'fantasy_elegant',
      subGroup: 'donghua_empress',
      baseModelKey: isPkh ? 'VrmPhoenixGoddess' : 'VrmAbyssEmpress',
      primaryHex: p.primary,
      secondaryHex: p.secondary,
      emissiveHex: p.emissive,
      emissiveIntensity: 0.28,
      metalness: 0.28,
      roughness: 0.38,
      pattern: p.pattern,
      accessory: i % 2 === 0 ? p.accessory : 'xianxia_ribbon',
      accessoryHex: p.accHex,
      unlockStoneCost: i < 6 ? 0 : 40 + (i % 5) * 10,
      badgeColorCss: p.css,
    });
  }

  // 7) 25 Bộ Kiểu Lâm Đào Tiên (VrmPinkStrapless — Cúp ngực công chúa hoa tiên)
  for (let i = 0; i < 25; i++) {
    const p = FANTASY_PALETTES[(i + 8) % FANTASY_PALETTES.length];
    list.push({
      id: `fan_lamdaotien_${i + 1}`,
      nameVi: `Đào Tiên Lễ Phục · ${p.vi}`,
      nameEn: `Fairy Gown · ${p.en}`,
      category: 'fantasy_elegant',
      subGroup: 'lamdaotien_style',
      baseModelKey: 'VrmPinkStrapless',
      primaryHex: p.primary,
      secondaryHex: p.secondary,
      emissiveHex: p.emissive,
      emissiveIntensity: 0.22,
      metalness: 0.18,
      roughness: 0.44,
      pattern: p.pattern,
      accessory: i % 3 === 0 ? p.accessory : 'none',
      accessoryHex: p.accHex,
      unlockStoneCost: i < 4 ? 0 : 30 + (i % 5) * 10,
      badgeColorCss: p.css,
    });
  }

  // 8) 20 Bộ Hán Phục · Hồ Tiên · Mộng Điệp · Thủy Tiên (VrmHanfuRed, VrmFoxFairy, VrmOdango, VrmWaterGirl, VrmFlowerGirl)
  const hanfuModels: HeroModelKey[] = ['VrmHanfuRed', 'VrmFoxFairy', 'VrmOdango', 'VrmWaterGirl', 'VrmFlowerGirl'];
  for (let i = 0; i < 20; i++) {
    const p = FANTASY_PALETTES[(i + 14) % FANTASY_PALETTES.length];
    const mk = hanfuModels[i % hanfuModels.length];
    const labelVi = mk === 'VrmHanfuRed' ? 'Hán Phục Tiên' : mk === 'VrmFoxFairy' ? 'Cửu Vĩ Tiên Y' : mk === 'VrmOdango' ? 'Mộng Điệp Cẩm' : mk === 'VrmWaterGirl' ? 'Thủy Tiên Lụa' : 'Hoa Tiên Y';
    const labelEn = mk === 'VrmHanfuRed' ? 'Imperial Hanfu' : mk === 'VrmFoxFairy' ? 'Fox Fairy Silk' : mk === 'VrmOdango' ? 'Lotus Qipao' : mk === 'VrmWaterGirl' ? 'Aqua Fairy' : 'Floral Gown';
    list.push({
      id: `fan_hanfu_${i + 1}`,
      nameVi: `${labelVi} · ${p.vi}`,
      nameEn: `${labelEn} · ${p.en}`,
      category: 'fantasy_elegant',
      subGroup: 'hanfu_immortal',
      baseModelKey: mk,
      primaryHex: p.primary,
      secondaryHex: p.secondary,
      emissiveHex: p.emissive,
      emissiveIntensity: 0.22,
      metalness: 0.2,
      roughness: 0.44,
      pattern: p.pattern,
      accessory: i % 3 === 0 ? p.accessory : 'none',
      accessoryHex: p.accHex,
      unlockStoneCost: i < 2 ? 0 : 35 + (i % 4) * 10,
      badgeColorCss: p.css,
    });
  }

  return list;
}

const EVERY_OUTFIT: readonly OutfitDefinition[] = buildCatalog();
/** Saves keep what was bought, even while its model is shelved. */
const EVERY_OUTFIT_ID: ReadonlySet<string> = new Set(EVERY_OUTFIT.map((o) => o.id));

const SHELVED_MODELS: ReadonlySet<HeroModelKey> = new Set(
  Object.values(HERO_CLASSES).filter((h) => isShelved(h.id)).map((h) => h.modelKey)
);

/** An outfit is a whole model, so those of shelved heroes cannot be worn either. */
export const OUTFIT_CATALOG: readonly OutfitDefinition[] = EVERY_OUTFIT.filter((o) => !SHELVED_MODELS.has(o.baseModelKey));

const OUTFIT_BY_ID = new Map<string, OutfitDefinition>(OUTFIT_CATALOG.map((o) => [o.id, o]));

export function getOutfitById(id: string | undefined): OutfitDefinition | undefined {
  return id ? OUTFIT_BY_ID.get(id) : undefined;
}

export function createInitialWardrobeState(): OutfitWardrobeState {
  return {
    equippedByHero: {},
    unlockedIds: OUTFIT_CATALOG.filter((o) => o.unlockStoneCost === 0).map((o) => o.id),
    allUnlocked: false,
  };
}

export function cloneWardrobeState(src?: Partial<OutfitWardrobeState> | null): OutfitWardrobeState {
  const base = createInitialWardrobeState();
  if (!src) return base;
  const unlocked = new Set<string>(base.unlockedIds);
  if (Array.isArray(src.unlockedIds)) {
    for (const id of src.unlockedIds) {
      if (EVERY_OUTFIT_ID.has(id)) unlocked.add(id);
    }
  }
  const equipped: Partial<Record<HeroClassId, string>> = {};
  if (src.equippedByHero && typeof src.equippedByHero === 'object') {
    for (const [k, v] of Object.entries(src.equippedByHero)) {
      if (typeof v === 'string' && EVERY_OUTFIT_ID.has(v)) {
        equipped[k as HeroClassId] = v;
      }
    }
  }
  return {
    equippedByHero: equipped,
    unlockedIds: Array.from(unlocked),
    allUnlocked: Boolean(src.allUnlocked),
  };
}

export function isOutfitUnlocked(state: OutfitWardrobeState, outfitId: string): boolean {
  if (state.allUnlocked) return true;
  const def = OUTFIT_BY_ID.get(outfitId);
  if (!def) return false;
  return def.unlockStoneCost === 0 || state.unlockedIds.includes(outfitId);
}

export function unlockOutfit(
  state: OutfitWardrobeState,
  spiritStones: number,
  outfitId: string
): { ok: boolean; remainingStones: number; reasonVi: string; reasonEn: string } {
  const def = OUTFIT_BY_ID.get(outfitId);
  if (!def) return { ok: false, remainingStones: spiritStones, reasonVi: 'Không tìm thấy trang phục', reasonEn: 'Outfit not found' };
  if (isOutfitUnlocked(state, outfitId)) {
    return { ok: true, remainingStones: spiritStones, reasonVi: 'Đã sở hữu trang phục này', reasonEn: 'Already owned' };
  }
  if (spiritStones < def.unlockStoneCost) {
    return {
      ok: false,
      remainingStones: spiritStones,
      reasonVi: `Cần ${def.unlockStoneCost} Linh Thạch`,
      reasonEn: `Needs ${def.unlockStoneCost} Spirit Stones`,
    };
  }
  state.unlockedIds.push(outfitId);
  return {
    ok: true,
    remainingStones: spiritStones - def.unlockStoneCost,
    reasonVi: `Đã mở khóa ${def.nameVi}!`,
    reasonEn: `Unlocked ${def.nameEn}!`,
  };
}
