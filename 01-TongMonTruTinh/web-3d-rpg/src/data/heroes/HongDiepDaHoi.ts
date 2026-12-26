import type { HeroClassDefinition } from '../../core/types';

export const HongDiepDaHoi: HeroClassDefinition = {
  id: 'HongDiepDaHoi',
  gender: 'female',
  styleTag: 'Mới · Váy Da Đỏ Quyến Rũ',
  title: 'Hồng Điệp · Váy Đỏ Dạ Vũ',
  heroName: 'Hồng Điệp',
  element: 'Hoa',
  modelKey: 'SfSexyDressWoman',
  roleSummary: 'Mỹ nhân tóc bob đen diện váy da đỏ rượu vang ôm dáng & giày gót nhọn — tấn công cực nhanh, múa kiếm huyết hồng & hút máu liên tục!',
  baseHp: 212,
  baseMp: 122,
  baseAttack: 37,
  baseDefense: 13,
  moveSpeed: 8.7,
  critChance: 0.38,
  basicAttackRange: 3.6,
  basicAttackIsRanged: false,
  basicAttackCooldown: 0.24,
  accentColor: '#e11d48',
  skills: [
    { slot: 1, id: 'hongdiep-scarlet-dash', name: 'Huyết Điệp Thuấn Trảm', description: 'Lao 9.0m để lại cánh bướm đỏ rực chém xuyên địch.', element: 'Hoa', mpCost: 16, cooldown: 2.9, damageMultiplier: 2.75, range: 9.0, radius: 3.6, kind: 'dash_slash', colorHex: 0xe11d48, icon: '🦋' },
    { slot: 2, id: 'hongdiep-ruby-aoe', name: 'Hồng Liên Nở Rộ', description: 'Bùng phát sóng kiếm đỏ thẫm 5.8m gây sát thương bạo kích.', element: 'Hoa', mpCost: 21, cooldown: 4.4, damageMultiplier: 2.8, range: 5.8, radius: 5.8, kind: 'aoe_self', colorHex: 0xf43f5e, icon: '❤️‍🔥' },
    { slot: 3, id: 'hongdiep-crimson-vortex', name: 'Mị Ảnh Huyết Xoáy', description: 'Cuộn xoáy đỏ rượu 5.6m hồi phục sinh lực & đốt cháy mục tiêu.', element: 'Hoa', mpCost: 23, cooldown: 5.0, damageMultiplier: 2.75, range: 5.6, radius: 5.6, kind: 'blood_vortex', colorHex: 0xbe123c, icon: '🩸' },
  ],
  ultimate: { id: 'hongdiep-blood-moon', name: 'Huyết Nguyệt Hồng Điệp · Tuyệt Sắc Trảm', shortName: 'Huyết Điệp Vực', description: 'Triệu hồi Huyết Nguyệt 10.5m chém nát toàn bộ yêu ma!', element: 'Hoa', mpCost: 40, cooldown: 13.0, damageMultiplier: 5.3, radius: 10.5, kind: 'blood_moon', colorHex: 0xe11d48, colorCss: '#fda4af', icon: '🦋' },
};
