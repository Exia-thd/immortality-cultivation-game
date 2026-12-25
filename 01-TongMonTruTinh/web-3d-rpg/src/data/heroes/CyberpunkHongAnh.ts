import type { HeroClassDefinition } from '../../core/types';

export const CyberpunkHongAnh: HeroClassDefinition = {
  id: 'CyberpunkHongAnh',
  gender: 'female',
  styleTag: 'Mới · Cyberpunk Tóc Hồng',
  title: 'Hồng Ảnh · Sát Thủ Cyberpunk',
  heroName: 'Hồng Ảnh',
  element: 'Loi',
  modelKey: 'SfCyberpunkWomen',
  roleSummary: 'Nữ sát thủ tương lai tóc bob hồng neon diện váy da đen & tất LED xanh dương — siêu tốc điện quang, chém tia plasma & tung xung điện cực gắt!',
  baseHp: 210,
  baseMp: 124,
  baseAttack: 38,
  baseDefense: 13,
  moveSpeed: 8.8,
  critChance: 0.4,
  basicAttackRange: 3.65,
  basicAttackIsRanged: false,
  basicAttackCooldown: 0.23,
  accentColor: '#06b6d4',
  skills: [
    { slot: 1, id: 'cyber-neon-dash', name: 'Plasma Thuấn Di', description: 'Lướt tốc độ ánh sáng 9.4m chém tia điện neon xuyên địch.', element: 'Loi', mpCost: 16, cooldown: 2.8, damageMultiplier: 2.8, range: 9.4, radius: 3.6, kind: 'dash_slash', colorHex: 0x06b6d4, icon: '⚡' },
    { slot: 2, id: 'cyber-arc-strike', name: 'Mạng Lưới Cao Thế', description: 'Kích hoạt lôi điện cao thế giáng xuống mục tiêu từ xa.', element: 'Loi', mpCost: 22, cooldown: 4.4, damageMultiplier: 2.9, range: 14.5, radius: 5.0, kind: 'lightning_strike', colorHex: 0xec4899, icon: '💠' },
    { slot: 3, id: 'cyber-emp-shield', name: 'Khiên Từ Trường Neon', description: 'Bật giáp điện từ giảm sát thương & tăng tốc chiến đấu.', element: 'Loi', mpCost: 22, cooldown: 5.5, damageMultiplier: 2.25, range: 5.2, radius: 5.2, kind: 'shield_buff', colorHex: 0x22d3ee, icon: '🛡️' },
  ],
  ultimate: { id: 'cyber-punk-nova', name: 'Quá Tải Neon · Xung Điện Phá Không', shortName: 'Neon Xung Kích', description: 'Kích nổ siêu xung điện Cyberpunk 10.6m làm choáng & diệt sạch địch!', element: 'Loi', mpCost: 40, cooldown: 13.0, damageMultiplier: 5.35, radius: 10.6, kind: 'neon_punk_shockwave', colorHex: 0x06b6d4, colorCss: '#67e8f9', icon: '💠' },
};
