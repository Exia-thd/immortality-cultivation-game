import type { HeroClassDefinition } from '../../core/types';

export const NgocDaoTienCo: HeroClassDefinition = {
  id: 'NgocDaoTienCo',
  gender: 'female',
  styleTag: 'Mới · Tiên Cơ Tóc Hồng T-Pose',
  title: 'Ngọc Đào · Kim Quang Tiên Cơ',
  heroName: 'Ngọc Đào',
  element: 'Kim',
  modelKey: 'SfStylizedTpose',
  roleSummary: 'Tiên cơ tóc hồng đào diện bikini xanh viền vàng dáng T-pose chuẩn chỉnh — múa kiếm linh hoạt cực mượt, triệu hồi mưa kiếm hoàng kim!',
  baseHp: 214,
  baseMp: 124,
  baseAttack: 37,
  baseDefense: 14,
  moveSpeed: 8.6,
  critChance: 0.37,
  basicAttackRange: 3.65,
  basicAttackIsRanged: false,
  basicAttackCooldown: 0.24,
  accentColor: '#f59e0b',
  skills: [
    { slot: 1, id: 'ngocdao-gold-dash', name: 'Kim Đào Thuấn Kiếm', description: 'Lướt 9.0m tung kiếm khí vàng óng xuyên giáp địch.', element: 'Kim', mpCost: 16, cooldown: 3.0, damageMultiplier: 2.75, range: 9.0, radius: 3.6, kind: 'dash_slash', colorHex: 0xf59e0b, icon: '🍑' },
    { slot: 2, id: 'ngocdao-sword-rain', name: 'Vạn Kiếm Hoàng Kim', description: 'Gọi cơn mưa kim kiếm sắc bén giáng xuống vùng 5.4m.', element: 'Kim', mpCost: 22, cooldown: 4.5, damageMultiplier: 2.85, range: 14.0, radius: 5.4, kind: 'sword_rain', colorHex: 0xfbbf24, icon: '⚔️' },
    { slot: 3, id: 'ngocdao-radiance-aoe', name: 'Kim Quang Chấn Đãng', description: 'Bùng phát vòng ánh sáng hoàng kim 5.8m quét sạch địch gần.', element: 'Kim', mpCost: 22, cooldown: 4.8, damageMultiplier: 2.75, range: 5.8, radius: 5.8, kind: 'aoe_self', colorHex: 0xfcd34d, icon: '✨' },
  ],
  ultimate: { id: 'ngocdao-sunflower', name: 'Hoàng Kim Tiên Vực · Nhật Quang Phá Ma', shortName: 'Kim Quang Vực', description: 'Khai mở kiếm vực hoàng kim 10.5m tiêu diệt toàn bộ yêu ma!', element: 'Kim', mpCost: 40, cooldown: 13.0, damageMultiplier: 5.3, radius: 10.5, kind: 'sunflower_radiance', colorHex: 0xf59e0b, colorCss: '#fde68a', icon: '✨' },
};
