import type { HeroClassDefinition } from '../../core/types';

export const HacNgocDaHoi: HeroClassDefinition = {
  id: 'HacNgocDaHoi',
  gender: 'female',
  styleTag: 'Mới · Đầm Dạ Hội Xếp Bèo',
  title: 'Hắc Ngọc · Dạ Hội Siêu Mẫu',
  heroName: 'Hắc Ngọc',
  element: 'Ma',
  modelKey: 'SfRuffleDress',
  roleSummary: 'Quý cô chân dài siêu mẫu diện đầm dạ hội xếp bèo huyền bí — bước chân uyển chuyển, tung liên trảm bóng đêm & xoáy ma khí cực sắc!',
  baseHp: 210,
  baseMp: 126,
  baseAttack: 36,
  baseDefense: 13,
  moveSpeed: 8.6,
  critChance: 0.37,
  basicAttackRange: 3.6,
  basicAttackIsRanged: false,
  basicAttackCooldown: 0.25,
  accentColor: '#c084fc',
  skills: [
    { slot: 1, id: 'hacngoc-waltz-dash', name: 'Dạ Vũ Lướt Ảnh', description: 'Lướt uyển chuyển 8.8m chém xoáy hắc ngọc xuyên kẻ địch.', element: 'Ma', mpCost: 16, cooldown: 3.0, damageMultiplier: 2.7, range: 8.8, radius: 3.6, kind: 'dash_slash', colorHex: 0xc084fc, icon: '🖤' },
    { slot: 2, id: 'hacngoc-veil-bolts', name: 'Ngũ Ảnh Phi Đao', description: 'Phóng 5 đạo ám khí dạ quang xuyên thủng địch tầm xa.', element: 'Ma', mpCost: 20, cooldown: 4.2, damageMultiplier: 2.65, range: 14.0, radius: 4.2, kind: 'fan_projectiles', colorHex: 0xa855f7, icon: '✨' },
    { slot: 3, id: 'hacngoc-night-vortex', name: 'Hắc Ngọc Phệ Linh', description: 'Xoáy hắc quang 5.8m hút sinh lực & làm suy yếu yêu ma.', element: 'Ma', mpCost: 24, cooldown: 5.0, damageMultiplier: 2.8, range: 5.8, radius: 5.8, kind: 'blood_vortex', colorHex: 0x9333ea, icon: '🌙' },
  ],
  ultimate: { id: 'hacngoc-velvet-storm', name: 'Dạ Hội Huyền Nguyệt · Hắc Sa Bão Kiếm', shortName: 'Huyền Nguyệt Vực', description: 'Khai mở kiếm vực dạ hội 10.4m càn quét toàn bộ kẻ địch!', element: 'Ma', mpCost: 40, cooldown: 13.0, damageMultiplier: 5.25, radius: 10.4, kind: 'shadow_velvet_storm', colorHex: 0xc084fc, colorCss: '#e9d5ff', icon: '🖤' },
};
