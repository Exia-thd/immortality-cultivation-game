# Phase 1 · Quest System

> Thời lượng: 1–2 tuần · Ưu tiên: **cao nhất**
> Phụ thuộc: không · Chặn: Phase 3 (signature mechanic cần quest để dẫn dắt)

## 1. Mục tiêu

Biến game từ "dungeon runner một chuỗi" thành RPG tu tiên có nhiều quest chạy song song, có NPC giao quest, có lựa chọn rẽ nhánh và có Quest Log.

### Definition of Done

- [x] ≥ 5 quest có thể **active cùng lúc**, mỗi quest có trạng thái riêng
- [x] 5 loại quest: `main`, `side`, `bounty`, `encounter`, `companion`
- [x] Dialogue có **choice rẽ nhánh** ảnh hưởng tới quest/flag
- [x] Quest Log UI mở bằng phím `J` (đổi phím `J` hiện dùng cho basic attack sang chỉ LMB — xem §7)
- [x] Quest tracker bên trái màn hình (góc phải đã có minimap) (tối đa 3 quest được ghim)
- [x] Waypoint marker trên minimap/world map trỏ tới objective đang ghim
- [x] Save/load đầy đủ trạng thái quest (SaveDataV3 + migrate từ V2)
- [x] Chuỗi dungeon cũ (`talk_elder → … → victory`) chạy lại được dưới dạng một quest template — **không mất tính năng**
- [x] ≥ 12 test mới cho quest engine, 46 test cũ vẫn pass (thực tế: 17 test mới)

### Đã làm khác thiết kế (2026-12-26)

- Dữ liệu quest, NPC, hội thoại nằm trong file TypeScript (`src/data/quests`, `src/data/dialogues`) thay vì JSON: sai id hay thiếu trường là lỗi biên dịch. Đồ thị xuất từ editor WPF vẫn nạp được qua `importCSharpDialogueGraph`.
- Chuỗi bí cảnh cũ giữ logic trong `questSystem.ts`, nhưng chỉ nhận sự kiện qua event bus (`dungeonRun.ts`) và bỏ qua mọi sự kiện ngoài bí cảnh. Nó hiện trong tracker cùng các quest khác.
- Ô phím chưa mở bị làm mờ trên hotbar. Sổ nhiệm vụ có nút mở toàn bộ phím cho người đã biết chơi.
- Hero khóa sau quest đồng hành: AnhTu, chỉ áp dụng cho lượt chơi mới. Save cũ giữ đủ 53 hero.

## 2. Hiện trạng cần thay

| Thành phần | Vị trí | Vấn đề |
|---|---|---|
| `QuestState` | [types.ts:466-481](../01-TongMonTruTinh/web-3d-rpg/src/core/types.ts#L466-L481) | 1 object, 6 step cố định, flag boolean |
| `questSystem.ts` | [questSystem.ts](../01-TongMonTruTinh/web-3d-rpg/src/core/questSystem.ts) | 4 hàm `onTalkToElder / onEnemyDefeated / onKeyCollected / onGateUnlocked` hard-code |
| Gọi từ gameApp | `gameApp.ts` dòng 1116, 1363, 2300, 4028, 4507, 4742 | Gọi trực tiếp, không qua event |
| Dialogue | `openElderDialog()` [gameApp.ts:2298](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L2298) | Modal cố định: đột phá / mua đan / đổi class — không có hội thoại |
| Open zone | [gameApp.ts:1116](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L1116), [hudManager.ts:1065](../01-TongMonTruTinh/web-3d-rpg/src/ui/hudManager.ts#L1065) | Ô nhiệm vụ chỉ hiện gợi ý tĩnh; quest dungeon vẫn chạy ngầm và bắn toast sai (B4, B5 trong inventory). Phase 1 thay bằng quest thật của zone |

## 3. Kiến trúc mới

Port mô hình dữ liệu từ `04-EventGraphDialogueEngine/src/EventGraph.Engine/Models/GraphModels.cs` sang TypeScript. Không dùng trực tiếp được vì engine kia là C#/.NET, nhưng **giữ nguyên schema JSON** để sau này WPF Visual Node Editor có thể xuất file quest/dialogue cho web game.

```
src/core/quest/
  questTypes.ts         // Quest, Objective, Reward, QuestStatus, QuestEvent
  questEngine.ts        // pure logic: start/advance/complete/fail, không import Three.js
  questConditions.ts    // đánh giá ConditionRule trên flags/numbers/quests/player
  dialogueTypes.ts      // port DialogueNode, DialogueChoice, StateAction
  dialogueRunner.ts     // port DialogueRunner.cs
  questRegistry.ts      // load quest data, lookup theo id
src/data/quests/
  sanctuary.main.json
  sanctuary.side.json
  dungeon.template.json // chuỗi 6 bước cũ
src/data/dialogues/
  elder_thanh_van.json
  ...
src/game/
  questOrchestrator.ts  // nối engine với gameApp qua event bus
src/ui/
  questLogPanel.ts
  questTracker.ts
```

### 3.1 Kiểu dữ liệu

```ts
export type QuestType = 'main' | 'side' | 'bounty' | 'encounter' | 'companion';
export type QuestStatus = 'not_started' | 'active' | 'completed' | 'failed';

export type ObjectiveKind =
  | { kind: 'kill'; enemyKind?: EnemyKind; archetypeName?: string; zoneId?: OpenWorldRegionId; count: number }
  | { kind: 'talk'; npcId: string }
  | { kind: 'collect'; itemId: string; count: number }
  | { kind: 'reach'; zoneId: OpenWorldRegionId; x: number; z: number; radius: number }
  | { kind: 'interact'; targetId: string }          // rương, cổng, bia đá
  | { kind: 'realm'; minRealm: RealmIndex }        // đạt cảnh giới
  | { kind: 'flag'; key: string };                 // điều kiện tùy ý

export interface QuestObjective {
  id: string;
  textKey: string;              // i18n key
  spec: ObjectiveKind;
  optional?: boolean;
  hidden?: boolean;             // chỉ hiện khi objective trước xong
}

export interface QuestReward {
  xp?: number;
  spiritStones?: number;
  pills?: number;
  items?: Array<{ itemId: string; count: number }>;
  unlockHero?: HeroClassId;
  unlockOutfit?: string;
  setFlags?: string[];
  startQuest?: string;          // chain quest
}

export interface QuestDef {
  id: string;
  type: QuestType;
  titleKey: string;
  summaryKey: string;
  giverNpcId?: string;
  zoneId?: OpenWorldRegionId;
  recommendedRealm?: RealmIndex;
  prerequisites: ConditionRule[];
  objectives: QuestObjective[];  // chạy tuần tự theo mảng
  rewards: QuestReward;
  failConditions?: ConditionRule[];
  timeLimitSeconds?: number;     // encounter có hạn
  repeatable?: { cooldownSeconds: number };  // bounty
}

export interface QuestRuntime {
  questId: string;
  status: QuestStatus;
  objectiveIndex: number;
  progress: Record<string, number>;   // objectiveId -> count
  startedAt: number;                  // playTimeSeconds
  completedAt?: number;
  pinned: boolean;
}

export interface QuestJournal {
  quests: Record<string, QuestRuntime>;
  flags: string[];
  numbers: Record<string, number>;
  lastBountyCompletion: Record<string, number>;
}
```

### 3.2 Event bus (chuẩn bị luôn cho Phase 2)

```ts
export type GameEvent =
  | { type: 'enemy:defeated'; enemyKind: EnemyKind; archetypeName: string; isBoss: boolean; zoneId: string }
  | { type: 'npc:talked'; npcId: string }
  | { type: 'item:collected'; itemId: string; count: number }
  | { type: 'interact'; targetId: string }
  | { type: 'zone:entered'; zoneId: string }
  | { type: 'player:moved'; zoneId: string; x: number; z: number }  // throttle 4 Hz
  | { type: 'realm:reached'; realmIndex: RealmIndex }
  | { type: 'flag:set'; key: string };
```

`questEngine.handleEvent(journal, event, defs) → QuestUpdate[]` là hàm thuần, trả về danh sách thay đổi (objective tiến, quest hoàn thành, reward cần phát). `QuestOrchestrator` nhận kết quả rồi gọi HUD/toast/reward. Nhờ vậy engine test được headless giống `core.test.ts` hiện tại.

### 3.3 Dialogue

Port 1:1 các node type từ C#: `Start / Speech / Choice / ConditionBranch / EventAction / End`, và action `SetFlag / ClearFlag / SetNumber / AddNumber / StartQuest / CompleteQuest / FailQuest`.

Thêm 3 action riêng cho game:

| Action | Ý nghĩa |
|---|---|
| `OpenShop` | mở modal mua đan hiện có (`handleBuyPill`) |
| `OpenBreakthrough` | mở flow đột phá (`handleBreakthrough`) |
| `GiveReward` | phát reward không qua quest |

Modal Trưởng Lão hiện tại trở thành **một dialogue graph** có choice "Đột phá / Mua đan / Đổi hero / Hỏi chuyện" → giữ nguyên chức năng cũ.

## 4. NPC mới

Thêm field `npcs: NpcPlacementSpec[]` vào `OpenZoneBlueprint` (song song với `elders`, không phá elders). Dùng lại model hero có sẵn (53 model) cho NPC — không cần asset mới.

| NPC id | Vai trò | Zone | Model gợi ý | Chức năng |
|---|---|---|---|---|
| `elder_thanh_van` | Trưởng Lão (cũ) | sanctuary | giữ nguyên | main quest + đột phá + shop |
| `smith_lao_thiet` | Thợ rèn | sanctuary | model nam có sẵn | side quest thu quặng, sau này mở crafting (Phase 3) |
| `herbalist_tieu_lan` | Dược sư | sanctuary | `VrmElderFemale` | side quest hái linh thảo, bán đan |
| `bounty_board` | Bảng truy nã (vật thể) | mọi zone | `ArchBanner` | bounty repeatable |
| `wounded_cultivator` | Tu sĩ bị thương | ngẫu nhiên | model Hanfu | encounter có choice |
| `disciple_ming` | Tiểu đệ tử | sanctuary | model JK | companion quest → mở hero |

Tương tác: tái dùng cơ chế `tryInteract()` [gameApp.ts:4435](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L4435) — thêm NPC vào danh sách candidate theo khoảng cách, hiện prompt `[E] Nói chuyện`. NPC có quest khả dụng hiện icon `!` vàng trên đầu, đang chờ trả quest hiện `?`.

## 5. Item tối thiểu

Quest `collect` cần item. Phase 1 chỉ làm **inventory dạng đếm** (không có slot, không trang bị):

```ts
interface InventoryState { items: Record<string, number> }
```

Item ban đầu: `linh_thao` (linh thảo), `thiet_khoang` (quặng sắt), `yeu_dan_ha` (yêu đan hạ phẩm), `huyet_tinh` (huyết tinh), `bia_da_manh` (mảnh bia đá).

Nguồn: drop từ quái (bảng drop theo `EnemyKind`), node thu thập trên map (InstancedMesh hoa phát sáng, tái dùng `instancedFlora.ts`), rương.

## 6. 5 quest mẫu ở Thanh Vân Sơn Môn

### Q1 · Main — "Nhập Môn Thanh Vân"

| Bước | Objective | Ghi chú |
|---|---|---|
| 1 | Nói chuyện Trưởng Lão | dialogue giới thiệu tông môn, 2 choice tính cách (khiêm tốn / kiêu ngạo) set flag |
| 2 | Hạ 5 Goblin quanh sơn môn | dạy combo LMB |
| 3 | Dùng skill 1 trúng ≥ 3 quái | dạy skill (event mới `skill:hit`) |
| 4 | Thu 3 Yêu Đan Hạ Phẩm | dạy loot |
| 5 | Đột phá Trúc Cơ | dạy breakthrough + Tribulation trial có sẵn trong `xianxiaBreakthrough.ts` |
| Reward | 300 XP, 50 linh thạch, mở quest Q1-2 "Thử Luyện Bí Cảnh" (chính là chuỗi dungeon cũ) |

→ Đây cũng là **tutorial**, mở dần phím (xem §7).

### Q2 · Side — "Linh Thảo Cho Dược Sư"

- Giver: `herbalist_tieu_lan`
- Thu 10 `linh_thao` ở bờ sông phía Đông, có 2 Archer canh
- Reward: 3 đan dược + giảm giá shop 10% (flag `herbalist_discount`)

### Q3 · Bounty — "Truy Nã Hộ Pháp Thử Luyện"

- Giver: `bounty_board`
- Hạ mini-boss `Sơn Môn Hộ Pháp Thử Luyện` (đã có trong `OPEN_WORLD_REGIONS.sanctuary.miniBossName`)
- Repeatable, cooldown 20 phút playtime
- Reward: linh thạch × rewardMult của độ khó

### Q4 · Encounter — "Tu Sĩ Gặp Nạn"

- Spawn ngẫu nhiên 1 lần khi player ở cách sơn môn > 200 m, xác suất 15%/phút
- Dialogue choice:
  - **Cứu**: tặng 1 đan → nhận flag `karma_good`, tu sĩ tặng bản đồ chỉ rương ẩn (objective `reach`)
  - **Cướp**: nhận 80 linh thạch ngay, flag `karma_evil`, spawn 3 quái truy sát
  - **Bỏ đi**: không có gì
- Time limit 120 s — hết giờ quest fail
- Flag karma dùng lại ở Phase 3 (NPC phản ứng khác nhau)

### Q5 · Companion — "Tiểu Sư Muội Lạc Đường"

- Giver: `disciple_ming`
- Hộ tống NPC từ sơn môn tới Tàng Kinh Cổ Các (plateau `sanctuary-p4`). NPC đi theo player, quái tấn công NPC
- Fail nếu NPC chết
- Reward: **mở khóa 1 hero** trong 53 (ví dụ `AnhTu`) — biến việc mở hero thành phần thưởng thay vì có sẵn hết
- Lưu ý: hiện cả 53 hero đều chọn được ngay. Cơ chế khóa chỉ áp cho **save mới**; save cũ khi migrate giữ mở toàn bộ, không người chơi nào mất hero đang có

## 7. Onboarding: mở phím dần

Hiện mọi phím mở ngay. Đề xuất gắn với quest Q1:

| Mốc | Mở |
|---|---|
| Bắt đầu | WASD, LMB, Shift (né), E, Space |
| Q1 bước 3 | 1, 2, 3 (skill) |
| Q1 bước 5 | 4 (ultimate), R (biến đao) |
| Hoàn thành Q1 | F (parry), V (lock-on), G (ngự phong) |
| Hoàn thành Q5 | F1–F4, Z (đổi đội hình) |

Người chơi cũ (save V2 có `level ≥ 3`) → mở hết ngay khi migrate.

Phím `J` hiện là basic attack song song với LMB ([gameApp.ts:759](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L759)) → chuyển `J` thành Quest Log; basic attack giữ trên LMB.

## 8. UI

### Quest Tracker (luôn hiện, góc phải dưới minimap)

```
◆ Nhập Môn Thanh Vân              [Main]
  Hạ Goblin quanh sơn môn       3 / 5
◇ Linh Thảo Cho Dược Sư           [Side]
  Thu Linh Thảo                 4 / 10
```

### Quest Log (phím J, modal)

- Tab: Đang làm · Hoàn thành · Thất bại
- Lọc theo loại
- Chi tiết: mô tả, giver, objective list (đã xong gạch ngang), reward preview
- Nút Ghim / Bỏ ghim (tối đa 3)

### Marker

- Minimap: chấm vàng cho objective ghim (tái dùng hệ vẽ minimap trong `worldMapRenderer.ts`)
- World: cột sáng mảnh tại vị trí `reach`/`talk` khi cách < 150 m

UI dựng bằng **DOM API (`createElement` + `textContent`)**, không dùng `innerHTML` cho text động — tránh lặp lại vấn đề ở `hudManager.ts`.

## 9. Save migration

```ts
export interface SaveDataV3 extends Omit<SaveDataV2, 'version' | 'quest'> {
  version: 3;
  journal: QuestJournal;
  inventory: InventoryState;
  unlockedInputs: string[];
  legacyQuest?: QuestState;   // giữ trạng thái dungeon đang dở
}
```

`migrateV2toV3`:
1. `legacyQuest = v2.quest`
2. Nếu `player.level ≥ 3` → đánh dấu Q1 completed, mở hết phím
3. Inventory rỗng, journal rỗng còn lại

Thêm test migrate tương tự test V1→V2 hiện có ([core.test.ts:1322](../01-TongMonTruTinh/web-3d-rpg/tests/core.test.ts#L1322)).

## 10. Chuỗi dungeon cũ → quest template

Không xóa `questSystem.ts` ngay. Bọc lại:

- `dungeon.template.json` mô tả 5 objective tương ứng 5 step cũ, `corridorTarget` lấy từ blueprint
- Mỗi lần vào dungeon map → `startQuest('dungeon_run', { mapId })` với tham số
- Khi template chạy đúng và test pass → xóa `questSystem.ts` + `QuestStepId`

## 11. Task breakdown

| # | Task | Ước lượng | File |
|---|---|---|---|
| 1.1 | Port types + dialogue model từ C# | 0.5 ngày | `core/quest/*Types.ts` |
| 1.2 | `questEngine` + `questConditions` + test | 1.5 ngày | `core/quest/questEngine.ts` |
| 1.3 | `dialogueRunner` + test | 1 ngày | `core/quest/dialogueRunner.ts` |
| 1.4 | Event bus + `QuestOrchestrator`, thay 6 lời gọi trực tiếp trong gameApp | 1 ngày | `game/questOrchestrator.ts` |
| 1.5 | Inventory đếm + drop table | 0.5 ngày | `core/inventory.ts` |
| 1.6 | NPC placement + interact + icon `!`/`?` | 1 ngày | `openWorldGenerator.ts`, `openWorldBuilder.ts` |
| 1.7 | Dialogue modal UI | 1 ngày | `ui/dialoguePanel.ts` |
| 1.8 | Quest Tracker + Quest Log + marker | 1.5 ngày | `ui/questTracker.ts`, `ui/questLogPanel.ts` |
| 1.9 | Viết data 5 quest + 6 dialogue | 1 ngày | `data/quests`, `data/dialogues` |
| 1.10 | Save V3 + migrate + test | 0.5 ngày | `core/saveSystem.ts` |
| 1.11 | Input gating theo quest | 0.5 ngày | `bindInput()` |
| 1.12 | Dungeon template + xóa questSystem cũ | 0.5 ngày | — |
| 1.13 | Playtest + fix | 1 ngày | — |
| | **Tổng** | **~11.5 ngày** | |

## 12. Test cần thêm

1. Start quest khi prerequisite chưa đạt → từ chối
2. Kill event chỉ tăng objective đúng `enemyKind` / `zoneId`
3. Hai quest cùng nghe `kill goblin` → cả hai tăng
4. Objective tuần tự: event cho objective sau không tính khi objective trước chưa xong
5. Hoàn thành → reward phát đúng 1 lần
6. Chain `startQuest` trong reward
7. Time limit hết → fail
8. Bounty cooldown
9. Dialogue `ConditionBranch` theo flag
10. Dialogue choice ẩn khi condition sai
11. Migrate V2 → V3 giữ legacy quest
12. Dungeon template tái hiện đủ 6 step như test [core.test.ts:275](../01-TongMonTruTinh/web-3d-rpg/tests/core.test.ts#L275)

## 13. Rủi ro

| Rủi ro | Giảm thiểu |
|---|---|
| gameApp quá lớn, chèn orchestrator dễ gãy | Chỉ thay đúng 6 chỗ gọi quest; logic mới nằm ngoài gameApp |
| NPC thêm collider chặn đường | Thêm NPC vào `clearPoints` trong `buildOpenZone` |
| Data JSON sai id → crash runtime | `questRegistry` validate lúc load, test load toàn bộ file data |
| Người chơi cũ bị khóa phím | Migrate mở hết phím khi `level ≥ 3` |
