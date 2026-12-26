import { canAttemptBreakthrough } from '../../core/combatMath';
import { dailyProgress, isDailyDone } from '../../core/cultivation/daily';
import { GEAR_SLOTS } from '../../core/equipment';
import { getRealmLabel, REGION_NAMES_EN, tr } from '../../core/i18n';
import { getOpenWorldRegion, isValidZoneId } from '../../core/openWorldGenerator';
import { getObjectiveTarget } from '../../core/quest/questEngine';
import { REALMS } from '../../data/realms';
import { objectivePlace } from '../../game/questOrchestrator';
import type { GameApp } from '../../game/gameApp';

export interface Advice {
  icon: string;
  title: string;
  why: string;
  button?: string;
  run?: () => void;
}

/** What is worth doing now, most useful first: the answer to "where do I go from here?". */
export function buildAdvice(app: GameApp): Advice[] {
  const { player, quests, cultivation } = app;
  const out: Advice[] = [];
  const close = (): void => app.cameraControl.closeModalAndResume(true);

  const next = REALMS[player.realmIndex + 1];
  const nextName = next && getRealmLabel(next.index, next.name);
  if (canAttemptBreakthrough(player).ok) {
    out.push({
      icon: '⚡',
      title: tr(`Đột phá ${nextName} ngay`, `Break through to ${nextName}`),
      why: tr(`Đủ cấp và linh thạch. Vượt qua thiên kiếp là mạnh lên hẳn một bậc. Hãy hồi đầy máu trước khi bắt đầu.`, `You are ready. Survive the tribulation to rise a whole tier. Start at full health.`),
      button: tr('Độ kiếp', 'Begin'),
      run: () => app.progression.openElderDialog(),
    });
  }
  const prizes = cultivation.claimable().length;
  if (prizes > 0) out.push({ icon: '🎁', title: tr(`Nhận ${prizes} phần thưởng`, prizes === 1 ? 'Collect a reward' : `Collect ${prizes} rewards`), why: tr('Nhật khóa hoặc thành tựu đã xong.', 'Daily work or achievements are done.'), button: tr('Mở', 'Open'), run: () => cultivation.open('deeds') });
  const points = cultivation.pointsLeft();
  if (points > 0) out.push({ icon: '💪', title: tr(`Cộng ${points} điểm thuộc tính`, `Spend attribute points (${points})`), why: tr('Mỗi cấp cho 3 điểm, chọn hướng mạnh lên của riêng bạn.', 'Three per level: choose how you grow.'), button: tr('Cộng điểm', 'Spend'), run: () => cultivation.open('hero') });
  const gear = quests.progress.equipment;
  if (gear.bag.some((g) => g.tier > (gear.equipped[g.slot]?.tier ?? 0)) || GEAR_SLOTS.some((s) => !gear.equipped[s] && gear.bag.some((g) => g.slot === s))) {
    out.push({ icon: '💠', title: tr('Đeo trang bị tốt hơn', 'Wear better gear'), why: tr('Trong túi có món xịn hơn món đang đeo.', 'Your bag holds something better.'), button: tr('Trang bị', 'Gear'), run: () => app.gear.openModal() });
  }

  const story = quests.activeQuests().find((d) => d.type === 'main');
  const step = story && quests.currentObjective(story.id);
  if (story && step) {
    const target = getObjectiveTarget(step.spec);
    const done = quests.progress.journal.quests[story.id].progress[step.id] ?? 0;
    const at = objectivePlace(step);
    const away = at && at.zoneId !== app.currentZoneId && isValidZoneId(at.zoneId) ? tr(` Nơi đến: ${getOpenWorldRegion(at.zoneId).name}.`, ` It is in ${REGION_NAMES_EN[at.zoneId] ?? at.zoneId}.`) : '';
    out.push({
      icon: '🟡',
      title: `${tr(story.title.vi, story.title.en)}: ${tr(step.text.vi, step.text.en)}${target > 1 ? ` (${done}/${target})` : ''}`,
      why: tr(`Cốt truyện chính, mở dần tính năng mới. Đi theo mũi tên và cột sáng vàng.${away}`, `The main story opens new features. Follow the golden arrow and pillar.${away}`),
      button: tr('Đi tiếp', 'Go on'),
      run: close,
    });
  }

  const task = cultivation.tasks().find((t) => !isDailyDone(cultivation.state, t));
  if (task) out.push({ icon: '📅', title: `${tr('Nhật khóa', 'Daily work')}: ${tr(task.name.vi, task.name.en)} (${dailyProgress(cultivation.state, task)}/${task.target})`, why: tr('Mỗi ngày 4 việc, xong cả 4 được rương lớn có Tiên Thảo.', 'Four a day; finish all for a big chest.'), button: tr('Xem', 'View'), run: () => cultivation.open('deeds') });
  if (app.skillForge.skillPoints > 0 && quests.isUnlocked('ultimate')) out.push({ icon: '✨', title: tr(`Dùng ${app.skillForge.skillPoints} điểm tu luyện`, `Spend skill points (${app.skillForge.skillPoints})`), why: tr('Nâng kỹ năng, học bí kíp hoặc ghép chiêu.', 'Improve skills, learn scrolls or fuse moves.'), button: tr('Kỹ năng', 'Skills'), run: () => app.meta.openSkillForgeModal() });
  if (cultivation.canBrewAnything()) out.push({ icon: '⚗️', title: tr('Luyện đan', 'Brew elixirs'), why: tr('Đủ nguyên liệu cho ít nhất một loại đan.', 'You have materials for at least one recipe.'), button: tr('Luyện', 'Brew'), run: () => cultivation.open('alchemy') });

  if (app.world?.isOpenWorld) {
    const offer = quests.villageOffers(app.currentZoneId, app.playerPos.x, app.playerPos.z)[0];
    if (offer) {
      out.push({
        icon: '🔵',
        title: tr(`Giúp ${offer.npc.name.vi} · cách ${Math.round(offer.distance)} m`, `Help ${offer.npc.name.en} · ${Math.round(offer.distance)} m away`),
        why: tr('Nhiệm vụ phụ cho kinh nghiệm, linh thạch và nguyên liệu.', 'Side quests give XP, stones and materials.'),
        button: tr('Chỉ đường', 'Guide me'),
        run: () => {
          quests.guideNpcId = offer.npc.id;
          close();
        },
      });
    }
  }
  if (next && !canAttemptBreakthrough(player).ok) {
    const levels = Math.max(0, next.minLevel - player.level);
    const stones = Math.max(0, next.stoneCost - player.spiritStones);
    const need = [levels > 0 ? tr(`${levels} cấp`, `${levels} levels`) : '', stones > 0 ? tr(`${stones} linh thạch`, `${stones} stones`) : ''].filter(Boolean).join(tr(' và ', ' and '));
    out.push({ icon: '🎯', title: tr(`Cảnh giới tới: ${nextName}`, `Next realm: ${nextName}`), why: tr(`Còn thiếu ${need}. Làm nhiệm vụ, hạ yêu ma và mở rương để có.`, `Still missing ${need}. Quests, demons and chests provide them.`) });
  }
  if (quests.hasFlag('da_nhap_mon')) out.push({ icon: '🏛️', title: tr(`Bí Cảnh tầng ${player.highestMapCleared + 1}`, `Secret Realm floor ${player.highestMapCleared + 1}`), why: tr('Hạ Boss mỗi tầng chắc chắn rơi trang bị.', 'Every floor boss drops gear.'), button: tr('Bản đồ', 'Map'), run: () => app.zones.openMapCompass() });
  return out;
}
