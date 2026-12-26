import type { HeroClassDefinition } from '../../core/types';

export const AerithHongY: HeroClassDefinition = {
  id: 'AerithHongY',
  gender: 'female',
  styleTag: 'Mới · Aerith Đầm Đỏ Dạ Hội',
  title: 'Aerith · Hồng Y Thánh Nữ',
  heroName: 'Aerith',
  element: 'Moc',
  modelKey: 'SfAerithDress',
  roleSummary: 'Thánh nữ tóc dài thướt tha diện đầm đỏ dạ hội lộng lẫy — vừa hồi sinh linh lực toàn đội mạnh mẽ vừa giáng mưa tinh quang quét sạch chiến trường!',
  baseHp: 216,
  baseMp: 136,
  baseAttack: 35,
  baseDefense: 14,
  moveSpeed: 8.4,
  critChance: 0.35,
  basicAttackRange: 3.65,
  basicAttackIsRanged: false,
  basicAttackCooldown: 0.25,
  accentColor: '#fb7185',
  skills: [
    { slot: 1, id: 'aerith-petal-dash', name: 'Hồng Hoa Lướt Kiếm', description: 'Lướt 8.6m rải cánh hoa linh lực chém ngang kẻ địch.', element: 'Moc', mpCost: 16, cooldown: 3.1, damageMultiplier: 2.65, range: 8.6, radius: 3.6, kind: 'dash_slash', colorHex: 0xfb7185, icon: '🌺' },
    { slot: 2, id: 'aerith-holy-rain', name: 'Tinh Quang Mưa Kiếm', description: 'Gọi cơn mưa kiếm ánh sáng thánh khiết giáng xuống vùng 5.4m.', element: 'Moc', mpCost: 22, cooldown: 4.5, damageMultiplier: 2.85, range: 14.0, radius: 5.4, kind: 'sword_rain', colorHex: 0x34d399, icon: '🌟' },
    { slot: 3, id: 'aerith-planet-heal', name: 'Linh Tuyền Sinh Mệnh', description: 'Hồi phục sinh lực dồi dào cho bản thân & đồng đội kèm sóng đẩy lùi.', element: 'Moc', mpCost: 24, cooldown: 5.4, damageMultiplier: 2.25, range: 5.8, radius: 5.8, kind: 'heal_buff', colorHex: 0x10b981, icon: '💚' },
  ],
  ultimate: { id: 'aerith-lotus-bloom', name: 'Hồng Y Thánh Vực · Bách Hoa Tịnh Thế', shortName: 'Bách Hoa Vực', description: 'Nở rộ thánh vực hoa sen 10.6m hồi phục & thanh tẩy toàn bộ ma vật!', element: 'Moc', mpCost: 40, cooldown: 13.0, damageMultiplier: 5.25, radius: 10.6, kind: 'lotus_bloom', colorHex: 0xfb7185, colorCss: '#fbcfe8', icon: '🌺' },
};
