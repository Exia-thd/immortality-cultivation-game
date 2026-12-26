import { QuestState } from './types';

export interface QuestObjectiveView {
  title: string;
  description: string;
  progressText: string;
  completed: boolean;
}

export function createInitialQuestState(corridorTarget = 4, skipElder = false): QuestState {
  return {
    step: skipElder ? 'clear_corridor' : 'talk_elder',
    corridorKills: 0,
    corridorTarget,
    hasKey: false,
    gateUnlocked: false,
    bossDefeated: false,
  };
}

export function onTalkToElder(quest: QuestState): { updated: boolean; toast?: string } {
  if (quest.step === 'talk_elder') {
    quest.step = 'clear_corridor';
    return {
      updated: true,
      toast: `Nhiệm vụ mới: Tiến vào Hành Lang Cổ Trận tiêu diệt ${quest.corridorTarget} yêu ma!`,
    };
  }
  return { updated: false };
}

export function onEnemyDefeated(
  quest: QuestState,
  isBoss: boolean,
  bossName = 'Huyết Sát Yêu Tôn'
): { updated: boolean; toast?: string } {
  if (isBoss) {
    quest.bossDefeated = true;
    quest.step = 'victory';
    return {
      updated: true,
      toast: `ĐẠI THẮNG! ${bossName} đã bị tiêu diệt — Thanh Vân Tông đại chấn!`,
    };
  }

  if (quest.step === 'talk_elder' || quest.step === 'clear_corridor') {
    quest.corridorKills = Math.min(quest.corridorTarget, quest.corridorKills + 1);
    if (quest.corridorKills >= quest.corridorTarget) {
      quest.step = quest.hasKey ? 'enter_boss_arena' : 'find_key';
      return {
        updated: true,
        toast: quest.hasKey
          ? 'Đã đủ chiến tích & có Chìa Khóa! Hãy mở Cổng Phong Ấn tiến vào Ma Uyên!'
          : 'Hoàn thành dọn dẹp Hành Lang! Hãy vào Huyết Sát Điện tìm Rương Vàng lấy Chìa Khóa Bí Cảnh.',
      };
    }
    return { updated: true };
  }
  return { updated: false };
}

export function onKeyCollected(quest: QuestState): { updated: boolean; toast?: string } {
  quest.hasKey = true;
  if (quest.step === 'find_key' || quest.step === 'clear_corridor' || quest.step === 'talk_elder') {
    quest.step = 'enter_boss_arena';
    return {
      updated: true,
      toast: 'Nhặt được Chìa Khóa Bí Cảnh! Tiến lên Cổng Phong Ấn (nhấn E) để mở lối vào Boss!',
    };
  }
  return { updated: true };
}

export function onGateUnlocked(quest: QuestState): { updated: boolean; toast?: string } {
  quest.gateUnlocked = true;
  if (quest.step !== 'victory') {
    quest.step = 'defeat_boss';
    return {
      updated: true,
      toast: 'Cổng Thái Cổ Ma Uyên đã mở! Hãy đánh bại Boss Huyết Sát Yêu Tôn!',
    };
  }
  return { updated: false };
}

export function getQuestObjective(quest: QuestState): QuestObjectiveView {
  switch (quest.step) {
    case 'talk_elder':
      return {
        title: 'Sơn Môn Thanh Vân',
        description: 'Lại gần Trưởng Lão bên bàn luyện đan (nhấn E) để nhận lệnh thám hiểm Bí Cảnh.',
        progressText: '0 / 1',
        completed: false,
      };
    case 'clear_corridor':
      return {
        title: 'Quét Sạch Hành Lang',
        description: `Tiến về phía Bắc qua cổng đá, hạ ${quest.corridorTarget} yêu ma canh giữ Hành Lang Cổ Trận.`,
        progressText: `${quest.corridorKills} / ${quest.corridorTarget} yêu ma`,
        completed: false,
      };
    case 'find_key':
      return {
        title: 'Tìm Chìa Khóa Phong Ấn',
        description: 'Tiến sâu vào Huyết Sát Điện, mở Rương Vàng (nhấn E) để lấy Chìa Khóa Bí Cảnh.',
        progressText: quest.hasKey ? '1 / 1' : '0 / 1 Chìa Khóa',
        completed: false,
      };
    case 'enter_boss_arena':
      return {
        title: 'Mở Cổng Ma Uyên',
        description: 'Đem Chìa Khóa lại gần Cổng Phong Ấn phía Bắc Huyết Sát Điện và nhấn E mở cửa.',
        progressText: quest.gateUnlocked ? 'Đã mở' : 'Đang khóa',
        completed: false,
      };
    case 'defeat_boss':
      return {
        title: 'Quyết Chiến Huyết Sát Yêu Tôn',
        description: 'Đánh bại Boss Huyết Sát Yêu Tôn trong Thái Cổ Ma Uyên! Chú ý vòng đỏ để lướt né (Space).',
        progressText: quest.bossDefeated ? 'Đã hạ' : 'Boss còn sống',
        completed: false,
      };
    case 'victory':
      return {
        title: 'Truyền Tống Sang Tầng Tiếp Theo',
        description: 'Boss đã bị trảm! Bước vào Truyền Tống Trận phát sáng phía Bắc (nhấn E) để sang Map kế tiếp hoặc mở La Bàn [N] chọn trong 9,999 Map!',
        progressText: 'CỔNG TRUYỀN TỐNG ĐÃ MỞ',
        completed: true,
      };
  }
}
