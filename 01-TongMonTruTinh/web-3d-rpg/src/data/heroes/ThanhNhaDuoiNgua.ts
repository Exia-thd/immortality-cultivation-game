import type { HeroClassDefinition } from '../../core/types';

export const ThanhNhaDuoiNgua: HeroClassDefinition = {
  id: 'ThanhNhaDuoiNgua',
  gender: 'female',
  styleTag: 'Mới · Đuôi Ngựa Tối Giản',
  title: 'Thanh Nhã · Kiếm Vũ Thanh Lịch',
  heroName: 'Thanh Nhã',
  element: 'Kim',
  modelKey: 'SfEleganceSimplicity',
  roleSummary: 'Thiếu nữ tóc buộc đuôi ngựa cao thanh lịch diện đồ trắng tối giản chân dài miên man — kiếm pháp thanh thoát, tinh chuẩn và tốc độ cao!',
  baseHp: 210,
  baseMp: 124,
  baseAttack: 36,
  baseDefense: 13,
  moveSpeed: 8.7,
  critChance: 0.37,
  basicAttackRange: 3.6,
  basicAttackIsRanged: false,
  basicAttackCooldown: 0.24,
  accentColor: '#e2e8f0',
  skills: [
    { slot: 1, id: 'thanhnha-grace-dash', name: 'Thanh Phong Lướt Kiếm', description: 'Lướt nhẹ nhàng 9.0m chém kiếm khí bạc sắc lẹm.', element: 'Kim', mpCost: 16, cooldown: 2.9, damageMultiplier: 2.7, range: 9.0, radius: 3.6, kind: 'dash_slash', colorHex: 0xe2e8f0, icon: '🤍' },
    { slot: 2, id: 'thanhnha-star-bolts', name: 'Ngân Quang Phi Kiếm', description: 'Phóng 5 mũi phi kiếm trắng bạc truy kích mục tiêu tầm xa.', element: 'Kim', mpCost: 20, cooldown: 4.2, damageMultiplier: 2.65, range: 14.0, radius: 4.2, kind: 'fan_projectiles', colorHex: 0x38bdf8, icon: '🌠' },
    { slot: 3, id: 'thanhnha-pure-shield', name: 'Bạch Ngọc Hộ Thân', description: 'Tạo lá chắn linh ngọc giảm sát thương & hồi phục tinh lực.', element: 'Kim', mpCost: 22, cooldown: 5.4, damageMultiplier: 2.2, range: 5.2, radius: 5.2, kind: 'shield_buff', colorHex: 0xf8fafc, icon: '🛡️' },
  ],
  ultimate: { id: 'thanhnha-starlight', name: 'Ngân Hà Tinh Quang · Bạch Kiếm Vô Song', shortName: 'Tinh Quang Vực', description: 'Giáng mưa kiếm tinh quang 10.5m quét sạch mọi yêu ma!', element: 'Kim', mpCost: 40, cooldown: 13.0, damageMultiplier: 5.25, radius: 10.5, kind: 'starlight_rain', colorHex: 0xe2e8f0, colorCss: '#f8fafc', icon: '🌠' },
};
