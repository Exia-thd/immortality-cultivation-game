import type { HeroClassDefinition } from '../../core/types';

export const HinataBikini: HeroClassDefinition = {
  id: 'HinataBikini',
  gender: 'female',
  styleTag: 'Mới · Hinata Bikini Đen',
  title: 'Hinata · Bạch Nhãn Nhu Quyền',
  heroName: 'Hinata',
  element: 'Thuy',
  modelKey: 'SfHinataBikini',
  roleSummary: 'Nữ ninja tóc đen dài mượt diện bikini đen dáng siêu mẫu — khai mở Bạch Nhãn nhìn thấu điểm yếu, tung Bát Quái Liên Trảm & Song Sư Thủy Lôi!',
  baseHp: 216,
  baseMp: 128,
  baseAttack: 38,
  baseDefense: 14,
  moveSpeed: 8.7,
  critChance: 0.4,
  basicAttackRange: 3.65,
  basicAttackIsRanged: false,
  basicAttackCooldown: 0.23,
  accentColor: '#818cf8',
  skills: [
    { slot: 1, id: 'hinata-palm-dash', name: 'Nhu Bộ · Không Chưởng Trảm', description: 'Lướt chớp 9.2m đánh trúng huyệt đạo gây sát thương bạo kích.', element: 'Thuy', mpCost: 16, cooldown: 2.9, damageMultiplier: 2.8, range: 9.2, radius: 3.7, kind: 'dash_slash', colorHex: 0x818cf8, icon: '👁️' },
    { slot: 2, id: 'hinata-lion-fists', name: 'Nhu Bộ · Song Sư Thủy Ba', description: 'Phóng sóng năng lượng Song Sư xanh tím 6.0m hất tung địch.', element: 'Thuy', mpCost: 22, cooldown: 4.5, damageMultiplier: 2.9, range: 6.0, radius: 6.0, kind: 'water_surge', colorHex: 0x6366f1, icon: '🦁' },
    { slot: 3, id: 'hinata-rotation-shield', name: 'Bát Quái Hồi Thiên', description: 'Xoay vòng chakra phòng ngự tuyệt đối & đẩy bật mọi đòn tấn công.', element: 'Thuy', mpCost: 22, cooldown: 5.4, damageMultiplier: 2.35, range: 5.4, radius: 5.4, kind: 'shield_buff', colorHex: 0x38bdf8, icon: '🌀' },
  ],
  ultimate: { id: 'hinata-water-dragon', name: 'Bạch Nhãn Bát Quái · Song Sư Diệt Thiên', shortName: 'Bát Quái Trảm', description: 'Bùng nổ thủy long chakra 10.6m đánh gục toàn bộ yêu ma!', element: 'Thuy', mpCost: 40, cooldown: 13.0, damageMultiplier: 5.4, radius: 10.6, kind: 'water_dragon', colorHex: 0x818cf8, colorCss: '#c7d2fe', icon: '👁️' },
};
