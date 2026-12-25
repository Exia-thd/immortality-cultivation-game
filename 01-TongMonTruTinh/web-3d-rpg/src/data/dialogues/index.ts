import type { DialogueChoice, DialogueGraph, DialogueNode, StateAction } from '../../core/quest/dialogue';
import type { ConditionRule, L10n } from '../../core/quest/questTypes';
import { NPCS } from '../quests/npcs';

const t = (vi: string, en: string): L10n => ({ vi, en });
const questIs = (key: string, expectedValue: string): ConditionRule => ({ key, operator: 'QuestIs', expectedValue });

function speech(id: string, speaker: L10n, text: L10n, nextNodeId: string): DialogueNode {
  return { id, type: 'Speech', speaker, text, nextNodeId };
}
function act(id: string, nextNodeId: string, ...actions: StateAction[]): DialogueNode {
  return { id, type: 'EventAction', actions, nextNodeId };
}
function choice(id: string, text: L10n, targetNodeId: string, ...conditions: ConditionRule[]): DialogueChoice {
  return { id, text, targetNodeId, conditions };
}
const END: DialogueNode = { id: 'end', type: 'End' };
const BYE = (id = 'bye'): DialogueChoice => choice(id, t('Cáo từ.', 'Farewell.'), 'end');

export const ELDER_SPEAKER = t('Trưởng Lão', 'Elder');

const elder: DialogueGraph = {
  graphId: 'elder_thanh_van',
  entryNodeId: 'start',
  nodes: [
    { id: 'start', type: 'Start', nextNodeId: 'first' },
    {
      id: 'first',
      type: 'ConditionBranch',
      conditions: [{ key: 'elder_met', operator: 'NotFlag' }],
      trueNodeId: 'intro1',
      falseNodeId: 'hub',
    },
    speech('intro1', ELDER_SPEAKER, t(
      'Cuối cùng ngươi cũng tới. Thanh Vân Tông ta trấn giữ sơn môn này đã ba nghìn năm, nay yêu khí lại dâng lên.',
      'You have come at last. Our sect has guarded this gate for three thousand years, and demonic qi is rising again.'
    ), 'intro2'),
    {
      id: 'intro2',
      type: 'Choice',
      speaker: ELDER_SPEAKER,
      text: t('Nói ta nghe, vì sao ngươi muốn tu tiên?', 'Tell me, why do you seek immortality?'),
      choices: [
        choice('humble', t('Đệ tử tài hèn, chỉ mong được học hỏi.', 'I am unworthy and only wish to learn.'), 'humble'),
        choice('proud', t('Để không ai còn đứng trên đầu ta.', 'So that no one ever stands above me.'), 'proud'),
      ],
    },
    act('humble', 'humble2', { actionType: 'SetFlag', key: 'elder_met' }, { actionType: 'SetFlag', key: 'tinh_cach_khiem' }),
    speech('humble2', ELDER_SPEAKER, t('Tốt. Kẻ biết mình thiếu mới đi được đường dài.', 'Good. Those who know what they lack travel far.'), 'task'),
    act('proud', 'proud2', { actionType: 'SetFlag', key: 'elder_met' }, { actionType: 'SetFlag', key: 'tinh_cach_ngao' }),
    speech('proud2', ELDER_SPEAKER, t('Ha! Thiên kiếp sẽ hỏi lại ngươi câu đó. Mong ngươi còn đứng để trả lời.', 'Ha! The tribulation will ask you that again. I hope you are still standing to answer.'), 'task'),
    speech('task', ELDER_SPEAKER, t(
      'Trước hết hãy dẹp đám yêu binh ở trại phía Đông Bắc. Luyện đao cho chắc rồi quay lại đây độ kiếp Trúc Cơ.',
      'First, clear the demon camp to the north-east. Steady your blade, then return to face the Foundation tribulation.'
    ), 'hub'),
    {
      id: 'hub',
      type: 'Choice',
      speaker: ELDER_SPEAKER,
      text: t('Ngươi cần gì ở ta?', 'What do you need?'),
      choices: [
        choice('break', t('⚡ Con muốn độ kiếp đột phá.', '⚡ I want to break through.'), 'break'),
        choice('shop', t('🧪 Đan dược và các việc khác của tông môn.', '🧪 Pills and other sect services.'), 'shop'),
        choice('trial', t('Bí Cảnh sau quảng trường là gì?', 'What is the Secret Realm behind the plaza?'), 'trial'),
        choice('karma_g', t('Con đã cứu một tu sĩ giữa đường.', 'I saved a cultivator on the road.'), 'karma_g', { key: 'karma_good', operator: 'HasFlag' }),
        choice('karma_e', t('(Tránh ánh mắt của Trưởng Lão)', "(Avoid the Elder's gaze)"), 'karma_e', { key: 'karma_evil', operator: 'HasFlag' }),
        BYE(),
      ],
    },
    act('break', 'end', { actionType: 'OpenBreakthrough', key: '' }),
    act('shop', 'end', { actionType: 'OpenShop', key: '' }),
    speech('trial', ELDER_SPEAKER, t(
      'Chín nghìn chín trăm chín mươi chín tầng, tổ sư lập ra để thử lòng hậu bối. Càng lên cao, càng ít người trở về.',
      'Nine thousand nine hundred and ninety-nine floors, built by our founders to test the young. The higher you climb, the fewer return.'
    ), 'hub'),
    speech('karma_g', ELDER_SPEAKER, t('Ta đã nghe. Thiện duyên hôm nay, ngày sau ắt có người trả.', 'I heard. Kindness sown today will be repaid.'), 'hub'),
    speech('karma_e', ELDER_SPEAKER, t('Trên tay ngươi có mùi máu của người vô tội. Tâm ma đang đợi ngươi đấy.', 'There is innocent blood on your hands. Your heart demon is waiting.'), 'hub'),
    END,
  ],
};

/** Shape shared by simple quest givers: offer -> accept / later, small talk while active, thanks once done. */
function questGiver(o: {
  graphId: string;
  speaker: L10n;
  questId: string;
  offer: L10n;
  accept: L10n;
  accepted: L10n;
  active: L10n;
  done: L10n;
  idle: L10n;
  extra?: DialogueChoice[];
  extraNodes?: DialogueNode[];
}): DialogueGraph {
  return {
    graphId: o.graphId,
    entryNodeId: 'start',
    nodes: [
      { id: 'start', type: 'Start', nextNodeId: 'is_active' },
      { id: 'is_active', type: 'ConditionBranch', conditions: [questIs(o.questId, 'active')], trueNodeId: 'active', falseNodeId: 'is_avail' },
      { id: 'is_avail', type: 'ConditionBranch', conditions: [questIs(o.questId, 'available')], trueNodeId: 'offer', falseNodeId: 'is_done' },
      { id: 'is_done', type: 'ConditionBranch', conditions: [questIs(o.questId, 'completed')], trueNodeId: 'done', falseNodeId: 'idle' },
      {
        id: 'offer', type: 'Choice', speaker: o.speaker, text: o.offer,
        choices: [choice('accept', o.accept, 'start_quest'), ...(o.extra ?? []), choice('later', t('Để sau.', 'Maybe later.'), 'end')],
      },
      act('start_quest', 'accepted', { actionType: 'StartQuest', key: o.questId }),
      speech('accepted', o.speaker, o.accepted, 'end'),
      { id: 'active', type: 'Choice', speaker: o.speaker, text: o.active, choices: [...(o.extra ?? []), BYE()] },
      { id: 'done', type: 'Choice', speaker: o.speaker, text: o.done, choices: [...(o.extra ?? []), BYE()] },
      { id: 'idle', type: 'Choice', speaker: o.speaker, text: o.idle, choices: [...(o.extra ?? []), BYE()] },
      ...(o.extraNodes ?? []),
      END,
    ],
  };
}

const npcName = (id: string): L10n => NPCS.find((n) => n.id === id)!.name;

const herbalist = questGiver({
  graphId: 'herbalist_tieu_lan',
  speaker: npcName('herbalist_tieu_lan'),
  questId: 'side_linh_thao',
  offer: t(
    'Lò đan sắp nguội mà linh thảo thì hết. Ven suối phía Đông mọc nhiều lắm, ngươi hái giúp ta mười cây được không?',
    'My furnace is cooling and I am out of herbs. They grow along the eastern stream. Could you gather ten?'
  ),
  accept: t('Được, để ta đi hái.', 'Sure, I will gather them.'),
  accepted: t('Cây nào phát sáng xanh là đúng nó. Cẩn thận cung thủ nấp gần đó.', 'Look for the green glow, and mind the archers nearby.'),
  active: t('Linh thảo mọc ở bờ suối phía Đông, chúng phát sáng xanh.', 'The herbs grow on the eastern bank and glow green.'),
  done: t('Nhờ ngươi mà lò đan lại đỏ lửa. Đan dược ở tông môn từ nay ta tính rẻ cho ngươi.', 'The furnace burns again thanks to you. Pills will be cheaper for you from now on.'),
  idle: t('Mùi thuốc nồng quá phải không? Ở lâu rồi quen thôi.', 'Strong smell, is it not? You get used to it.'),
  extra: [choice('shop', t('🧪 Ta muốn mua đan.', '🧪 I want to buy pills.'), 'shop')],
  extraNodes: [act('shop', 'end', { actionType: 'OpenShop', key: '' })],
});

const smith = questGiver({
  graphId: 'smith_lao_thiet',
  speaker: npcName('smith_lao_thiet'),
  questId: 'side_quang_sat',
  offer: t('Lửa thì có, sắt thì không. Đám yêu binh hay cướp quặng của ta. Lấy lại năm khối, ta trả công hậu.', 'I have fire but no iron. Those goblins keep stealing my ore. Bring back five and I will pay well.'),
  accept: t('Để ta đòi lại cho.', 'I will get it back.'),
  accepted: t('Cứ thấy đứa nào lưng gù gù là nó vác quặng đấy.', 'Any hunchbacked one is carrying ore.'),
  active: t('Quặng đâu? Lò sắp tắt rồi.', 'Where is my ore? The forge is dying.'),
  done: t('Sắt tốt! Thanh đao của ngươi trông cũng đỡ mẻ hơn rồi.', 'Good iron! Your blade looks less chipped too.'),
  idle: t('Keng... keng... Đừng đứng gần lò.', 'Clang... clang... Stay back from the furnace.'),
  extra: [choice('forge', t('🔨 Xem lò rèn.', '🔨 Open the forge.'), 'forge')],
  extraNodes: [act('forge', 'end', { actionType: 'Custom', key: 'open_forge' })],
});

const board = questGiver({
  graphId: 'bounty_board',
  speaker: npcName('bounty_board'),
  questId: 'bounty_ho_phap',
  offer: t('LỆNH TRUY NÃ — Sơn Môn Hộ Pháp Thử Luyện, mất khống chế trên cao nguyên. Ai hạ được, trọng thưởng linh thạch.', 'WANTED — Gate Trial Guardian, berserk on the plateau. Spirit stones to whoever brings it down.'),
  accept: t('Xé lệnh truy nã.', 'Take the bounty.'),
  accepted: t('(Ngươi cất tờ lệnh vào tay áo.)', '(You tuck the notice into your sleeve.)'),
  active: t('Lệnh truy nã đã có người nhận: chính là ngươi.', 'This bounty is already taken: by you.'),
  done: t('Hiện chưa có lệnh mới. Hãy quay lại sau.', 'No new bounties for now. Come back later.'),
  idle: t('Lệnh này yêu cầu cấp 2 trở lên.', 'This bounty requires level 2.'),
});

const disciple = questGiver({
  graphId: 'disciple_ming',
  speaker: npcName('disciple_ming'),
  questId: 'comp_tieu_minh',
  offer: t('Sư huynh sư tỷ ơi, muội phải đem kinh thư tới Tàng Kinh Cổ Các mà đường đầy yêu quái... Đi cùng muội được không?', 'Senior, I must deliver scriptures to the Pavilion but the road is full of demons... Will you come with me?'),
  accept: t('Đi thôi, bám sát ta.', 'Come on, stay close.'),
  accepted: t('Dạ! Đừng đi nhanh quá nhé, muội chưa biết ngự phong.', 'Yes! Please do not rush, I cannot fly yet.'),
  active: t('Cổ Các ở cao nguyên Tây Nam. Muội đi theo ngay sau lưng!', 'The Pavilion is on the south-west plateau. I am right behind you!'),
  done: t('Cảm ơn sư huynh sư tỷ! Ngự Kiếm sư huynh ở Cổ Các nói muốn đồng hành với người đó.', 'Thank you! A swordsman from the Pavilion says he wants to travel with you.'),
  idle: t('Yêu quái đáng sợ lắm... Chờ người mạnh hơn chút (cấp 2) rồi dẫn muội đi nhé.', 'The demons are scary... Take me once you are stronger (level 2).'),
});

const W = npcName('wounded_cultivator');
const wounded: DialogueGraph = {
  graphId: 'wounded_cultivator',
  entryNodeId: 'start',
  nodes: [
    { id: 'start', type: 'Start', nextNodeId: 'plead' },
    {
      id: 'plead', type: 'Choice', speaker: W,
      text: t('Khụ... đạo hữu... yêu ma cướp mất thuốc của ta. Cho ta xin một viên đan...', 'Cough... friend... demons took my medicine. Could you spare a pill...'),
      choices: [
        choice('save', t('Đưa một viên đan. (-1 🧪)', 'Give a pill. (-1 🧪)'), 'save', { key: 'pills', operator: 'GreaterOrEqual', expectedValue: '1' }),
        choice('rob', t('Lấy túi linh thạch của hắn. (+80 💎)', 'Take their stones. (+80 💎)'), 'rob'),
        choice('leave', t('Quay lưng bỏ đi.', 'Walk away.'), 'leave'),
      ],
    },
    act('save', 'save2',
      { actionType: 'Custom', key: 'take_pill' },
      { actionType: 'SetFlag', key: 'karma_good' },
      { actionType: 'SetFlag', key: 'enc_tu_si_resolved' },
      { actionType: 'StartQuest', key: 'enc_ban_do' }
    ),
    speech('save2', W, t('Ơn này ta không quên. Cầm lấy bản đồ, ta giấu ít của cải ở phía Tây, coi như tạ lễ.', 'I will not forget this. Take my map: I hid some valuables to the west, as thanks.'), 'end'),
    act('rob', 'rob2',
      { actionType: 'GiveReward', key: 'spiritStones', value: '80' },
      { actionType: 'SetFlag', key: 'karma_evil' },
      { actionType: 'SetFlag', key: 'enc_tu_si_resolved' },
      { actionType: 'Custom', key: 'spawn_ambush' }
    ),
    speech('rob2', W, t('Ngươi... mùi máu sẽ gọi chúng tới...', 'You... the smell of blood will call them...'), 'end'),
    act('leave', 'end',
      { actionType: 'FailQuest', key: 'enc_tu_si' },
      { actionType: 'SetFlag', key: 'enc_tu_si_resolved' }
    ),
    END,
  ],
};

export const DIALOGUES: Readonly<Record<string, DialogueGraph>> = Object.fromEntries(
  [elder, herbalist, smith, board, disciple, wounded].map((g) => [g.graphId, g])
);
