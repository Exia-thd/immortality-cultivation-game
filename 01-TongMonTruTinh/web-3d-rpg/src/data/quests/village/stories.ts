import type { L10n } from '../../../core/quest/questTypes';

/**
 * What the player does in a chapter: s search a spot, h hunt a camp, d duel a named foe,
 * v visit someone in another village, r pay respects at a landmark, g gather demon cores,
 * t follow tracks, p protect a place, e escort {P} to {L}.
 */
export type BeatKind = 's' | 'h' | 'd' | 'v' | 'r' | 'g' | 't' | 'p' | 'e';

export interface StoryBeat {
  kind: BeatKind;
  /** The giver's request. */
  offer: L10n;
  /** What the giver says once it is done. */
  outro: L10n;
}

export interface StoryTheme {
  title: L10n;
  /** Five chapters, each with interchangeable hand-written versions. */
  chapters: ReadonlyArray<readonly StoryBeat[]>;
}

/**
 * Placeholders: {K} the villain, {P} the person the story is about, {L} a landmark,
 * {V} a neighbouring village, {N} the villager to visit there, {H} the giver's own village.
 * One line per beat: kind | request vi | request en | ending vi | ending en. A blank line starts the next chapter.
 */
function theme(vi: string, en: string, text: string): StoryTheme {
  const chapters = text
    .trim()
    .split(/\n\s*\n/)
    .map((block) =>
      block.split('\n').map((line): StoryBeat => {
        const [kind, offerVi, offerEn, outroVi, outroEn] = line.split('|').map((s) => s.trim());
        return { kind: kind as BeatKind, offer: { vi: offerVi, en: offerEn }, outro: { vi: outroVi, en: outroEn } };
      })
    );
  return { title: { vi, en }, chapters };
}

export const STORY_THEMES: readonly StoryTheme[] = [
  theme('Người Không Về', 'The One Who Never Returned', `
t|{P} lên núi đốn củi từ ba hôm trước, chưa thấy về. Ta chỉ dám nhờ ngươi tìm xem có dấu vết gì không.|{P} went up to cut wood three days ago and has not come back. Would you look for any trace?|Đây đúng là khăn của {P}. Vải còn khô, vậy là người đi ngang đó chưa lâu.|This is {P}'s scarf. It is still dry, so they passed there not long ago.
v|{P} hẹn sang {V} rồi trở về trước trăng tròn. Trăng đã khuyết. Ngươi hỏi {N} giúp ta được không?|{P} was to visit {V} and be home before the full moon. The moon is waning now. Would you ask {N}?|{N} nói {P} chưa từng tới {V}. Vậy chuyện xảy ra ở giữa đường.|{N} says {P} never reached {V}. So it happened on the road.
h|Trên lối {P} hay đi, yêu ma dựng trại lúc nào không ai biết. Dẹp chúng đi, ta mới dám cho người ra tìm.|Demons have camped on the path {P} always takes. Clear them and I can send people out to search.|Đường thông rồi. Thanh niên trong thôn đã cầm đuốc đi tìm từ chập tối.|The path is open. Our young folk went out with torches at dusk.

s|Bọn trẻ thấy một chiếc giày mắc ở bụi gai. Chỗ đó ta già rồi, không leo nổi. Ngươi xem giúp.|The children saw a shoe caught in the thorns. I am too old to climb there. Please have a look.|Dây giày bị cắt, không phải đứt. {P} tự bỏ nó lại để làm dấu cho chúng ta.|The lace was cut, not torn. {P} left it behind as a sign for us.
v|{N} ở {V} là bạn thuở nhỏ của {P}. Nếu có chuyện khó nói, {P} chỉ nói với người ấy.|{N} of {V} grew up with {P}. If there was something hard to say, {P} said it there.|Hóa ra {P} mắc nợ kẻ tên {K}. Sao không ai nói với ta một lời...|So {P} owed a debt to someone called {K}. Why did nobody tell me...
r|Bà con xin một quẻ, quẻ chỉ về {L}. Ngươi thắp giúp nén hương, xem gió thổi khói về đâu.|We drew a lot and it pointed to {L}. Light a stick of incense there and see where the smoke drifts.|Khói bay ngược gió. Người xưa bảo như vậy là người còn sống.|The smoke went against the wind. The old folk say that means they still live.

h|Tiếng kêu đêm qua vọng ra từ trại yêu ma. Có thể không phải {P}, nhưng ta không ngủ được nữa.|A cry came from the demon camp last night. It may not be {P}, but I cannot sleep any more.|Không có {P} ở đó, nhưng có một sợi dây trói đã bị mài đứt. Người ấy thoát được rồi!|{P} was not there, but a rope had been sawn through. They got away!
s|Người đi săn thấy tro bếp còn ấm giữa rừng, đúng kiểu {P} hay xếp đá. Ngươi tới đó trước khi mưa xuống.|A hunter found warm ashes, stones stacked the way {P} stacks them. Get there before the rain.|Ba hòn đá, hai ngang một dọc: "Đừng theo ta". {P} đang sợ kéo tai họa về làng.|Three stones, two flat, one upright: "Do not follow." {P} is afraid of leading trouble home.
g|Thầy lang nói bột yêu đan rắc quanh thôn thì mùi máu không theo người về được. Kiếm giúp ta mấy viên.|The healer says powdered demon cores hide the scent of blood. Bring me a few to scatter around the village.|Tốt. Nếu {P} về đêm nay, lũ đánh hơi sẽ mất dấu.|Good. If {P} comes tonight, the trackers will lose the scent.

d|{K} sai người nhắn: muốn chuộc {P} thì mang vàng tới. Thôn ta làm gì có vàng. Chỉ có ngươi.|{K} sent word: bring gold for {P}. This village has no gold. It has only you.|{K} ngã rồi? Vậy là không còn ai cầm giấy nợ của {P} nữa.|{K} has fallen? Then nobody holds {P}'s debt any more.
d|Ta biết kẻ đuổi theo {P} rồi: {K}. Hắn đang chờ ở ngoài kia, chắc mẩm không ai dám tới.|I know who hunts {P} now: {K}. They wait out there, sure that nobody dares come.|Ngươi về một mình, không một vết xước. Ta bắt đầu tin chuyện thần tiên.|You came back alone without a scratch. I am starting to believe in immortals.
h|{K} đã bỏ đi nhưng tay chân của hắn còn đó. Còn chúng, {P} còn chưa dám lộ mặt.|{K} has gone, but the henchmen remain. While they do, {P} will not show their face.|Yên rồi. Sáng nay có người đặt bó củi trước cửa nhà ta, không gõ cửa.|It is quiet. This morning someone left firewood at my door without knocking.

e|{P} về rồi! Gầy đi nhiều, nhưng về rồi. Người ấy muốn tự tới {L} tạ ơn. Ngươi đi cùng nhé, ta chưa dám để {P} đi một mình.|{P} is home! Thinner, but home, and wants to give thanks at {L} in person. Please go along. I dare not let {P} walk alone yet.|{P} xin gửi ngươi chút quà. Từ nay củi nhà ngươi, thôn này lo.|{P} asks you to take this. From now on this village keeps you in firewood.
v|{P} đã ngồi đây ăn hết ba bát cơm. Ngươi báo tin cho {N} ở {V} giúp, người ấy cũng thức trắng mấy đêm.|{P} sat here and ate three bowls of rice. Tell {N} in {V}, who has been awake for nights too.|{N} khóc phải không? Ta cũng vậy. Cảm ơn ngươi đã đem một người trở về.|{N} wept, yes? So did I. Thank you for bringing someone back.
`),
  theme('Giếng Biết Nói', 'The Talking Well', `
s|Đêm nào giếng làng cũng thì thầm. Nước giếng chảy từ một mạch ngoài kia, ngươi tới xem đầu nguồn giúp.|The village well whispers every night. Its water comes from a spring out there. Would you look at the source?|Đầu nguồn có một miếng ngọc khắc chữ? Vậy tiếng nói đó không phải là ta nghe nhầm.|A carved jade at the source? Then I have not been imagining the voice.
v|Giếng gọi tên người của {V}, không phải người thôn ta. {N} ở đó chắc biết cái tên ấy.|The well calls a name from {V}, not from here. {N} there must know it.|Tên đó là {P}, mất tích hai mươi năm trước. Trời ơi, ta từng chơi chung với người ấy.|The name is {P}, missing for twenty years. Heavens, we played together as children.
r|Các cụ dặn giếng nói thì phải tới {L} báo một tiếng. Ta không dám đi đêm, ngươi đi thay nhé.|The elders say that when the well speaks, someone must tell the spirits at {L}. I dare not go at night. Will you?|Lạ thật. Đúng lúc ngươi thắp hương, giếng im bặt được một canh giờ.|How strange. The moment you lit the incense, the well fell silent for a whole hour.

g|Muốn nghe rõ, phải soi giếng bằng ánh yêu đan. Kiếm cho ta vài viên, ta thả xuống xem.|To hear it clearly we must light the well with demon cores. Bring me a few and I will lower them.|Dưới đáy có bóng người đứng. Nó không đe dọa ai. Nó đang chỉ tay về một hướng.|A figure stands at the bottom. It threatens no one. It is pointing somewhere.
s|Giếng đọc đi đọc lại một câu: "dưới gốc cây gãy". Ta nghĩ mình biết cây đó ở đâu.|The well keeps repeating "under the broken tree". I think I know which tree.|Một chiếc vòng trẻ con... Của {P}. Vậy là người ấy bị giấu ở gần đó.|A child's bangle... It is {P}'s. So they were hidden near there.
h|Cứ giếng nói thì yêu ma ngoài kia lại gầm lên át đi. Chúng không muốn ai nghe. Bắt chúng im giúp ta.|Whenever the well speaks, the demons outside howl to drown it. They do not want it heard. Silence them.|Đêm nay ta nghe được trọn câu: "{K} đã lấp giếng cũ".|Tonight I heard the whole sentence: "{K} filled in the old well."

v|{K} là ai? {N} ở {V} từng làm thuê cho nhà giàu trong vùng, chắc còn nhớ.|Who is {K}? {N} of {V} once worked for the rich families here and may remember.|Vậy là {K} bán nước mạch thần, ai biết thì lấp miệng. {P} đã biết.|So {K} sold the spirit water and silenced whoever knew. {P} knew.
s|Theo lời giếng thì miệng giếng cũ nằm ngoài đồng. Ngươi tìm xem đá lấp còn không.|By the well's words, the old mouth lies out in the fields. See if the stones that filled it are still there.|Đá còn nguyên dấu tay người đẩy. Mưa hai mươi năm không rửa nổi.|The handprints are still on the stones. Twenty years of rain could not wash them off.
p|Ta gọi được thợ đào lại giếng cũ, nhưng yêu ma quanh đó đông quá, không ai dám cắm cuốc.|I found diggers for the old well, but too many demons roam there and nobody dares strike the ground.|Thợ đào suốt ngày. Đến chiều thì có mạch nước trong vắt phun lên.|They dug all day. By evening a clear spring burst out.

d|{K} chưa chết. Hắn uống nước mạch thần nên sống dai, và giờ hắn đã biết ngươi đang hỏi chuyện.|{K} is not dead. The spirit water kept them alive, and now they know you have been asking.|Hai mươi năm, cuối cùng cũng có người gọi đúng tội hắn. Giếng vừa thở dài một tiếng.|After twenty years someone finally named the crime. The well just sighed.
d|Đêm qua có kẻ đổ đất xuống giếng. Là {K}, ta thấy tận mắt. Đừng để hắn lấp thêm lần nữa.|Someone threw earth down the well last night. It was {K}, I saw it. Do not let it be buried again.|Ngươi làm được điều mà cả thôn không dám làm suốt hai mươi năm.|You did what a whole village did not dare for twenty years.
g|Muốn {K} không tới gần giếng được, phải vẽ một vòng yêu đan. Kiếm đủ thì tối nay ta vẽ.|A ring of demon cores will keep {K} from the well. Bring enough and I will draw it tonight.|Vòng sáng đã khép. Hắn đứng ngoài gào tới sáng rồi tan như sương.|The ring closed. They screamed outside until dawn and then dissolved like mist.

r|Giếng nói lời cuối: "Đưa ta về {L}". Ngươi đem chiếc vòng tới đó giúp ta nhé.|The well spoke one last time: "Take me to {L}." Would you carry the bangle there?|Giếng không nói nữa. Nhưng nước ngọt hơn, và bọn trẻ bảo đáy giếng có người mỉm cười.|The well no longer speaks. But the water is sweeter, and the children say someone smiles down there.
v|Nhà {P} còn người thân ở {V}. Ngươi nói với {N} rằng {P} chưa bao giờ bỏ đi.|{P} still has kin in {V}. Tell {N} that {P} never ran away.|Họ sẽ lập bia. Hai mươi năm mang tiếng bỏ nhà, hôm nay được rửa sạch.|They will raise a stone. Twenty years of a bad name, washed clean today.
`),
  theme('Thanh Kiếm Gỉ', 'The Rusted Sword', `
s|Cha ta từng đi lính, để lại thanh kiếm ở đâu đó ngoài đồng hoang rồi chẳng nói lại. Ngươi tìm giúp được không?|My father was a soldier. He left his sword somewhere in the wilds and never said where. Could you find it?|Gỉ đến thế này rồi... Nhưng chuôi kiếm vẫn còn hơi ấm. Ngươi có thấy không?|So rusted... But the hilt is still warm. Do you feel it?
h|Lũ yêu ma cắm trại ngay trên bãi chiến trường cũ. Đuổi chúng đi, cha ta còn đồng đội nằm dưới đó.|Demons camp on the old battlefield. Drive them off. My father's comrades lie beneath.|Có thứ gì trồi lên giữa trại, đúng không? Kiếm của cha ta. Nó chờ chúng cút đi mới chịu lộ.|Something rose from the ground, did it not? My father's sword. It waited for them to leave.
v|{N} ở {V} giữ một thanh kiếm gỉ, nói là của cha ta gửi. Hai mươi năm ta giận cha nên không hỏi.|{N} of {V} keeps a rusted sword, left there by my father. I was angry with him for twenty years and never asked.|Ông dặn: "Khi nào con ta hết giận thì đưa". Ta... ngươi cho ta một lát.|He told them: "Give it when my child is no longer angry." I... give me a moment.

g|Thợ rèn bảo gỉ này không phải gỉ sắt mà là oán khí. Phải nung bằng yêu đan mới tan.|The smith says this is not rust but resentment. Only a fire of demon cores will melt it.|Lớp ngoài bong ra, bên dưới khắc tên {P}. Đó không phải tên cha ta.|The outer layer flaked off. Beneath it is the name {P}. That is not my father.
v|Trên chuôi có dấu triện của {V}. {N} biết đọc chữ cổ, ngươi mang câu hỏi này đi giúp ta.|The hilt bears a seal from {V}. {N} reads the old script. Take my question there.|{P}, đội trưởng đội cảm tử. Người mà cha ta gọi trong mơ suốt nửa đời.|{P}, captain of the forlorn hope. The name my father called in his sleep half his life.
t|Kiếm cứ xoay mũi về một hướng, để thế nào cũng xoay. Ngươi đi theo hướng đó xem.|However I lay it down, the sword turns to point the same way. Follow it for me.|Một tấm thẻ quân. {P}. Vậy thanh kiếm đang tìm chủ của nó.|A soldier's tag. {P}. So the sword is looking for its owner.

r|Trận cuối của đội cảm tử diễn ra gần {L}. Ngươi rót giúp chén rượu, hỏi họ xem ai đã phản.|The company's last battle was near {L}. Pour them a cup and ask who betrayed them.|Rượu đổ xuống đất chảy thành chữ {K}. Ta nổi hết da gà.|The wine ran across the ground and spelled {K}. My skin is crawling.
h|Mỗi khi ta tuốt kiếm, yêu ma ngoài kia lại nháo nhác. Chúng sợ nó, hay chúng nhớ nó? Đi xem giúp ta.|Whenever I draw it, the demons out there stir. Do they fear it or remember it? Go and see.|Giáp của chúng là giáp của đội cảm tử. {K} đã bán xác đồng đội cho ma đạo.|They wear the company's armour. {K} sold the bodies of comrades to the demon path.
s|Cha ta có viết nhật ký, ông chôn nó trước khi mất. Ta đoán là quanh chỗ này.|My father kept a diary and buried it before he died. I think it is around here.|"Ta sống vì ta chạy. Kẻ mở cổng là {K}. Con ơi, cha không dám kể."|"I lived because I ran. The one who opened the gate was {K}. My child, I dared not tell you."

d|{K} còn sống, giờ đã nửa người nửa ma. Kiếm rung suốt từ sáng. Nó muốn đi cùng ngươi.|{K} still lives, half demon now. The sword has trembled since morning. It wants to go with you.|Xong rồi sao? Kiếm vừa im. Lần đầu tiên từ khi cha ta mất.|It is over? The sword just went still, for the first time since my father died.
d|Hắn gửi thư: "Trả kiếm, ta tha cho làng". Ký tên {K}. Ngươi mang câu trả lời tới cho hắn.|A letter came: "Return the sword and I spare the village." Signed {K}. Carry our answer.|Một câu trả lời rất rõ ràng. Cha ta hẳn đã cười.|A very clear answer. My father would have laughed.
h|Trước khi đối mặt với {K}, phải cho những binh sĩ kia được nghỉ. Họ không đáng làm quân cho hắn.|Before facing {K}, those soldiers must be laid to rest. They do not deserve to serve such a master.|Họ đi cả rồi. Không còn binh, {K} đã tự tan như cái bóng không người.|They are gone. Without soldiers, {K} faded like a shadow with nobody to cast it.

r|Kiếm sạch gỉ rồi, sáng như gương. Ta không giữ. Ngươi đem lời ta tới {L}: đội cảm tử được về nhà.|The sword is clean and bright as a mirror. I will not keep it. Tell them at {L}: the company may go home.|Sáng nay trên bàn thờ cha ta có thêm một chén rượu đã cạn. Ta không rót nó.|This morning there was one more empty cup on my father's altar. I did not pour it.
v|Kiếm này của {P}, mà {P} còn một đứa cháu ở {V}. Nhờ ngươi báo {N}, bảo họ sang nhận.|The sword belongs to {P}, who has a grandchild in {V}. Tell {N} to come for it.|Con bé cầm kiếm vụng lắm, nhưng kiếm không rung nữa. Vậy là đúng người rồi.|The girl holds it clumsily, but it no longer trembles. It found the right hands.
`),
  theme('Đứa Trẻ Và Yêu Thú', 'The Child and the Beast', `
s|Thằng bé {P} hay giấu cơm mang ra ngoài đồng. Ta sợ nó nuôi thứ không nên nuôi. Ngươi xem giúp.|Little {P} keeps carrying rice out to the fields. I fear what is being fed. Would you check?|Dấu chân to bằng cái nón... nhưng bát cơm được liếm sạch rồi úp gọn gàng.|Footprints as wide as a hat... yet the bowl was licked clean and set down neatly.
h|Yêu ma kéo tới gần nhà, còn {P} cứ khăng khăng "bạn con không cùng bọn với chúng". Ngươi dẹp bọn kia đi đã.|Demons are gathering near our homes, and {P} insists "my friend is not one of them". Clear the others first.|Trong đám yêu ma chết có vết cào không phải của ngươi. Có ai đó đã đánh cùng ngươi.|Some of the demons bore claw marks that were not yours. Someone fought beside you.
v|{P} kể có con thú trắng cõng nó qua sông. {N} ở {V} chuyên chép chuyện yêu thú, ngươi hỏi thử.|{P} says a white beast carried them over the river. {N} of {V} writes down tales of beasts. Ask there.|Bạch trạch? Loài thú chỉ đến với người không biết nói dối. {P} đúng là không biết thật.|A baize? They come only to those who cannot lie. {P} truly cannot.

g|Con thú bị thương, {P} khóc cả đêm. Thầy lang nói phải có yêu đan mới cầm được máu nó.|The beast is hurt and {P} cried all night. The healer says only demon cores can stop its bleeding.|Nó nằm yên cho {P} bôi thuốc. Mắt nó nhìn ta, ta thấy xấu hổ vì đã sợ.|It lay still while {P} dressed the wound. It looked at me and I was ashamed of my fear.
s|{P} đánh rơi cái lục lạc, bảo không có nó thì bạn không tìm được đường về. Tìm giúp ta với.|{P} lost a little bell and says the friend cannot find the way back without it. Please find it.|Lục lạc kêu một tiếng là ngoài đồng có tiếng đáp lại. Ta nghe rõ mà.|One ring, and something answered from the fields. I heard it plainly.
r|Dân làng đòi đốt đuốc đi săn con thú. Ta xin khất ba ngày. Ngươi tới {L} hỏi xem nó lành hay dữ.|The villagers want to hunt it with torches. I begged for three days. Ask at {L} whether it is kind or cruel.|Lông trắng rụng thành vòng quanh chỗ ngươi thắp hương. Đó là điềm giữ nhà.|White fur lay in a ring where you lit the incense. That is the sign of a guardian.

h|Có kẻ thả yêu ma ra để vu cho con thú. Ngươi diệt chúng trước khi dân làng tin lời hắn.|Someone released demons to blame the beast. Destroy them before the village believes it.|Trên cổ chúng có vòng sắt khắc chữ {K}. Thú hoang nào tự đeo vòng?|They wore iron collars marked {K}. What wild thing collars itself?
v|{K} đi khắp vùng mua yêu thú sống. {N} ở {V} từng suýt bán. Ngươi hỏi xem hắn cần để làm gì.|{K} buys living beasts all over the land. {N} of {V} almost sold one. Ask what they want them for.|Để rút xương luyện khí! {P} nghe lỏm được, giờ nó ôm con thú không chịu buông.|To draw out the bones for weapons! {P} overheard and will not let go of the beast now.
t|Con thú biến mất từ sáng, chỉ còn vệt cỏ rạp. Ngươi lần theo vệt đó giúp, {P} không chịu ăn.|The beast vanished this morning, leaving a trail of bent grass. Follow it, {P} refuses to eat.|Lưới và mồi tẩm thuốc... {K} đã ra tay. May mà lưới rách, nó còn chạy được.|A net and drugged bait... {K} has struck. But the net is torn, so it still runs free.

d|{K} đang dồn nó vào đường cùng. {P} đã chạy theo rồi! Ngươi nhanh chân hơn ta, xin ngươi.|{K} has it cornered, and {P} ran after them! You are faster than I am. Please.|{P} kể con thú đứng chắn trước mặt nó, còn ngươi đứng chắn trước mặt con thú.|{P} says the beast stood in front of them, and you stood in front of the beast.
d|{K} bảo ta: "Giao con thú hoặc giao đứa trẻ". Ta chọn giao ngươi cho hắn.|{K} told me: "Hand over the beast or the child." I choose to hand them you.|Hắn không quay lại nữa? Tốt. Ta vừa vứt sợi dây hắn để lại vào bếp.|They will not be back? Good. I just threw the rope they left into the stove.
g|Để con thú khỏe lại trước khi {K} tới, nó cần thêm yêu đan. {P} đem cả ống tiền của nó ra trả ngươi đây.|To be strong before {K} arrives, it needs more cores. {P} brought out a whole savings jar to pay you.|Con thú đứng dậy, rống một tiếng. {K} nghe thấy, bỏ chạy tới mất cả giày.|The beast rose and roared. {K} heard it and fled so fast a shoe was left behind.

e|Con thú phải đi rồi, nó thuộc về núi. {P} muốn tới {L} tiễn nó và treo cái lục lạc. Ngươi đưa {P} đi giúp ta.|The beast must go. It belongs to the mountain. {P} wants to say goodbye at {L} and hang the bell there. Please take {P}.|Đêm nào gió lên, {P} cũng ngồi dậy nghe. Rồi nó cười, rồi nó ngủ.|When the wind rises at night {P} sits up to listen. Then smiles. Then sleeps.
v|{P} viết một lá thư kể hết chuyện này. Ngươi đem cho {N} ở {V}, để người ấy chép vào sách.|{P} wrote the whole tale down. Take it to {N} in {V}, to be copied into the book.|"Có một đứa trẻ không biết nói dối." Câu mở đầu như vậy hay lắm.|"There was a child who could not lie." What a fine first line.
`),
  theme('Lò Đan Nguội', 'The Cold Furnace', `
g|Lò đan của ta tắt đúng đêm sao băng rơi. Thử nhóm lại bằng yêu đan xem, ngươi kiếm giúp vài viên.|My furnace died the night the star fell. Let us try to relight it with demon cores. Bring me a few.|Cháy được một khắc rồi tắt. Có thứ gì trong lò đang ăn lửa.|It burned a quarter hour and died. Something inside is eating the fire.
s|Sao băng rơi ngoài kia, lò ta nguội từ đêm đó. Hai chuyện này chắc dính nhau. Ngươi ra xem hố.|A star fell out there and my furnace went cold the same night. They must be linked. Look at the crater.|Đá trong hố lạnh ngắt giữa trưa. Đó không phải sao, đó là một mảnh băng phách.|The stone is ice cold at noon. That was no star. It is a shard of frost soul.
v|{N} ở {V} cũng luyện đan. Hỏi xem lò bên đó có bị như lò ta không.|{N} of {V} also refines pills. Ask whether that furnace has gone cold as well.|Bên đó cũng nguội, cùng một đêm. Vậy là không phải tại tay nghề ta. Mừng được nửa phần.|Cold too, since the same night. So it is not my skill. I am half relieved.

t|Trong tro ta bới ra nửa trang đan phương lạ. Nửa kia chắc bị gió cuốn ra ngoài đồng.|In the ashes I found half a page of a strange recipe. The wind must have taken the other half.|Ghép lại rồi. Chữ của {P}, sư phụ ta. Người đã mất mười năm.|It fits. This is the hand of {P}, my master, dead these ten years.
r|Sư phụ {P} của ta hay ngồi thiền ở {L}. Ngươi tới hỏi người giúp: sao lửa lại bỏ con?|My master {P} used to meditate at {L}. Ask there for me: why has the fire left your student?|Gió đưa về một câu, đúng giọng người: "Lửa không bỏ con. Có kẻ trộm nó."|The wind brought words in that very voice: "The fire did not leave. Someone stole it."
h|Yêu ma ngoài kia tự nhiên phát sáng đỏ rực. Chúng đang mang lửa của ai vậy? Diệt đi thì biết.|The demons outside have begun to glow red. Whose fire do they carry? Kill them and we shall know.|Lửa trong người chúng bay thẳng về lò ta. Lò ấm lên một chút rồi!|The fire in them flew straight to my furnace. It is a little warmer!

v|Kẻ biết trộm lửa lò chỉ có một: {K}, bị sư môn đuổi. {N} ở {V} biết hắn lẩn ở đâu.|Only one person can steal furnace fire: {K}, cast out by our school. {N} of {V} knows where they hide.|{N} dặn: {K} luyện "Trường Sinh Đan", mà nguyên liệu là lửa của mười hai lò.|{N} warns that {K} is refining a Pill of Endless Life from the fire of twelve furnaces.
g|Ta sẽ giăng bẫy: một lò giả đốt bằng yêu đan. {K} tham lửa, thế nào cũng tới.|I will set a trap: a false furnace burning demon cores. {K} is greedy for fire and will come.|Hắn tới thật, chỉ để lại tiếng cười và một dấu giày cháy sém.|They came, and left only a laugh and a scorched footprint.
h|Tay chân {K} đang gom củi quanh lò lớn của hắn. Ngươi phá đi, đừng cho lò đó đủ lửa.|{K}'s servants are stacking wood round the great furnace. Break them up before it is hot enough.|Lò lớn đó nguội rồi. Giờ thì {K} phải tự ra mặt.|The great furnace is cold. Now {K} must come out in person.

d|Đan của {K} sắp thành. Thành rồi thì cả vùng này không nhà nào nhóm nổi bếp. Ngươi đi ngăn lại.|{K}'s pill is almost done. Once it is, no home here will light a stove again. Stop it.|Lửa về rồi! Nhà nào cũng có khói bếp. Mùi cơm thơm nhất đời ta.|The fire is back! Smoke from every roof. The best smell of rice in my life.
d|{K} gửi ta một viên đan, mời ta làm đồ đệ. Ta trả lại viên đan, kèm theo ngươi.|{K} sent me a pill and an offer of apprenticeship. I am returning the pill, along with you.|Vậy là ta thành người giữ lửa cuối cùng của sư môn. Nặng, nhưng ấm.|So I am the last keeper of our school's flame. It is heavy, but warm.
s|{K} đã trốn, để lại lò. Trong đó chắc còn mồi lửa của sư phụ ta. Ngươi tìm giúp.|{K} fled and left the furnace. My master's ember must still be inside. Please find it.|Đốm lửa bé bằng hạt đậu, cầm không bỏng tay. Đúng là của {P} rồi.|An ember no larger than a bean, and it does not burn the hand. It is truly {P}'s.

r|Mẻ đan đầu tiên từ khi lò sống lại. Ngươi đem một viên tới {L} biếu sư phụ ta nhé.|The first batch since the furnace came back. Take one to my master at {L}.|Viên đan tan thành khói thơm. Người nhận rồi. Người chưa từng khen ta câu nào, chỉ nhận thôi.|It melted into fragrant smoke. Accepted. My master never praised me, only accepted.
v|Ta chia mồi lửa này cho {N} ở {V}. Hai lò giữ một ngọn thì khó mà mất được nữa.|I will share the ember with {N} of {V}. Two furnaces for one flame, and it is hard to lose.|Từ nay hai thôn cùng đỏ lửa. Ngươi cần đan, cứ gõ cửa nào cũng được.|Two villages, one fire. When you need pills, knock on either door.
`),
  theme('Bức Họa Biết Khóc', 'The Weeping Portrait', `
v|Ta mua được bức chân dung một cô nương. Đêm nào tranh cũng ướt. {N} ở {V} bán nó cho ta, hỏi giúp gốc gác.|I bought a portrait of a young woman. Every night it is wet. {N} of {V} sold it to me. Ask where it came from.|Người trong tranh tên {P}, bức vẽ có từ trăm năm trước. Vậy mà mực chưa khô.|She is called {P}, painted a century ago. And yet the ink has not dried.
t|Tranh khóc ra nước mắt mực, chảy thành đường như bản đồ. Ngươi tới chỗ đó xem sao.|The painting weeps ink, and the ink runs like a map. See what lies there.|Một cây bút lông gãy đôi. Người vẽ và người trong tranh chia tay ở đó.|A brush broken in two. The painter and the painted parted there.
r|Thầy cúng bảo tranh có hồn, muốn biết hồn hiền hay dữ thì hỏi ở {L}.|The priest says the painting has a soul. To learn if it is gentle, ask at {L}.|Khi ngươi quay về, trên tranh nàng đã ngẩng mặt lên. Mắt nàng buồn, không ác.|When you came back she had raised her face. Her eyes are sad, not cruel.

g|Pha bột yêu đan vào mực thì người trong tranh viết được chữ. Kiếm cho ta ít viên.|Ink mixed with powdered cores would let her write. Bring me some.|Nàng viết: "Chàng hứa sẽ vẽ cửa cho thiếp ra." Rồi mực hết.|She wrote: "He promised to paint a door for me." Then the ink ran out.
s|Họa sĩ có một am nhỏ ngoài kia, giờ chắc chỉ còn nền. Tìm xem có bản thảo nào sót lại.|The painter had a hut out there, surely only a floor now. See if any sketch survived.|Trăm bức vẽ cửa, bức nào cũng gạch bỏ. Chàng không quên, chàng chỉ vẽ không nổi.|A hundred painted doors, all crossed out. He did not forget. He could not manage it.
p|Yêu ma xé tranh cổ khắp vùng để hút linh khí. Chúng mà tìm tới bức này thì nàng tan mất.|Demons are tearing up old paintings for their spirit. If they find this one she will vanish.|Tạm yên. Nàng cúi đầu cảm tạ. Lần đầu ta thấy tranh biết cúi đầu.|Quiet for now. She bowed in thanks. I had never seen a painting bow.

v|Ở {V} có {N}, hậu nhân nhà họa sĩ. Hỏi xem nét vẽ cửa ấy còn truyền lại không.|{N} of {V} descends from the painter. Ask whether the secret of the door was handed down.|Bí quyết không nằm ở nét, mà ở nghiên mực. Nghiên thì bị {K} cướp từ đời ông nội.|The secret is not the stroke but the inkstone, and {K} stole it in the grandfather's time.
h|Nghiên mực qua tay yêu ma rồi, ngươi đánh vào trại chúng xem có manh mối không.|The inkstone passed through demon hands. Strike their camp and look for clues.|Có tờ biên nhận: "{K} đã lấy". Đến yêu ma cũng phải ghi sổ với hắn.|There was a receipt: "Taken by {K}." Even demons must keep accounts with that one.
t|Nàng chỉ tay ra ngoài khung tranh. Theo hướng đó, hẳn là nơi {K} cất đồ.|She points beyond the frame. That way must lie {K}'s hoard.|Cả một hang tranh, bức nào cũng có người. {K} nhốt cả trăm hồn.|A cave full of paintings, someone in each. {K} imprisoned a hundred souls.

d|{K} biết ta giữ bức tranh. Hắn hẹn lấy trong đêm nay. Ngươi tới chỗ hẹn thay ta.|{K} knows I hold the portrait and means to take it tonight. Go to the meeting in my place.|Nghiên mực đây rồi! Còn ấm như có người vừa mài.|Here is the inkstone! Warm, as if someone had just been grinding ink.
d|Nàng viết bằng nước mắt: "Giết {K}". Nàng hiền vậy mà... Ngươi hiểu rồi đấy.|She wrote in tears: "End {K}." So gentle, and yet... You understand.|Cả trăm bức tranh trong hang đồng loạt thở ra. Ngoài đồng có gió thơm mùi giấy.|A hundred paintings breathed out together. The wind smells of paper.
g|Muốn mở nghiên mực bị {K} niêm phong, phải có đủ yêu đan làm mồi. Ngươi giúp ta nốt lần này.|{K} sealed the inkstone. Enough cores will burn the seal away. Help me once more.|Dấu niêm cháy sạch. Ở đâu đó, {K} vừa kêu lên một tiếng.|The seal is ash. Somewhere, {K} just cried out.

e|Ta vẽ xong cánh cửa, và {P} đã bước ra! Nàng muốn tới {L}, nơi từng hẹn chàng. Trăm năm rồi nàng không biết đường, ngươi đưa nàng đi giúp.|I painted the door and {P} stepped out! She wants to go to {L}, where they once promised to meet. After a century she no longer knows the way. Please take her.|Khung tranh giờ trống trơn, chỉ còn cánh cửa khép hờ. Ta treo nó cạnh cửa sổ.|The frame is empty now but for a door left ajar. I hung it by the window.
v|Nàng nhờ ta báo cho hậu nhân của chàng: "Thiếp không trách". Ngươi nói với {N} ở {V} nhé.|She asked me to tell his descendants: "I do not blame him." Say so to {N} in {V}.|{N} thắp hương cả đêm. Sáng ra tranh khô mực. Lần đầu tiên sau trăm năm.|{N} burned incense all night. By morning the ink was dry, the first time in a century.
`),
  theme('Đoàn Thương Buôn Mất Tích', 'The Lost Caravan', `
v|Đoàn xe muối của ta phải tới từ hôm kia. {N} ở {V} là trạm cuối họ ghé. Ngươi hỏi giúp.|My salt caravan was due two days ago. {N} of {V} was their last stop. Would you ask?|Họ rời {V} đúng giờ, còn đùa là sẽ về sớm. Vậy thì mất giữa đường rồi.|They left {V} on time, joking they would be early. So it was on the road.
t|Có người thấy bánh xe gãy ngoài đồng, vết muối trắng kéo dài. Ngươi xem có phải xe của ta không.|Someone saw a broken wheel out there and a long trail of white salt. See if it is my wagon.|Đúng dấu triện nhà ta. Muối còn, người mất. Cướp mà không lấy hàng thì lấy gì?|My seal. The salt is there and the people are not. What robber leaves the goods?
h|Yêu ma chặn ngay lối xe qua. Ngươi mở đường trước, ta cho người ra tìm sau.|Demons hold the wagon road. Open it first and I will send people to search.|Đường mở rồi. Trong trại chúng có cả dây cương ngựa nhà ta.|The road is open. They had my horses' reins in their camp.

t|Người đánh xe {P} khôn lắm, đi đâu cũng thả hạt muối làm dấu. Ngươi lần theo giúp ta.|My driver {P} is clever and drops grains of salt as a trail. Follow it.|Dấu muối dẫn vào núi rồi dừng ở vách đá trơn. Vách đá thì không tự nuốt người.|The trail leads into the hills and stops at bare rock. Rock does not swallow people by itself.
g|Muốn mở vách đá có trận pháp, cần yêu đan làm chìa. Thầy trận nói vậy, ta trả tiền cho ngươi.|To open a warded cliff you need demon cores for a key, the ward-master says. I will pay.|Vách mở được một khe. Bên trong có tiếng người, đông lắm!|The rock opened a crack. There are voices inside, many of them!
r|Dân buôn chúng ta có lệ, mất đoàn thì tới {L} khấn đủ tên từng người. Ngươi đọc giúp ta danh sách này.|We traders have a custom: when a caravan is lost, read every name aloud at {L}. Read this list for me.|Mười hai cái tên, mười hai ngọn đèn cháy. Không tắt cái nào. Họ còn sống cả!|Twelve names, twelve lamps, and not one went out. They are all alive!

h|{P} gửi ra được một mẩu giấy: lính canh đổi ca lúc trăng lên. Ngươi đánh đúng lúc đó.|{P} smuggled out a note: the guards change at moonrise. Strike then.|Bốn người chạy thoát rồi! Họ kể kẻ bắt người tên {K}, bắt để đào mỏ.|Four escaped! They say {K} took them to dig in a mine.
v|{K} từng mua cuốc xẻng rất nhiều ở {V}. {N} bán cho hắn, hỏi xem giao tới đâu.|{K} bought many picks in {V}. {N} sold them. Ask where they were delivered.|Giao tới một mỏ bỏ hoang từ đời trước. Vậy mà sổ ghi tháng nào cũng giao thêm.|To a mine abandoned generations ago. Yet the book shows a delivery every month.
s|Miệng mỏ cũ chắc chưa lấp hết. Tìm được lối vào thì ta cứu được những người còn lại.|The old mine cannot be fully sealed. Find a way in and we can save the rest.|Lối thông gió! Đủ cho một người chui. {P} đã dẫn từng người ra trong đêm.|An air shaft wide enough for one! {P} led them out one by one in the night.

d|Người ra gần hết, chỉ còn {K} giữ {P} làm con tin. Ngươi gặp hắn đi, nói bằng thứ tiếng hắn hiểu.|Almost everyone is out, but {K} holds {P} hostage. Go and speak a language they understand.|{P} về rồi, còn đòi ta trả công thêm ba ngày đào mỏ. Đúng là {P} rồi!|{P} is back and demands three days' mining wages. That is {P}, all right!
d|{K} treo giải lấy đầu ta vì phá mỏ của hắn. Ta treo lại: ngươi. Xem ai lời hơn.|{K} put a price on my head for ruining the mine. I answer with you. Let us see who profits.|Buôn bán ba mươi năm, đây là món hời nhất của ta.|Thirty years of trade and this is my best bargain.
g|{K} đòi chuộc người bằng yêu đan. Ta tính rồi: ngươi giết yêu ma lấy đan còn nhanh hơn ta gom bạc.|{K} wants a ransom in demon cores. I did the sums: you can hunt them faster than I can raise silver.|Hắn nhận đan rồi thả người. Hắn không biết ta đã tẩm thuốc xổ vào.|They took the cores and freed my people. They do not know I soaked those cores in laxative.

e|Đoàn xe lại lăn bánh. Theo lệ, người đánh xe phải rắc nắm muối đầu tiên ở {L}. Ngươi hộ tống {P} chuyến này nhé.|The caravan rolls again. By custom the driver throws the first handful of salt at {L}. Will you guard {P} on the way?|Muối rắc xuống thành hình con đường. Điềm lành! Chuyến này ta chia ngươi một phần.|The salt fell in the shape of a road. A good sign! You get a share of this trip.
v|Chuyến xe đầu tiên tới {V} mai này. Ngươi báo trước {N} một tiếng, kẻo người ta tưởng ma hiện về.|The first wagon reaches {V} tomorrow. Warn {N}, or they will think we are ghosts.|{N} nấu sẵn cháo cho mười hai người. Chợ phiên này sẽ đông lắm đây.|{N} has porridge ready for twelve. It will be a crowded market day.
`),
  theme('Khúc Đàn Dang Dở', 'The Unfinished Song', `
s|{P} gảy đàn hay nhất vùng, rồi một hôm bỏ đi, để lại cây đàn đứt dây. Sợi dây ấy chắc rơi đâu ngoài kia.|{P} was the finest zither player here, then left one day with a string broken. It must have fallen out there.|Sợi dây này không đứt vì mòn. Có ai đã cắt nó giữa bản nhạc.|This string did not wear out. Someone cut it in the middle of a song.
r|{P} viết khúc nhạc cuối ở {L} mà chưa xong. Ngươi tới đó lắng nghe xem gió còn nhớ nốt nào không.|{P} wrote the last song at {L} and never finished. Go and listen. Perhaps the wind recalls a note.|Ngươi ngân lại đi... Đúng rồi! Đoạn này ta chưa từng nghe bao giờ.|Hum it for me... Yes! I have never heard that part before.
v|Trước khi đi, {P} dạy {N} ở {V} nửa khúc nhạc. Nhờ ngươi xin về cho ta nghe một lần.|Before leaving, {P} taught {N} of {V} half a song. Would you bring it back for me?|Nửa khúc này buồn quá. Vậy nửa kia phải là lời đáp.|This half is so sad. The other half must be the answer.

g|Dây đàn này làm bằng gân yêu thú, muốn nối lại phải nấu với yêu đan. Kiếm giúp ta.|The strings are beast sinew. To mend them I must boil them with demon cores. Bring me some.|Nối được rồi! Khẽ chạm một cái mà đom đóm ngoài vườn đều quay lại nhìn.|Mended! One touch and every firefly in the garden turned to look.
p|Cứ có tiếng đàn là yêu ma kéo tới, như có ai sai khiến. Ngươi chặn chúng lại để ta thử một khúc.|Whenever music plays, demons come as if commanded. Hold them off while I try a tune.|Ta gảy được trọn đoạn đầu. Tay run, nhưng nhạc không run.|I played the whole first part. My hands shook, but the music did not.
s|Trong hộp đàn có một mảnh giấy ghi chỗ hẹn. {P} đã chờ ai ở đó?|There is a note in the zither case naming a meeting place. Whom was {P} waiting for?|Hai chén trà, một chén chưa uống. Người kia không tới.|Two cups of tea, one untouched. The other never came.

v|Người {P} chờ là {N} ở {V}. Ta không ngờ. Ngươi hỏi xem hôm ấy vì sao không tới.|{P} was waiting for {N} of {V}. I had no idea. Ask why they did not come that day.|"Có người đưa ta lá thư nói {P} đã đi trước." Thư giả! Ai viết?|"Someone gave me a letter saying {P} had already left." A forgery! But by whom?
s|Ta nhận ra nét chữ giả đó. Nhà kẻ ấy ở ngoài kia, bỏ hoang rồi. Ngươi vào xem.|I know that forged hand. The house stands out there, abandoned. Look inside.|Cả rương thư tập viết chữ của {P}. Chủ nhà tên {K}, cũng là người mê tiếng đàn.|A chest full of practice in {P}'s hand. The owner is {K}, who also loved the music.
h|{K} nuôi yêu ma bằng tiếng đàn. Hắn bắt {P} gảy mãi không cho nghỉ. Giảm bớt bầy của hắn đi.|{K} feeds demons with music and makes {P} play without rest. Thin out the pack.|Đêm qua ta nghe tiếng đàn từ xa, có một nốt sai. {P} chẳng bao giờ gảy sai. Đó là lời kêu cứu.|Last night I heard music far away with one wrong note. {P} never plays a wrong note. It is a cry for help.

d|Đêm nay trăng tròn, {K} mở tiệc. Không có khách mời nào tên ngươi, càng tốt.|The moon is full and {K} holds a feast. Your name is not on the guest list. All the better.|{P} bước ra khỏi cửa mà vẫn ôm cây đàn. Mười ngón tay chai như đá.|{P} walked out still holding the zither, ten fingers hard as stone.
d|{K} nói với ngươi rằng hắn yêu tiếng đàn ư? Nói với hắn: yêu thì không khóa cửa.|{K} will tell you it was love of music. Tell them: love does not lock the door.|Khóa đã mở. {P} hỏi ta trời hôm nay màu gì. Ta khóc không trả lời được.|The lock is open. {P} asked me what colour the sky was. I wept and could not answer.
g|Đàn của {K} là đàn ma, phá nó phải đốt bằng yêu đan. Đàn hỏng thì {P} tự khắc thoát.|{K}'s zither is cursed and only core-fire will destroy it. Once it is gone {P} is free.|Đàn cháy mà nghe như tiếng cười. {P} đang trên đường về.|It burned with a sound like laughter. {P} is on the way home.

e|{P} đã viết xong khúc nhạc và muốn gảy nó ở {L}. Đường tối, đàn nặng, ngươi đi cùng người ấy giúp ta.|{P} has finished the song and wants to play it at {L}. The way is dark and the zither heavy. Please go along.|Cả thôn đứng nghe trong im lặng. Khúc nhạc có tên rồi: "Người Tới Muộn".|The whole village listened in silence. The song has a name now: "The Late Guest".
v|{P} nhờ ngươi nhắn {N} ở {V}: "Trà ta pha lại rồi". Chỉ vậy thôi.|{P} asks you to tell {N} in {V}: "I have made fresh tea." Only that.|Hai người ngồi uống trà tới khuya. Không ai nói gì, mà ta nghe như có nhạc.|They sat over tea until late. Nobody spoke, yet I could swear there was music.
`),
  theme('Mặt Nạ Hí Kịch', 'The Opera Mask', `
v|Gánh hát tới diễn, ai đeo chiếc mặt nạ đỏ cũng quên tên mình. {N} ở {V} từng mời gánh này, hỏi giúp.|An opera troupe came, and whoever wears the red mask forgets their own name. {N} of {V} once hosted them. Ask.|Vậy là ở {V} cũng có một người quên. Họ gọi người ấy là {P}, vì không biết gọi gì khác.|So someone in {V} forgot as well. They call them {P}, for lack of any other name.
s|Gánh hát đi rồi, để quên một cái rương ngoài đồng. Không ai dám mở. Ngươi mở thay nhé?|The troupe left a trunk in the fields. Nobody dares open it. Would you?|Mười hai chiếc mặt nạ, chiếc đỏ thiếu mất. Sau mỗi chiếc có khắc một cái tên.|Twelve masks, the red one missing. A name is carved behind each.
h|Yêu ma ngoài kia bắt chước dáng đi của người trong thôn. Rợn lắm. Ngươi dẹp giúp.|The demons out there are copying the way we walk. It is horrible. Please clear them.|Chúng đeo mặt nạ giấy à? Vậy là có người đang dạy chúng diễn.|They wore paper masks? Then someone is teaching them to act.

s|Đào kép {P} để lại quyển tuồng ngoài sân khấu cũ. Đọc được đoạn cuối thì biết vở diễn định đi tới đâu.|The actor {P} left the script by the old stage. If we read the ending we will know where this play is going.|Trang cuối viết: "Khán giả thành diễn viên". Ta không thích câu này chút nào.|The last page says: "The audience become the cast." I do not like that at all.
g|Lấy bột yêu đan bôi lên mặt nạ thì thấy được mặt thật của người từng đeo. Kiếm giúp ta.|Rub core powder on a mask and you see the true face of whoever wore it. Bring me some.|Mặt nào cũng đang khóc, trừ một mặt: {K}, ông bầu gánh hát.|Every face was weeping but one: {K}, the troupe master.
r|Tổ nghề hát thờ ở {L}. Ngươi tới xin tổ cho biết vở diễn này có phải tuồng thật không.|The patron of actors is honoured at {L}. Ask whether this is truly a play.|Nhang cong thành chữ "giả". Tổ không nhận vở này. Vậy nó là trận pháp.|The incense curled into the word "false". The patron disowns it. So it is a ritual.

h|Buổi diễn tập đã bắt đầu, yêu ma đóng vai dân làng. Ngươi phá buổi tập đó đi.|The rehearsal has begun and demons play the villagers. Break it up.|Một con gục xuống mà còn đọc nốt lời thoại. Vai đó là vai của ta...|One fell still reciting its lines. The part was mine...
v|{N} ở {V} nhớ được cái tên thật của {P}. Có tên là có đường về. Ngươi đi hỏi nhanh lên.|{N} of {V} remembers {P}'s real name. With a name there is a way back. Hurry.|Ta gọi tên ấy bên tai {P}. Mắt người ấy sáng lên được một khắc. Có hy vọng!|I whispered it to {P}. For a moment the eyes were bright. There is hope!
s|Chiếc mặt nạ đỏ được giấu ở đâu đó quanh đây, đêm nào cũng nghe tiếng trống. Tìm đi.|The red mask is hidden near here. We hear drums every night. Find it.|Đừng nhìn vào mắt nó! Bọc vải lại. Bên trong khắc tên {K}. Hắn cũng là nạn nhân đầu tiên.|Do not look into its eyes! Wrap it. The name inside is {K}, its first victim too.

d|Đêm công diễn là đêm nay. {K} đứng giữa sân khấu, không còn mặt để tháo mặt nạ. Kết thúc giúp hắn.|The premiere is tonight. {K} stands on stage with no face left under the mask. End it.|Màn hạ rồi. Người người nhớ lại tên mình, gọi nhau í ới khắp thôn.|The curtain fell. People remember their names and are shouting them all over the village.
d|{K} đưa ta tấm vé có tên ta trên đó. Ta tặng ngươi. Ngồi hàng đầu nhé.|{K} gave me a ticket with my name on it. I give it to you. Front row.|Nghe nói vở diễn đổi kết. Khán giả rất hài lòng.|I hear the ending was changed. The audience was delighted.
g|Muốn đốt chiếc mặt nạ đỏ phải dùng lửa yêu đan. Nhanh lên, nó đang gọi tên ta.|Only core-fire will burn the red mask. Hurry, it is calling my name.|Cháy rồi. Trong khói ta thấy {K} cúi chào khán giả lần cuối.|It burned. In the smoke I saw {K} take a last bow.

r|Mười hai chiếc mặt nạ còn lại vô tội. Ngươi trả chúng về {L}, nơi tổ nghề trông coi.|The other masks are innocent. Return them to {L}, where the patron of actors keeps watch.|Đêm rằm, có người nghe tiếng hát từ đó. Hát hay, và không ai mất tên cả.|On the full moon people hear singing from there. It is lovely, and nobody loses their name.
v|{P} muốn dựng lại gánh hát, lần này diễn chuyện vui. Mời giúp {N} ở {V} tới xem buổi đầu.|{P} wants to start a new troupe, with happy plays this time. Invite {N} of {V} to the first show.|Cả hai thôn cười tới đau bụng. Có vai ngươi đấy, {P} diễn hơi quá.|Two villages laughed until it hurt. You are in it. {P} overdid you a little.
`),
  theme('Hạt Giống Tiên', 'The Immortal Seed', `
s|Ruộng ta chết khô, chỉ còn một chồi xanh mọc ngoài đồng hoang. Ngươi ra xem nó là giống gì.|My fields died. One green shoot grows out in the wilds. See what it is.|Lá này có vân như chữ. Ông nội ta kể về nó: lúa tiên, một hạt nuôi cả làng.|The leaf has veins like writing. Grandfather spoke of it: immortal rice, one grain to feed a village.
g|Đất ở đây kiệt rồi, thầy địa lý nói bón yêu đan thì may ra. Ngươi kiếm giúp ít viên.|The soil is spent. The geomancer says demon cores might revive it. Bring me a few.|Đất ấm lên. Sáng nay ta thấy một con giun. Ngươi không biết ta mừng thế nào đâu.|The soil is warm. I saw an earthworm this morning. You cannot imagine my joy.
v|{N} ở {V} giữ kho thóc giống lâu đời nhất. Xin giúp ta một nắm, nói ta trả gấp đôi khi được mùa.|{N} of {V} keeps the oldest seed store. Ask for a handful. I will return double at harvest.|Trong nắm thóc có một hạt màu vàng ròng. {N} cố ý bỏ vào, ta biết mà.|One grain is pure gold. {N} slipped it in on purpose, I know it.

p|Yêu ma đánh hơi được hạt giống tiên. Đêm qua chúng xéo nát nửa ruộng. Canh giúp ta một đêm.|Demons can smell the seed. Last night they trampled half the field. Guard it for one night.|Nửa ruộng còn lại đã trổ lá. Mỗi sáng nó cao thêm một gang.|The other half is in leaf. It grows a hand taller each morning.
r|Người xưa muốn lúa tiên trổ bông thì phải xin nước ở {L}. Ngươi đi xin giúp một lời.|To make it flower the ancients asked for rain at {L}. Ask for us.|Mưa rồi! Chỉ mưa đúng ruộng ta thôi. Hàng xóm đem chậu sang hứng ké.|Rain! Only on my field. The neighbours are bringing buckets.
s|Cây héo vì thiếu bạn. Giống này mọc thành đôi, cây kia chắc ở đâu quanh đây.|It is wilting for want of company. These grow in pairs. The other must be somewhere near.|Tìm thấy rồi? Trồng cạnh nhau, chúng quấn lá vào nhau như nắm tay.|You found it? Side by side, their leaves curl together like hands.

v|Có kẻ hỏi mua hạt giống bằng cả rương bạc. {N} ở {V} biết hắn là ai, hỏi giúp ta.|Someone offers a chest of silver for the seed. {N} of {V} knows who. Ask for me.|{K}, kẻ gom lương thực rồi bán đắt lúc đói. Nhà hắn không thiếu gạo, hắn sợ người khác đủ.|{K}, who hoards grain and sells it dear in famine. Not short of rice, only afraid others will have enough.
p|{K} thuê yêu ma phá đê dẫn nước. Không có nước, ba hôm là lúa chết. Chặn chúng lại.|{K} hired demons to break the dyke. Without water the rice dies in three days. Stop them.|Đê còn nguyên. Bọn trẻ đứng canh thay phiên, đứa nào cũng đòi cầm gậy.|The dyke holds. The children keep watch in turns, all wanting to carry the stick.
t|{P}, người giữ đồng, mất dấu từ tối qua. Ta thấy cái nón của người ấy trôi theo mương.|{P}, who minds the fields, has been gone since last night. I saw a hat floating down the ditch.|{P} bị trói trong chòi, may chưa sao. Người ấy nghe {K} nói sẽ đốt ruộng.|{P} was tied up in a hut, unharmed. They heard {K} say the field will burn.

d|{K} cầm đuốc đứng ngoài bờ ruộng, hắn nói đếm tới mười. Ngươi đừng để hắn đếm hết.|{K} stands by the field with a torch, counting to ten. Do not let them finish.|Hắn đếm tới mấy? Bốn à? Ta tưởng hắn học hành khá hơn.|How far did they get? Four? I thought they were better schooled.
d|{K} nói dân đen thì ăn gì chẳng được. Ngươi tới dạy hắn mùi vị của đất.|{K} says peasants can eat anything. Go and teach them the taste of dirt.|Kho thóc của hắn đã mở cửa. Người ta khiêng gạo về, vừa đi vừa hát.|The granary doors are open. People are carrying rice home, singing.
g|{K} rắc thuốc độc xuống ruộng! Phải có yêu đan hút độc ra trong đêm nay.|{K} poisoned the field! Demon cores can draw it out, but it must be tonight.|Yêu đan đen thui, còn lúa xanh lại. Đêm nay ta ngủ ngoài ruộng cho chắc.|The cores turned black and the rice turned green. I will sleep in the field to be safe.

e|Mùa gặt đầu tiên! {P} ôm bó lúa đầu mùa tới dâng ở {L}. Yêu ma thèm lắm, ngươi đi cùng cho chắc.|The first harvest! {P} is carrying the first sheaf to {L}. Demons would love a bite of it, so please go too.|Cơm mới đây, ngươi ăn đi. Một hạt no một bữa, nhưng ta xới cho ngươi hẳn một bát.|New rice. Eat. One grain fills a stomach, but I served you a whole bowl.
v|Ta để dành một nắm giống tiên cho {V}. Đưa tận tay {N} nhé, nói là trả gấp đôi như đã hứa.|I saved a handful of the seed for {V}. Give it to {N}: double, as promised.|Sang năm {V} cũng xanh. Rồi thôn bên cạnh, rồi thôn cạnh nữa.|Next year {V} will be green. Then the village after that, and the next.
`),
  theme('Lời Nguyền Trăng Máu', 'Curse of the Blood Moon', `
t|Trăng máu lên, gia súc nhà ta quay đầu cùng một hướng. Ngươi đi theo hướng đó xem có gì.|When the blood moon rose, all my animals turned the same way. See what lies there.|Một vòng đá mới xếp, có vết máu gà. Có người đang gọi thứ gì đó.|A fresh ring of stones with chicken blood. Someone is calling something.
r|Trăng máu ba đêm liền. Các cụ nói phải đánh trống ở {L}. Trống thì ta có, gan thì không. Ngươi đi nhé?|Three nights of blood moon. The elders say a drum must be beaten at {L}. I have a drum but no courage. Will you?|Đánh ba hồi trống thì trăng bớt đỏ. Nhưng có tiếng trống khác đáp lại từ xa.|Three rolls and the moon paled. But another drum answered from far away.
p|Dưới trăng máu yêu ma khỏe gấp đôi mà vẫn kéo tới gần. Chặn chúng trước khi trăng lên cao.|Under the blood moon demons are twice as strong, and they are coming. Stop them before it climbs.|Qua được một đêm. Bảy đêm nữa mới hết tuần trăng.|One night survived. Seven more until the moon turns.

v|Trăm năm trước cũng có trăng máu, chỉ {V} không ai chết. {N} giữ gia phả ở đó, hỏi xem vì sao.|There was a blood moon a century ago and only {V} lost nobody. {N} keeps the records. Ask why.|Vì có {P}, người đứng ra chịu lời nguyền thay cả làng. Gia phả không ghi {P} chết. Chỉ ghi "đi vào trăng".|Because {P} took the curse for everyone. The records do not say {P} died. Only "walked into the moon".
g|Đốt yêu đan trước cửa thì trăng máu không nhìn thấy nhà. Kiếm đủ cho cả thôn giúp ta.|Burn demon cores at the door and the blood moon cannot see the house. Bring enough for the village.|Đêm nay ngoài kia có tiếng bước chân đi quanh thôn, nhưng không vào.|Footsteps circled the village tonight but did not come in.
t|Trẻ con mơ cùng một giấc: một người đứng giữa đồng, tay cầm đèn. Ngươi ra đúng chỗ đó xem.|All the children dreamed of someone in a field with a lamp. Go to that very spot.|Chiếc đèn có thật! Khắc tên {P}. Dầu trăm năm chưa cạn.|The lamp is real! It bears {P}'s name, and after a hundred years the oil is not spent.

h|Bọn thờ trăng máu nuôi yêu ma ngoài kia làm vật tế. Phá đi, chúng thiếu một con là lễ không thành.|The moon cult raises demons for sacrifice. Break them up. One short, and the rite fails.|Lễ hỏng. Kẻ cầm đầu gào tên mình lên trời: {K}. Đỡ công ta đi hỏi.|The rite failed. The leader screamed a name at the sky: {K}. That saves me asking.
s|Trong vòng đá phải có viên đá mắt. Lấy nó đi thì vòng tế mù. Ngươi tìm giúp ta.|The ring must have an eye-stone. Take it and the ritual goes blind. Find it.|Viên đá này chớp mắt với ta! Để ta úp cái nồi lên.|It blinked at me! Let me put a pot over it.
v|{N} ở {V} vừa đuổi một kẻ lạ hỏi mua đèn của {P}. Ngươi hỏi xem mặt mũi hắn ra sao.|{N} of {V} just chased off a stranger who wanted {P}'s lamp. Ask what they looked like.|Không có bóng dưới trăng. Là {K} rồi. Hắn cũng là người trong gia phả, trăm năm trước.|No shadow in the moonlight. It is {K}, who also appears in those records, a century ago.

d|{K} muốn trăng máu không bao giờ lặn. Đêm nay là đêm cuối, và ngươi là cơ hội cuối.|{K} wants a blood moon that never sets. Tonight is the last night, and you are the last chance.|Trăng trắng lại rồi! Ngươi nhìn kìa! Cả thôn ra đường đứng ngửa cổ như trẻ con.|The moon is white again! Look! The whole village is in the street staring up like children.
d|Chiếc đèn của {P} bùng cháy và chỉ thẳng vào {K}. Đèn đã chọn, phần còn lại nhờ ngươi.|{P}'s lamp flared and pointed at {K}. The lamp has chosen. The rest is up to you.|Trong ánh đèn có hai cái bóng cùng đánh với ngươi. Một cái là {P}.|In the lamplight two shadows fought. One beside you was {P}.
h|{K} trốn sau bầy yêu ma cuối cùng. Dọn sạch chúng thì hắn không còn gì che ánh sáng.|{K} hides behind the last of the pack. Clear it and nothing will shield them from the light.|Trời sáng. Hắn không kịp chạy vào bóng râm.|Dawn came. There was no shade left to run to.

e|Xong việc rồi, {P} hiện ra từ ngọn đèn, mỉm cười. Đưa người ấy về {L} nghỉ nhé. Trăm năm đứng gác là đủ rồi.|The work is done, and {P} has stepped out of the lamp, smiling. Walk with them to {L} to rest. A hundred years on watch is enough.|Đèn tự tắt lúc hai người tới nơi à? Đêm đó bọn trẻ mơ thấy người ấy vẫy tay.|The lamp went out when you arrived? That night the children dreamed of someone waving.
v|Nhờ ngươi báo {N} ở {V} ghi thêm một dòng vào gia phả: "{P} đã về".|Ask {N} of {V} to add a line to the records: "{P} came home."|{N} ghi thêm cả tên ngươi. Trăm năm sau sẽ có người đọc được.|{N} wrote your name too. Someone will read it a hundred years from now.
`),
  theme('Món Nợ Của Hồ Ly', "The Fox's Debt", `
v|Có một cô nương xinh đẹp trả tiền trọ cho ta bằng lá khô. {N} ở {V} cũng gặp chuyện y như vậy, hỏi thử xem.|A lovely stranger paid for her room with dry leaves. The same happened to {N} in {V}. Ask.|Nàng xưng là {P}, để lại lá mà ba hôm sau lá hóa bạc thật. Hồ ly biết giữ chữ tín!|She calls herself {P}. Three days later the leaves turned to real silver. An honest fox!
t|Có dấu chân cáo quanh giếng, đi hai chân. Ngươi lần theo xem nàng ở đâu.|There are fox prints round the well, walking on two feet. See where they lead.|Một ổ lá gọn gàng, một chiếc lược, một tờ giấy: "Nợ thôn này một mạng".|A tidy bed of leaves, a comb and a note: "I owe this village a life."
h|Yêu ma đuổi theo ai đó suốt đêm qua, mà ta nghe tiếng cáo kêu. Giúp nàng một tay đi.|Demons chased someone all night and I heard a fox cry. Give her a hand.|Sáng nay trước cửa có ba con gà. Gà nhà ta. Nàng trả lại đấy.|Three chickens at my door this morning. My own chickens. She gave them back.

r|Hồ ly tu tiên phải lạy trăng ở {L}. Ngươi tới đó, đừng cầm vũ khí, nghe nàng nói xem.|Foxes who seek the Way bow to the moon at {L}. Go unarmed and hear what she says.|Ông nội ta từng gỡ bẫy cho nàng? Sáu mươi năm trước? Thảo nào nàng nhìn ta như nhìn cháu.|My grandfather freed her from a trap, sixty years ago? No wonder she looks at me like a grandchild.
g|{P} bị thương mà không chịu nói. Hồ ly ăn yêu đan thì lành. Ngươi kiếm, ta giả vờ bỏ quên ngoài hiên.|{P} is hurt and will not admit it. Cores heal foxes. You find them, I will "forget" them on the porch.|Hết sạch, lại còn để lại một cành hoa. Hoa tháng này làm gì có.|All gone, and a flower in their place, one that does not bloom this month.
s|Nàng làm rơi viên hồ châu, thiếu nó là không giữ được hình người. Tìm nhanh giúp ta.|She lost her fox pearl. Without it she cannot keep human shape. Find it quickly.|Viên châu ấm như trứng mới đẻ. Nàng ôm nó khóc, đuôi lộ ra mà không hay.|Warm as a fresh egg. She wept over it and did not notice her tail was showing.

v|Có đạo sĩ đi khắp vùng hỏi về cáo trắng. {N} ở {V} vừa cho hắn trọ. Hỏi xem hắn tên gì.|A priest is asking everywhere about a white fox. {N} of {V} gave them a bed. Ask the name.|{K}. Hắn không trừ yêu, hắn bán da. {N} đã chỉ cho hắn sai đường.|{K}. No exorcist but a seller of furs. {N} sent them the wrong way.
s|{K} đặt bẫy bùa quanh đây. Ngươi tìm mà gỡ, {P} đi đêm không thấy được bùa.|{K} has set charm traps around here. Find and undo them. {P} cannot see charms at night.|Mười hai lá bùa! Chữ viết sai cả ba chỗ. Hắn còn chẳng phải đạo sĩ thật.|Twelve charms, misspelled in three places! Not even a real priest.
p|{K} thả yêu ma đi đánh hơi, thứ hắn gọi là "chó săn". Dẹp chúng cho {P} ngủ yên một đêm.|{K} released demons to track her and calls them hounds. Clear them so {P} can sleep one night.|Nàng ngủ trên mái nhà ta, cuộn tròn. Ta vờ như không biết.|She slept curled up on my roof. I pretended not to know.

d|{K} bắt được {P} rồi! Hắn đang mài dao ngoài kia. Ông nội ta gỡ bẫy một lần, lần này tới lượt ngươi.|{K} caught {P} and is sharpening a knife! My grandfather opened a trap once. This time it is you.|Nàng chạy thẳng vào lòng ta, vẫn trong hình cáo. Nhẹ như một nắm bông.|She ran straight into my arms, still a fox, light as a handful of cotton.
d|{K} mời ta chia đôi tiền da cáo. Ta nhận lời, hẹn hắn ở chỗ vắng. Ngươi tới thay ta.|{K} offered me half the price of the fur. I agreed and named a lonely place. Go instead of me.|Ta sẽ tặng hắn một nắm lá khô. Xem như trả tiền công.|I shall send them a handful of dry leaves for their trouble.
g|{P} phải đủ sức mới tự tay đòi nợ {K}. Thêm ít yêu đan nữa thôi, ta thấy mắt nàng sáng rồi.|{P} needs strength to settle with {K} herself. A few more cores. Her eyes are bright already.|Nàng tặng {K} một giấc mơ: hắn là con cáo, còn nàng cầm bẫy. Hắn bỏ nghề rồi.|She gave {K} a dream: they were the fox and she held the trap. They have quit the trade.

e|{P} nói nợ đã trả xong, nàng phải đi. Nàng muốn đốt chiếc lược ở {L} để cắt duyên trần. Ngươi tiễn nàng một đoạn.|{P} says the debt is paid and she must go. She wants to burn her comb at {L} to cut her earthly ties. Please see her there.|Lược cháy mà không ra tro. Ta nghĩ có duyên không cắt được đâu.|It burned and left no ash. I think some ties cannot be cut.
v|{P} đi rồi, để lại hai gói bạc: một cho ta, một cho {N} ở {V}. Nhờ ngươi đưa giúp.|{P} left two packets of silver, one for me and one for {N} of {V}. Would you deliver it?|Ba hôm nữa ta sẽ mở ra xem. Nếu là lá khô thì ta càng nhớ nàng hơn.|I will open mine in three days. If it is leaves I shall only miss her more.
`),
  theme('Ngọn Đèn Hải Đăng', 'The Mountain Beacon', `
s|Ngọn đèn trên núi dẫn đường cho lữ khách trăm năm nay, giờ tắt rồi. Ngươi lên xem giúp.|The beacon on the hill has guided travellers for a century. It has gone out. Would you look?|Dầu còn đầy, bấc còn mới. Người giữ đèn {P} thì không thấy đâu.|The oil is full and the wick is new. But the keeper, {P}, is nowhere.
v|Đèn tắt thì {V} là nơi thấy đầu tiên. Hỏi {N} xem nó tắt lúc nào.|{V} would be the first to see the beacon fail. Ask {N} when it happened.|Tắt đúng nửa đêm, rồi có ánh sáng xanh cháy thay một lúc. Lửa xanh không phải lửa của người.|At midnight exactly, and then a green light burned for a while. Green is no human fire.
p|Đèn tắt, yêu ma chiếm luôn đường lên. Ngươi mở đường thì ta mới leo lên châm lại được.|With the light out, demons took the path. Open it so I can climb up and relight it.|Ta châm được rồi, mà vừa quay lưng nó lại tắt. Có ai thổi.|I lit it, turned my back, and it went out. Someone blew.

g|Dầu thường không cháy được trên đó nữa. Trộn yêu đan thử xem. Ngươi kiếm giúp vài viên.|Ordinary oil no longer burns up there. Let us mix in demon cores. Bring me a few.|Cháy! Cháy màu tím, xấu một chút nhưng lữ khách thấy đường là được.|It burns! Purple and rather ugly, but travellers can see.
s|{P} có sổ trực đêm, giấu ở chỗ ngồi hóng gió. Ta nghĩ là quanh đây.|{P} kept a night log hidden at a favourite resting place. Around here, I think.|"Đêm thứ ba, có kẻ gọi tên ta từ trong sương. Giọng giống vợ ta." Vợ {P} mất lâu rồi.|"Third night. Someone calls my name from the mist in my wife's voice." {P}'s wife is long dead.
r|Đèn này xưa rước lửa từ {L}. Lửa gốc còn thì đèn còn. Ngươi tới xem ngọn lửa ấy giúp ta.|The beacon's first flame came from {L}. While that fire lives the beacon can. Go and see.|Lửa gốc vẫn cháy, chỉ nhỏ như hạt gạo. Vậy còn cứu được!|It still burns, small as a grain of rice. Then there is hope!

v|Kẻ giả giọng người chết trong sương, {N} ở {V} từng gặp và thoát được. Hỏi cách đi.|{N} of {V} once met the thing that speaks with dead voices, and escaped. Ask how.|"Hỏi nó món nó ghét ăn." Nó không biết trả lời. Tên thật của nó là {K}.|"Ask it which dish it hates." It cannot answer. Its true name is {K}.
h|Trong sương có cả bầy, mỗi con một giọng. Đừng nghe, cứ đánh. Ta tin tay ngươi hơn tai ta.|There is a whole pack in the mist, each with a voice. Do not listen, just strike.|Đêm nay im. Ta nằm nhớ giọng mẹ ta, giọng thật ấy.|Quiet tonight. I lay remembering my mother's voice, the real one.
t|Sương tan một chút, lộ ra dấu chân đi thành vòng tròn. {P} đang lạc trong đó. Tìm giúp ta.|The mist thinned and showed footprints going in circles. {P} is lost in there. Please search.|Còn sống! Cứ ôm cây đèn lồng tắt mà nói chuyện với vợ. Ta đưa người ấy về sưởi đã.|Alive! Holding a dead lantern and talking to his wife. Let me warm him first.

d|{K} đang tới lấy ngọn lửa gốc. Lửa ấy tắt thì sương sẽ nuốt cả con đường này. Đi đi!|{K} is coming for the first flame. If it dies, mist will swallow the whole road. Go!|Sương tan. Lần đầu sau nhiều năm ta nhìn thấy đỉnh núi vào ban đêm.|The mist is gone. For the first time in years I can see the summit by night.
d|{K} vừa gọi ta bằng giọng của ngươi. Nó hỏi ta có mở cửa không. Ngươi thật thì đi xử nó đi.|{K} just called me in your voice and asked me to open the door. If you are the real one, go and deal with it.|Để chắc ăn: ngươi ghét món gì? ... Được rồi, đúng là ngươi.|To be certain: which dish do you hate? ... All right, it is you.
g|Muốn lửa gốc bùng lại phải cho nó ăn yêu đan. Lửa đủ lớn thì {K} tự tan. Giúp ta.|Feed the first flame with cores. Once it is large enough {K} will melt away. Help me.|Lửa cao bằng cái cột! {K} kêu bằng cả trăm giọng rồi im hẳn.|A flame tall as a pillar! {K} cried out in a hundred voices, then fell silent.

e|{P} khỏe rồi, lại lên giữ đèn. Người ấy muốn tự tay đem một ngọn lửa mới về lại {L}, phòng khi sau này. Ngươi đi cùng nhé.|{P} is well and back at the beacon, and wants to carry a new flame to {L}, just in case. Please go along.|Đêm nay có ba đoàn lữ khách qua núi. Không ai lạc cả.|Three parties crossed the hills tonight and nobody was lost.
v|Đèn sáng rồi. Ngươi nói với {N} ở {V}: cứ thấy đèn chớp hai lần là {P} chào.|The beacon is lit. Tell {N} in {V}: two flashes means {P} says hello.|{V} chớp đèn đáp lại! {P} cười suốt đêm, chớp tới hết cả dầu.|{V} flashed back! {P} laughed all night and used up the oil answering.
`),
  theme('Kẻ Giả Danh Ngươi', 'The Impostor', `
v|Hôm qua ngươi ăn ở quán {V} rồi quỵt tiền? Ta không tin. Ngươi hỏi {N} cho rõ đi.|You ate at {V} yesterday and ran without paying? I do not believe it. Ask {N}.|"Giống y hệt, chỉ có đôi mắt là lạnh." Vậy là có kẻ mang mặt ngươi.|"Identical, only the eyes were cold." Then someone is wearing your face.
s|Có người thấy ngươi đào thứ gì ngoài đồng lúc nửa đêm. Mà nửa đêm ngươi ở đâu? Ra xem đi.|Someone saw you digging in the fields at midnight. Where were you at midnight? Go and look.|Một hình nhân bằng cỏ mặc áo giống ngươi. Thủ thuật này độc lắm.|A straw doll dressed like you. This is wicked craft.
h|Yêu ma vừa rồi gọi ngươi là "chủ nhân". Ta không nghe lầm đâu. Dẹp chúng đi rồi ta tính.|The demons just called you "master". I heard it. Clear them out and then we will talk.|Trước khi chết có con hỏi: "Sao người đánh chúng tôi?". Nó thật lòng tin là ngươi.|One asked as it died: "Why do you strike us?" It truly believed you were its lord.

r|Ở {L} có tấm gương đá soi được thật giả. Ngươi soi thử đi, rồi kể ta nghe.|A stone mirror at {L} tells true from false. Look into it and tell me.|Trong gương ngươi có hai cái bóng? Vậy kẻ kia đã lấy mất một.|Two shadows in the mirror? Then the other one has stolen from you.
s|Kẻ giả danh để lại thư hẹn ở ngoài đồng, viết bằng chữ của ngươi. Ngươi đọc thử xem.|The impostor left a letter out there in your own handwriting. Go and read it.|"Ta làm ngươi còn giỏi hơn ngươi." Hỗn láo! Chữ lại còn đẹp hơn.|"I am better at being you than you are." The cheek! And neater handwriting too.
g|Muốn phá phép mượn mặt phải uống trà yêu đan. Đắng lắm. Kiếm đủ, ta pha cho cả thôn uống.|Core tea breaks a borrowed face. It is very bitter. Bring enough and the whole village will drink.|Uống xong ai cũng nhăn mặt, nhưng giờ nhìn là biết ngay ngươi thật hay giả.|Everyone pulled a face, but now we can tell the real you at a glance.

v|{P}, người vẽ mặt, từng ở {V}. {N} biết {P} bán khuôn mặt của ngươi cho ai.|{P} the face-painter once lived in {V}. {N} knows who bought your face.|Bán cho {K}. {P} hối hận lắm, muốn gặp để tạ lỗi với ngươi.|Sold to {K}. {P} is full of remorse and wants to apologise to you.
h|{K} đang dẫn yêu ma đi cướp dưới tên ngươi. Đánh tan chúng ngay trước mắt dân làng, tiếng đồn sẽ đổi.|{K} leads demon raids in your name. Break them in plain sight and the rumours will turn.|Bọn trẻ đang chơi trò "người thật đánh người giả". Đứa nào cũng đòi làm ngươi.|The children play "real one against false one". They all want to be you.
s|{P} đánh rơi cây bút vẽ mặt. Có nó thì gỡ được lớp mặt của {K}. Tìm giúp.|{P} lost the brush that paints faces. With it {K}'s mask can be wiped off. Find it.|Đúng cây bút này. Đầu bút còn dính màu mắt của ngươi.|This is the one. Your eye colour is still on the tip.

d|{K} đứng giữa đồng, mang mặt ngươi, chờ ngươi tới. Chỉ một trong hai được trở về thôi.|{K} waits in the fields, wearing your face. Only one of you comes back.|Khoan, đứng yên đó... Ngươi ghét trà đắng phải không? Tốt. Mừng ngươi trở về.|Wait, stand still... You hate bitter tea, yes? Good. Welcome back.
d|{K} vừa vào thôn, chào ta bằng giọng của ngươi, quên mất là ngươi chẳng bao giờ chào. Hắn vừa ra lối kia!|{K} just greeted me in your voice, forgetting that you never greet anyone. They went that way!|Dưới lớp mặt đó là gì? Không có gì à? Thật đáng thương.|And what was under the face? Nothing? How sad.
h|{K} chia mặt ngươi cho cả bầy yêu ma! Ngươi phải đánh chính mình cả chục lần rồi. Cố lên.|{K} gave your face to the whole pack! You must fight yourself a dozen times over. Courage.|Cả đống mặt rơi như lá. {K} hết mặt để đeo, bỏ trốn không dám nhìn ai.|Faces fell like leaves. {K} has none left to wear and fled, ashamed to be seen.

r|Khuôn mặt lấy lại được rồi, còn cái bóng bị trộm? Ngươi tới {L} gọi nó về đi.|You have your face back, but what of the stolen shadow? Call it home at {L}.|Nắng chiều này bóng ngươi dài hơn mọi khi. Chắc nó nhớ ngươi.|Your shadow is longer than usual this evening. It must have missed you.
v|Nợ ở quán {V} kẻ kia ăn, {P} xin trả. Ngươi đem tiền tới cho {N}, tiện để người ta xin lỗi ngươi.|{P} wants to pay what the impostor ate in {V}. Take it to {N} and let them apologise to you.|{N} mời ngươi ăn miễn phí cả tháng. Kẻ giả kia hóa ra cũng được việc.|{N} offers you free meals for a month. The impostor turned out useful after all.
`),
];

export const CHAPTERS_PER_STORY = 5;

/** Names are kept together with their English form, so both languages tell the same story. */
export const VILLAIN_NAMES: readonly L10n[] = [
  { vi: 'Hắc Diện Lão Ma', en: 'Old Blackface' },
  { vi: 'Huyết Trảo Vô Thường', en: 'Bloodclaw' },
  { vi: 'Cửu U Tán Nhân', en: 'the Nether Hermit' },
  { vi: 'Độc Nhãn Quỷ', en: 'the One-Eyed Ghoul' },
  { vi: 'Thiết Cốt Đầu Đà', en: 'the Ironbone Friar' },
  { vi: 'Bạch Phát Yêu Cơ', en: 'the Whitehaired Witch' },
  { vi: 'Đoạn Hồn Khách', en: 'the Soulcutter' },
  { vi: 'Hôi Y Ma Đạo', en: 'the Grey Robe' },
  { vi: 'Tam Thủ Tà Quân', en: 'the Three-Handed Lord' },
  { vi: 'Vô Ảnh Đạo Tặc', en: 'the Shadowless Thief' },
  { vi: 'Quỷ Thư Sinh', en: 'the Ghost Scholar' },
  { vi: 'Xích Mục Lang Vương', en: 'the Redeyed Wolf King' },
  { vi: 'Âm Sơn Bà Bà', en: 'Granny Gloomhill' },
  { vi: 'Thất Tuyệt Công Tử', en: 'the Seven-Ruin Prince' },
  { vi: 'Táng Kiếm Nhân', en: 'the Sword Burier' },
  { vi: 'Khô Lâu Tướng', en: 'the Skull General' },
  { vi: 'Lưu Sa Quỷ Thủ', en: 'Quicksand Hand' },
  { vi: 'Ngân Xà Phu Nhân', en: 'Lady Silversnake' },
  { vi: 'Mộng Yểm Chân Quân', en: 'the Nightmare Adept' },
  { vi: 'Cuồng Đao Hàn Tam', en: 'Mad Blade Han' },
  { vi: 'Phệ Tâm Đồng Tử', en: 'the Hearteater Child' },
  { vi: 'Ảo Hoa Ma Nữ', en: 'the Phantom Blossom' },
  { vi: 'Thiên Tàn Cước', en: 'the Broken Heel' },
  { vi: 'Hủ Cốt Thượng Nhân', en: 'the Bonerot Sage' },
];

export const FAMILY_NAMES: readonly L10n[] = [
  ['Lâm', 'Lin'], ['Trần', 'Chen'], ['Liễu', 'Liu'], ['Triệu', 'Zhao'], ['Mạc', 'Mo'], ['Hàn', 'Han'], ['Tô', 'Su'], ['Bạch', 'Bai'],
  ['Diệp', 'Ye'], ['Cố', 'Gu'], ['Tạ', 'Xie'], ['Lục', 'Lu'], ['Dương', 'Yang'], ['Phương', 'Fang'], ['Tống', 'Song'], ['Kỷ', 'Ji'],
  ['Ôn', 'Wen'], ['Thẩm', 'Shen'], ['Nhạc', 'Yue'], ['Tiêu', 'Xiao'],
].map(([vi, en]) => ({ vi, en }));

export const GIVEN_NAMES: readonly L10n[] = [
  ['An', 'An'], ['Vân', 'Yun'], ['Thạch', 'Shi'], ['Nguyệt', 'Yue'], ['Tùng', 'Song'], ['Hà', 'He'], ['Minh', 'Ming'], ['Tuyết', 'Xue'],
  ['Phong', 'Feng'], ['Lan', 'Lan'], ['Khê', 'Xi'], ['Bình', 'Ping'], ['Thanh', 'Qing'], ['Dao', 'Yao'], ['Sơn', 'Shan'], ['Liên', 'Lian'],
  ['Hạc', 'He'], ['Đồng', 'Tong'], ['Nhạn', 'Yan'], ['Trúc', 'Zhu'], ['Hoài', 'Huai'], ['Tịnh', 'Jing'], ['Kha', 'Ke'],
].map(([vi, en]) => ({ vi, en }));

/** Names heard only in the far zones. */
export const FAR_GIVEN_NAMES: readonly L10n[] = [
  ['Hải', 'Hai'], ['Sa', 'Sha'], ['Tinh', 'Xing'], ['Lộ', 'Lu'], ['Uyên', 'Yuan'], ['Ngọc', 'Yu'], ['Châu', 'Zhu'], ['Thu', 'Qiu'],
  ['Cầm', 'Qin'], ['Viễn', 'Yuan Shan'], ['Chi', 'Zhi'], ['Kỳ', 'Qi'], ['Mặc', 'Mo'], ['Nhiên', 'Ran'], ['Huyền', 'Xuan'], ['Điệp', 'Die'],
  ['Hồng', 'Hong'], ['Vũ', 'Yu Sheng'], ['Lương', 'Liang'], ['Anh', 'Ying'], ['Tử', 'Zi'], ['Khang', 'Kang'], ['Quy', 'Gui'], ['Dung', 'Rong'],
  ['Thiên', 'Tian'], ['Cẩm', 'Jin'], ['Bách', 'Bai'], ['Sương', 'Shuang'], ['Duy', 'Wei'], ['Nghi', 'Yi'], ['Trì', 'Chi'],
].map(([vi, en]) => ({ vi, en }));
