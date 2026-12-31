import type { InputGroup, L10n } from '../quest/questTypes';
import { text } from './state';

/** What the guide looks at to decide which lesson fits the moment. */
export interface LessonContext {
  open: ReadonlySet<InputGroup>;
  level: number;
  hpRatio: number;
  mp: number;
  pills: number;
  inFight: boolean;
  inDungeon: boolean;
  nearInteraction: boolean;
  nearBrokenFoe: boolean;
  canBreakThrough: boolean;
  attrPoints: number;
  skillPoints: number;
  gearInBag: boolean;
  canBrew: boolean;
  bladeSpirit: number;
  /** The sky of this zone is still closed to the player. */
  grounded?: boolean;
}

export interface Lesson {
  id: string;
  title: L10n;
  body: L10n;
  keys: readonly string[];
  when: (c: LessonContext) => boolean;
  /** The lesson is learned when the game reports this while the lesson fits. */
  on: string;
  /** Shown at once, before anything calmer: the chance to use it passes quickly. */
  urgent?: boolean;
}

const has = (g: InputGroup) => (c: LessonContext): boolean => c.open.has(g);

/** In teaching order. One is shown at a time, the first that fits and is not learned yet. */
export const LESSONS: readonly Lesson[] = [
  { id: 'heal', title: text('Sắp gục!', 'You are hurt!'), body: text('Uống đan để hồi gần nửa máu.', 'Take a pill to restore about half your health.'), keys: ['Q'], when: (c) => c.hpRatio < 0.5 && c.pills > 0, on: 'pill', urgent: true },
  { id: 'execute', title: text('Địch vỡ hộ thể!', 'Guard broken!'), body: text('Lại gần và trảm sát để kết liễu, còn được hồi máu.', 'Step close and execute it. You heal as well.'), keys: ['E'], when: (c) => c.nearBrokenFoe, on: 'execute', urgent: true },
  { id: 'look', title: text('Nhìn quanh', 'Look around'), body: text('Nhấp vào màn hình rồi di chuột để xoay góc nhìn.', 'Click the screen, then move the mouse.'), keys: ['🖱️'], when: () => true, on: 'look' },
  { id: 'move', title: text('Di chuyển', 'Move'), body: text('Đi theo mũi tên vàng: nó luôn chỉ tới việc cần làm tiếp.', 'Follow the golden arrow: it always leads to your next step.'), keys: ['W', 'A', 'S', 'D'], when: () => true, on: 'move' },
  { id: 'jump', title: text('Nhảy', 'Jump'), body: text('Nhấn thêm lần nữa trên không để nhảy tiếp.', 'Press again in the air to jump once more.'), keys: ['Space'], when: (c) => !c.inFight, on: 'jump' },
  { id: 'talk', title: text('Nói chuyện, nhặt đồ', 'Talk and pick up'), body: text('Lại gần người hoặc vật có dòng chữ hiện lên rồi nhấn E.', 'Walk up to people or things and press E when the label shows.'), keys: ['E'], when: (c) => !c.inFight, on: 'talk' },
  { id: 'attack', title: text('Tấn công', 'Attack'), body: text('Nhấp liên tục để ra 5 đòn liền. Đòn thứ 5 mạnh nhất.', 'Click repeatedly for a five-hit combo. The fifth is the strongest.'), keys: ['Chuột trái'], when: (c) => c.inFight, on: 'kill' },
  { id: 'dodge', title: text('Né đòn', 'Dodge'), body: text('Vòng ĐỎ dưới đất: không đỡ được, phải lướt ra ngoài.', 'A RED mark cannot be blocked: dash out of it.'), keys: ['Shift'], when: (c) => c.inFight, on: 'dash' },
  { id: 'skill', title: text('Dùng kỹ năng', 'Use skills'), body: text('Ba kỹ năng tốn linh lực (thanh xanh dương) và có thời gian hồi.', 'Three skills cost spirit (the blue bar) and need time to recover.'), keys: ['1', '2', '3'], when: (c) => has('skills')(c) && c.inFight && c.mp >= 20, on: 'skill:hit' },
  { id: 'charge', title: text('Tụ lực', 'Charge'), body: text('Giữ phím rồi thả khi thanh gần đầy để tung đòn cực mạnh.', 'Hold, then let go when the bar is nearly full.'), keys: ['Giữ 5'], when: (c) => has('skills')(c) && c.inFight, on: 'charge' },
  { id: 'ultimate', title: text('Tuyệt kỹ', 'Ultimate'), body: text('Chiêu mạnh nhất của nhân vật. Để dành cho bầy đông hoặc Boss.', 'Your strongest move. Save it for crowds and bosses.'), keys: ['4'], when: (c) => has('ultimate')(c) && c.inFight && c.mp >= 40, on: 'ultimate' },
  { id: 'blade', title: text('Hóa hình đao', 'Blade form'), body: text('Đánh trúng để tích Đao Ý. Đủ 35 thì biến đao, sát thương +32%.', 'Hits fill Blade Spirit. At 35 change the blade for +32% damage.'), keys: ['R'], when: (c) => has('ultimate')(c) && c.inFight && c.bladeSpirit >= 35, on: 'bladeForm' },
  { id: 'attrs', title: text('Bạn có điểm thuộc tính', 'Attribute points to spend'), body: text('Mỗi cấp cho 3 điểm. Mở Sổ Tu Luyện để chọn mạnh lên theo ý mình.', 'Each level gives 3 points. Open the Cultivation Book and choose how to grow.'), keys: ['Tab'], when: (c) => !c.inFight && c.attrPoints > 0, on: 'attr' },
  { id: 'realm', title: text('Đột phá cảnh giới', 'Break through'), body: text('Đủ cấp và linh thạch rồi. Đột phá, rồi sống sót qua thiên kiếp để mạnh vượt bậc.', 'You have the level and the stones. Break through and survive the tribulation.'), keys: ['B'], when: (c) => !c.inFight && c.canBreakThrough, on: 'realm' },
  { id: 'parry', title: text('Đỡ đòn xanh', 'Parry blue attacks'), body: text('Địch lóe XANH: bấm đúng lúc để chặn, làm choáng và phản đòn.', 'A BLUE flash can be parried: time it to stun and strike back.'), keys: ['F'], when: (c) => has('mastery')(c) && c.inFight, on: 'parry' },
  { id: 'map', title: text('Bản đồ thế giới', 'World map'), body: text('Xem đường, thôn làng và truyền tống tới nơi đã mở.', 'See roads and villages, and travel to places you have woken.'), keys: ['M'], when: (c) => has('mastery')(c) && !c.inFight, on: 'menu:map' },
  { id: 'soar', title: text('Ngự phong', 'Soar'), body: text('Thế giới rất rộng: bay cho nhanh. Bấm lần nữa để đáp xuống.', 'The world is vast: fly across it. Press again to land.'), keys: ['G'], when: (c) => has('mastery')(c) && !c.inFight && !c.inDungeon && !c.grounded, on: 'soar' },
  { id: 'vista', title: text('Đài vọng cảnh', 'Vista towers'), body: text('Cột sáng vàng là đài vọng cảnh. Mở đài trung tâm để hiện bản đồ và được bay ở vùng này.', 'A golden beam marks a vista tower. Open the central one to see the map and fly in this zone.'), keys: ['E'], when: (c) => has('mastery')(c) && !c.inFight && !c.inDungeon && Boolean(c.grounded), on: 'vista' },
  { id: 'wind', title: text('Gọi gió dẫn đường', 'Call the guiding wind'), body: text('Không biết đi đâu? Gió sẽ thổi về phía mục tiêu.', 'Lost? The wind blows towards your objective.'), keys: ['N'], when: (c) => has('mastery')(c) && !c.inFight && !c.inDungeon, on: 'wind' },
  { id: 'gear', title: text('Mặc trang bị', 'Wear gear'), body: text('Bạn nhặt được trang bị. Mở ra và đeo vào.', 'You found gear. Open the window and put it on.'), keys: ['I'], when: (c) => !c.inFight && c.gearInBag, on: 'menu:gear' },
  { id: 'forge', title: text('Nâng kỹ năng', 'Improve skills'), body: text('Bạn có điểm tu luyện. Dùng để nâng kỹ năng hoặc học bí kíp.', 'You have skill points. Improve skills or learn scrolls.'), keys: ['K'], when: (c) => has('ultimate')(c) && !c.inFight && c.skillPoints > 0, on: 'menu:forge' },
  { id: 'brew', title: text('Luyện đan', 'Alchemy'), body: text('Đủ nguyên liệu rồi. Mở Sổ Tu Luyện, chọn mục Luyện Đan.', 'You have the materials. Open the Cultivation Book and choose Alchemy.'), keys: ['Tab'], when: (c) => has('ultimate')(c) && !c.inFight && c.canBrew, on: 'craft' },
  { id: 'party', title: text('Đổi nhân vật', 'Swap heroes'), body: text('Bốn người trong đội thay nhau ra trận, mỗi người một nguyên tố.', 'Four heroes take turns, each with an element of their own.'), keys: ['F1', 'F2', 'F3', 'F4'], when: (c) => has('party')(c), on: 'swap' },
];

export function pickLesson(learned: readonly string[], c: LessonContext): Lesson | null {
  const fits = LESSONS.filter((l) => !learned.includes(l.id) && l.when(c));
  return fits.find((l) => l.urgent) ?? fits[0] ?? null;
}

/** Lessons finished by `signal` at this moment. */
export function learnedBy(signal: string, learned: readonly string[], c: LessonContext): string[] {
  return LESSONS.filter((l) => l.on === signal && !learned.includes(l.id) && l.when(c)).map((l) => l.id);
}

/** What somebody who already plays does not need to be told. */
export const BASIC_LESSONS: readonly string[] = ['heal', 'execute', 'look', 'move', 'jump', 'talk', 'attack', 'dodge', 'skill', 'charge', 'ultimate', 'blade', 'realm', 'parry', 'map', 'soar', 'gear', 'forge', 'party'];
