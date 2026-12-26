import type { L10n } from '../core/quest/questTypes';

const t = (vi: string, en: string): L10n => ({ vi, en });

export interface HandbookPage {
  id: string;
  icon: string;
  title: L10n;
  lines: ReadonlyArray<{ keys?: readonly string[]; text: L10n }>;
}

/** How to play, in the order a beginner needs it. Realms and the element cycle are drawn from game data. */
export const HANDBOOK: readonly HandbookPage[] = [
  {
    id: 'goal', icon: '🎯', title: t('Chơi để làm gì?', 'What is the goal?'),
    lines: [
      { text: t('Bạn là đệ tử mới của Thanh Vân Tông. Mục tiêu là tu luyện từ Luyện Khí lên Tiên Đế và theo hết cốt truyện mười tám vùng.', 'You are a new disciple. Rise from Qi Condensation to Immortal Emperor and follow the story through eighteen zones.') },
      { text: t('Vòng chơi: làm nhiệm vụ và hạ yêu ma → lên cấp, có linh thạch và nguyên liệu → cộng điểm, luyện đan, đột phá cảnh giới → đủ sức đi vùng mới và tầng Bí Cảnh sâu hơn.', 'The loop: quests and demons → levels, stones, materials → attributes, elixirs, breakthroughs → new zones and deeper floors.') },
      { text: t('Không biết làm gì tiếp? Mở Sổ Tu Luyện, mục "Nên làm gì".', 'Not sure what is next? Open this book at "What to do".'), keys: ['Tab'] },
      { text: t('Mũi tên và cột sáng VÀNG dẫn tới nhiệm vụ chính, XANH dẫn tới nhiệm vụ phụ.', 'GOLD arrows and pillars lead to the main story, BLUE ones to side quests.') },
    ],
  },
  {
    id: 'move', icon: '🏃', title: t('Đi lại', 'Moving'),
    lines: [
      { keys: ['W', 'A', 'S', 'D'], text: t('Đi. Di chuột để xoay góc nhìn.', 'Walk. Move the mouse to look.') },
      { keys: ['Space'], text: t('Nhảy, nhấn tiếp trên không để nhảy thêm.', 'Jump; press again in the air to jump on.') },
      { keys: ['G'], text: t('Ngự phong: bay theo hướng nhìn, tốn thanh Khinh Công. Giữ Shift để lao nhanh.', 'Soar where you look, using the Qinggong bar. Hold Shift to rush.') },
      { keys: ['E'], text: t('Nói chuyện, mở rương, hái thuốc, kích hoạt điểm truyền tống, qua cổng.', 'Talk, open, gather, wake waypoints, use gates.') },
      { keys: ['M'], text: t('Bản đồ. Nhấp vào điểm truyền tống đã mở để tới ngay.', 'Map. Click a waypoint you have woken to travel there.') },
      { keys: ['Alt'], text: t('Giữ để hiện con trỏ chuột và bấm nút trên màn hình.', 'Hold to free the mouse for on-screen buttons.') },
    ],
  },
  {
    id: 'fight', icon: '⚔️', title: t('Chiến đấu', 'Fighting'),
    lines: [
      { keys: ['Chuột trái'], text: t('Đòn thường, nhấp liên tục thành 5 đòn.', 'Basic attack; keep clicking for five hits.') },
      { keys: ['Chuột phải'], text: t('Chém dọc: kiếm khí bay xa về phía trước.', 'Vertical slash: a long wave ahead.') },
      { keys: ['1', '2', '3'], text: t('Kỹ năng riêng của từng nhân vật, tốn linh lực (MP).', 'Each hero’s own skills, costing MP.') },
      { keys: ['4', 'X'], text: t('Tuyệt kỹ và bí kíp đang trang bị.', 'Ultimate and the equipped scroll.') },
      { keys: ['5'], text: t('Giữ để tụ lực, thả lúc thanh gần đầy là mạnh nhất.', 'Hold to charge; let go near the top for the best hit.') },
      { keys: ['Shift'], text: t('Lướt né. Đòn báo ĐỎ chỉ có thể né.', 'Dash. RED attacks can only be dodged.') },
      { keys: ['F'], text: t('Đỡ đòn báo XANH đúng lúc: không mất máu, địch choáng.', 'Parry BLUE attacks: no damage, and the foe is stunned.') },
      { text: t('Thanh vàng dưới máu địch là hộ thể. Đánh vỡ rồi lại gần nhấn E để trảm sát, được hồi máu.', 'The bar under a foe’s health is its guard. Break it, step close and press E to execute and heal.') },
      { keys: ['R'], text: t('Hóa hình đao khi Đao Ý từ 35: +32% sát thương. Từ 80: dạng mạnh nhất, +75% và hút máu.', 'Blade form from 35 Blade Spirit: +32% damage. From 80: +75% and lifesteal.') },
      { keys: ['Q'], text: t('Uống đan hồi 48% máu và 35% linh lực.', 'A pill restores 48% health and 35% spirit.') },
    ],
  },
  {
    id: 'grow', icon: '📈', title: t('Mạnh lên bằng cách nào?', 'How do I get stronger?'),
    lines: [
      { text: t('Lên cấp: thêm máu, công, thủ, 3 điểm thuộc tính và 2 điểm tu luyện.', 'Levels: health, attack, defense, 3 attribute points and 2 skill points.') },
      { keys: ['B'], text: t('Đột phá cảnh giới: cần đủ cấp và linh thạch, rồi né hoặc đỡ thiên lôi và hạ Tâm Ma. Đây là bước nhảy sức mạnh lớn nhất.', 'Break through: needs level and stones, then survive lightning and your Heart Demon. The biggest jump in power.') },
      { keys: ['I'], text: t('Trang bị: Boss mỗi tầng Bí Cảnh chắc chắn rơi. Tầng 30, 300, 1500, 5000 mở phẩm cao hơn. Lão Thiết ở sơn môn cường hóa tới +5.', 'Gear: every floor boss drops some. Floors 30, 300, 1500 and 5000 open better tiers. Old Iron upgrades to +5.') },
      { keys: ['K'], text: t('Điểm tu luyện nâng kỹ năng, học bí kíp, ghép hai chiêu thành một.', 'Skill points raise skills, learn scrolls and fuse two moves into one.') },
      { text: t('Luyện đan: biến nguyên liệu thành đan hồi phục, đan tăng sức 5 phút, tinh thiết. Luyện nhiều thì lên bậc, dễ được gấp đôi.', 'Alchemy: turn materials into pills, five-minute elixirs and iron. Higher ranks often yield double.') },
      { text: t('Nhật khóa mỗi ngày và thành tựu cho linh thạch, điểm tu luyện, danh hiệu có chỉ số.', 'Daily work and achievements give stones, skill points and titles with bonuses.') },
    ],
  },
  {
    id: 'element', icon: '☯️', title: t('Ngũ hành', 'Elements'),
    lines: [
      { text: t('Khắc: Kim → Mộc → Thổ → Thủy → Hỏa → Kim. Đánh đúng hệ khắc: +25% sát thương; đánh vào hệ khắc mình: −15%.', 'Metal → Wood → Earth → Water → Fire → Metal. Hitting what you counter: +25%; hitting your counter: −15%.') },
      { text: t('Lôi mạnh hơn 30% và Hỏa mạnh hơn 15% với yêu ma hệ Ma.', 'Thunder deals 30% more and Fire 15% more to Demonic foes.') },
      { text: t('Đánh hai nguyên tố khác nhau liên tiếp sinh phản ứng (quá tải, đóng băng, bốc hơi...). Đổi nhân vật để phối hợp.', 'Two different elements in a row react (overload, freeze, vaporise...). Swap heroes to combine them.') },
    ],
  },
  {
    id: 'world', icon: '🌏', title: t('Thế giới và Bí Cảnh', 'World and Secret Realm'),
    lines: [
      { text: t('Mười tám vùng nối nhau bằng cổng. Mỗi vùng có thôn làng, tiểu boss, Boss, bia đá, thử luyện và một cơ chế riêng.', 'Eighteen zones joined by gates, each with villages, bosses, steles, trials and a mechanic of its own.') },
      { text: t('Kích hoạt điểm truyền tống [E] được hồi đầy máu và lần sau đi lại tức thì.', 'Waking a waypoint [E] heals you fully and lets you return at once.') },
      { text: t('Bí Cảnh 9.999 tầng: dọn hành lang → tìm chìa trong rương vàng → mở cổng → hạ Boss → sang tầng sau.', 'The Secret Realm: clear the corridor → find the key in a gold chest → open the gate → defeat the boss → next floor.') },
      { text: t('Quá khó? Mở bản đồ và đổi độ khó thế giới bất cứ lúc nào. Gục không mất cấp hay linh thạch.', 'Too hard? Change the difficulty on the map at any time. Falling costs no levels or stones.') },
    ],
  },
  {
    id: 'party', icon: '👥', title: t('Đội hình và lưu game', 'Party and saving'),
    lines: [
      { keys: ['U'], text: t('Xếp 4 nhân vật vào đội. Cả đội dùng chung cấp, trang bị và thuộc tính.', 'Pick four heroes. They share level, gear and attributes.') },
      { keys: ['F1', 'F4'], text: t('Đổi người đang chiến đấu.', 'Swap the fighting hero.') },
      { keys: ['O'], text: t('Đổi trang phục.', 'Change outfits.') },
      { keys: ['J'], text: t('Sổ nhiệm vụ: ghim tối đa 3 việc lên màn hình.', 'Quest log: pin up to three.') },
      { keys: ['P'], text: t('Lưu và tải. Game cũng tự lưu mỗi 30 giây.', 'Save and load. The game also saves every 30 seconds.') },
    ],
  },
];
