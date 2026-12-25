import type { HeroClassDefinition } from '../../core/types';

export const RosalynxNuTuong: HeroClassDefinition = {
  id: 'RosalynxNuTuong',
  gender: 'female',
  styleTag: 'Mới · Nữ Tướng Tóc Hồng',
  title: 'Rosalynx · Hồng Bạo Nữ Tướng',
  heroName: 'Rosalynx',
  element: 'Hoa',
  modelKey: 'SfRosalynxPink',
  roleSummary: 'Nữ tướng tóc hồng bồng bềnh đội mũ sĩ quan, quần short jean & giày cao gót đỏ siêu mẫu — xung kích bùng nổ liệt diễm & càn quét không đối thủ!',
  baseHp: 218,
  baseMp: 120,
  baseAttack: 38,
  baseDefense: 14,
  moveSpeed: 8.6,
  critChance: 0.38,
  basicAttackRange: 3.65,
  basicAttackIsRanged: false,
  basicAttackCooldown: 0.24,
  accentColor: '#f43f5e',
  skills: [
    { slot: 1, id: 'rosa-riot-dash', name: 'Hồng Bạo Xung Kích', description: 'Lướt 9.0m chém lửa hồng phá tan đội hình yêu ma.', element: 'Hoa', mpCost: 16, cooldown: 3.0, damageMultiplier: 2.8, range: 9.0, radius: 3.7, kind: 'dash_slash', colorHex: 0xf43f5e, icon: '🌹' },
    { slot: 2, id: 'rosa-crimson-slam', name: 'Xích Đế Chấn Địa', description: 'Giáng sóng lửa 6.0m đánh bật & thiêu đốt toàn bộ địch xung quanh.', element: 'Hoa', mpCost: 22, cooldown: 4.5, damageMultiplier: 2.9, range: 6.0, radius: 6.0, kind: 'earth_slam', colorHex: 0xfb7185, icon: '🔥' },
    { slot: 3, id: 'rosa-pink-rain', name: 'Mưa Kiếm Phấn Hồng', description: 'Triệu hồi mưa kiếm hỏa diễm trút xuống mục tiêu từ xa.', element: 'Hoa', mpCost: 24, cooldown: 5.0, damageMultiplier: 2.85, range: 14.0, radius: 5.2, kind: 'sword_rain', colorHex: 0xf43f5e, icon: '⚔️' },
  ],
  ultimate: { id: 'rosa-riot-burst', name: 'Hồng Bạo Đế Vương · Hỏa Phượng Liệt Không', shortName: 'Hồng Bạo Trảm', description: 'Bùng nổ kiếm vực hỏa hồng 10.6m thiêu rụi toàn chiến trường!', element: 'Hoa', mpCost: 40, cooldown: 13.0, damageMultiplier: 5.4, radius: 10.6, kind: 'crimson_velvet_burst', colorHex: 0xf43f5e, colorCss: '#fda4af', icon: '🌹' },
};
