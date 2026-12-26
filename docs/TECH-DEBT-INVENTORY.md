# Tech Debt Inventory

> Kiểm tra ngày 2026-12-20 trên `01-TongMonTruTinh/web-3d-rpg`.
> `npx tsc --noEmit`: **sạch** · `npx vitest run`: **46/46 pass** (2.7 s).
> Nghĩa là lỗi người chơi gặp chủ yếu là lỗi **runtime / gameplay / thiết kế**, không phải lỗi biên dịch — và test hiện tại chưa phủ tới chúng.

Severity: 🔴 cao (sửa sớm) · 🟠 trung bình (sửa trong phase liên quan) · 🟡 thấp

## 1. Lỗi đã xác nhận

| # | Sev | Lỗi | Vị trí | Chi tiết | Sửa ở |
|---|---|---|---|---|---|
| B1 | 🔴 | ✅ Đã sửa — **XSS qua file save import** | [saveSystem.ts](../01-TongMonTruTinh/web-3d-rpg/src/core/saveSystem.ts), [skillForge.ts](../01-TongMonTruTinh/web-3d-rpg/src/core/skillForge.ts) → [hudManager.ts](../01-TongMonTruTinh/web-3d-rpg/src/ui/hudManager.ts) | Đã thêm `sanitizePlayerState`, `sanitizeQuestState`, `sanitizePartyMemberState` (whitelist, không spread), siết `cloneSkillForgeState` (whitelist element/scroll/hero/VFX, lọc text & màu hex), đổi render danh sách ô lưu & tooltip bản đồ sang DOM + `textContent`, và escape/validate màu ở các chỗ `innerHTML` động còn lại | Đã sửa |
| B2 | 🟠 | ✅ Đã sửa — Field số trong save không validate | cùng chỗ B1 | Mọi field số được kiểm tra `Number.isFinite` và clamp vào khoảng hợp lệ (`currentMapId`, `highestMapCleared`, `level`, `realmIndex`, `xp`, `xpToNext`, `hp`, `maxHp`, `mp`, `maxMp`, `bladeSpirit`, `bladeForm`, `spiritStones`, `pills`, `shieldTimer`, `hasteTimer`, `defeatedEnemies`) | Đã sửa |
| B3 | 🟠 | ✅ Đã sửa — `quest: { ...parsed.quest }` không validate | [saveSystem.ts](../01-TongMonTruTinh/web-3d-rpg/src/core/saveSystem.ts) | Đã thay bằng `sanitizeQuestState` theo whitelist (`step` kiểm tra theo `VALID_QUEST_STEPS`, mặc định `'talk_elder'`; `corridorTarget`/`corridorKills` clamp hợp lệ; boolean ép kiểu an toàn). Phase 1 sẽ tiếp tục thay bằng journal | Đã sửa (validate) |

| B4 | 🟠 | ✅ Đã sửa — Toast dungeon hiện ở open zone | [gameApp.ts:4028](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L4028), [gameApp.ts:1116](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L1116) | Chỉ gọi `onEnemyDefeated` khi `!this.world?.isOpenWorld` nên giết quái/boss ở open zone không còn kích hoạt toast dungeon | Đã sửa |
| B5 | 🟠 | ✅ Đã sửa — Sai tên boss khi hạ world boss | cùng chỗ B4 → [questSystem.ts:32-43](../01-TongMonTruTinh/web-3d-rpg/src/core/questSystem.ts#L32-L43) | `onEnemyDefeated(quest, isBoss, bossName = 'Huyết Sát Yêu Tôn')` dùng đúng `enemy.displayName`; ở open zone chỉ phát toast world boss với đúng tên boss | Đã sửa |
| B6 | 🟡 | ✅ Đã sửa — Số nhân vật hiển thị lỗi thời | [hudManager.ts](../01-TongMonTruTinh/web-3d-rpg/src/ui/hudManager.ts) | Modal Trưởng Lão tính trực tiếp tổng số / Nữ / Nam từ `Object.values(HERO_CLASSES)` thay vì viết cứng 22 (19 Nữ · 3 Nam) | Đã sửa |
| B7 | 🟠 | ✅ Đã sửa — Đạo Quả và Thiên Kiếp của lượt chơi trước lẫn sang game mới hoặc save khác | `gameApp.startNewGame` | `resetRunState()` xóa trạng thái một lượt chơi | Đã sửa |
| B8 | 🟡 | Đạo Quả đã chọn không được lưu vào save, tải lại là mất | `gameApp.ownedDaoFruits` | Thêm vào save cùng trang bị | ✅ Đã sửa (Phase 3) |
| B9 | 🟡 | Tượng rồng ở quảng trường đặt sát đất nên trông như bị đổ | `openWorldBuilder.ts` (sanc-dragon) | Đặt lên bệ đá | ✅ Đã sửa (Phase 3) |
| B10 | 🟡 | Ô FPS luôn báo 1 draw call khi bật hậu kỳ, vì chỉ đọc pass cuối | `gameApp.loop` | Tắt `renderer.info.autoReset`, reset mỗi khung hình | ✅ Đã sửa (Phase 2) |
| B11 | 🔴 | 12 loại tuyệt kỹ (15 hero) chỉ có hiệu ứng, không gây sát thương | `UltimateSystem.ts` | Thêm xử lý cho từng loại, test quét đủ hero | ✅ Đã sửa (Phase 2) |
| B12 | 🟠 | Vành địa hình ngoài rìa dựng thành tường cao khoảng 5 km, che hết bầu trời ở mọi zone | `openWorldGenerator.ts` | Giới hạn độ cao vành ngoài | ✅ Đã sửa (Phase 3) |
| B13 | 🔴 | Rò bộ nhớ GPU mỗi lần đổi bản đồ: bone texture của quái/NPC không giải phóng, và model bị đẩy khỏi cache khi bản sao còn đang vẽ | `enemyController.ts`, `assetLoader.ts` | `engine/disposal.ts`; giải phóng trễ qua `flushEvictedCharacters` | ✅ Đã sửa (Phase 4) |
| B14 | 🔴 | Đứng hình tới gần 1 giây khi đánh, chạy, đổi nhân vật: bộ xương nhân bản theo từng mesh, shader biên dịch lại mỗi đòn, model nạp giữa trận | `assetLoader.ts`, `vfxSystem.ts`, `WorldSystem.ts` | Xem [Phase 5 §1](05-PHASE-5-COMBAT-VFX.md) | ✅ Đã sửa (Phase 5) |

Sửa B1–B3: viết `sanitizePlayerState(raw)` tạo object mới theo whitelist field, ép kiểu và clamp từng field (`Number.isFinite`, khoảng hợp lệ), không spread object lạ. Thêm test: import JSON có `currentMapId: "<img src=x onerror=alert(1)>"` → giá trị bị loại.

## 2. Nợ kiến trúc

| # | Sev | Vấn đề | Vị trí | Sửa ở |
|---|---|---|---|---|
| A1 | 🔴 | God class 5.661 dòng, ~110 method, ~90 field | [gameApp.ts](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts) | Phase 2 |
| A2 | 🔴 | `loop()` ~800 dòng | [gameApp.ts:4866](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L4866) | Phase 2 |
| A3 | 🟠 | `castHeroUltimate` ~340 dòng, 36 nhánh | [gameApp.ts:2961](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L2961) | Phase 2 (registry) |
| A4 | 🟠 | `castSkill` ~270 dòng | [gameApp.ts:2690](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L2690) | Phase 2 |
| A5 | 🟠 | `types.ts` 4.722 dòng trộn type + data 53 hero | [types.ts](../01-TongMonTruTinh/web-3d-rpg/src/core/types.ts) | Phase 2 |
| A6 | 🟠 | `hudManager.ts` 2.981 dòng, 22 chỗ gán `innerHTML` | [hudManager.ts](../01-TongMonTruTinh/web-3d-rpg/src/ui/hudManager.ts) | Phase 2 |
| A7 | 🟠 | `bindInput` 240 dòng `if/else` theo `e.code`, không có keymap → không rebind được | [gameApp.ts:616-855](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L616-L855) | Phase 2 |
| A8 | 🟠 | 13+ biến cooldown rời (`basicCd`, `verticalCd`, `skillCds`, `ultCd`, `chargeCd`, `extraSkillCd`, `dashCd`, `parryCd`, `perfectDodgeCd`, `partySwapCd`, `plungeLightningCd`…) | [gameApp.ts:222-262](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L222-L262) | Phase 2 (`CooldownTracker`) |
| A9 | 🟠 | Quest gọi trực tiếp từ 6 chỗ trong gameApp | dòng 1116, 1363, 2300, 4028, 4507, 4742 | Phase 1 (event bus) |
| A10 | 🟡 | Hai đường build world song song (`worldBuilder.ts` dungeon + `openWorldBuilder.ts` zone) trùng logic torch/chest/altar | `engine/` | Phase 3 |

## 3. Nợ thiết kế (gây cảm giác "lỗi" khi chơi)

| # | Sev | Vấn đề | Vị trí | Sửa ở |
|---|---|---|---|---|
| D1 | 🔴 | Một chuỗi quest 6 bước cho mọi map; vào open zone thì quest đặt sẵn `skipElder` → zone không có mục tiêu | [questSystem.ts](../01-TongMonTruTinh/web-3d-rpg/src/core/questSystem.ts), [gameApp.ts:1116](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L1116) | Phase 1 |
| D2 | 🟠 | `getQuestObjective` cho open zone vẫn nói về "Hành Lang Cổ Trận", "Huyết Sát Điện" của dungeon | [questSystem.ts:91-104](../01-TongMonTruTinh/web-3d-rpg/src/core/questSystem.ts#L91-L104) | Phase 1 |
| D3 | 🟠 | Toàn bộ 25+ phím mở ngay, không tutorial | `bindInput` | Phase 1 §7 |
| D4 | 🟠 | `J` và LMB cùng là basic attack | [gameApp.ts:759](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L759) | Phase 1 (J → Quest Log) |
| D5 | 🔴 | 6 zone dùng chung một bộ tọa độ cứng cho camp/shrine/tế đàn/hazard/thùng; plateau 4 góc ở 5/6 zone; nội dung xếp vòng tròn đồng tâm với các dải trống 110–250, 280–490, 600–820 m | [openWorldGenerator.ts:390-435](../01-TongMonTruTinh/web-3d-rpg/src/core/openWorldGenerator.ts#L390-L435), [880-1111](../01-TongMonTruTinh/web-3d-rpg/src/core/openWorldGenerator.ts#L880-L1111) | Phase 3 |
| D8 | 🟠 | Aerial perspective chỉ áp cho terrain (tới 72%), vật thể chỉ có FogExp2 (~22% ở 500 m) → cây/chùa trên núi xa rõ hơn núi | [stylizedShaders.ts:313-324](../01-TongMonTruTinh/web-3d-rpg/src/engine/stylizedShaders.ts#L313-L324), [openWorldBuilder.ts:271](../01-TongMonTruTinh/web-3d-rpg/src/engine/openWorldBuilder.ts#L271) | Phase 4 |
| D6 | 🟡 | Toast quá dài, chứa thông số kỹ thuật ("Shadow 2K · Filmic Bloom · 4.2k cỏ") | [gameApp.ts:542-546](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L542-L546) | Phase 4 |
| D7 | 🟡 | Tên shader không khớp hành vi (`applyGenshinCharacterShader` thực chất là PBR realistic) | [stylizedShaders.ts:155](../01-TongMonTruTinh/web-3d-rpg/src/engine/stylizedShaders.ts#L155) | Phase 4 |

## 4. Nợ render / nền tảng

| # | Sev | Vấn đề | Vị trí | Sửa ở |
|---|---|---|---|---|
| R1 | 🟠 | Workaround bug ANGLE D3D11 (MSAA FBO + bloom → màn đen) chỉ ghi trong comment, không có cách tái hiện | [gameApp.ts:471](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L471) | Phase 4 (thêm vào checklist test GPU Intel) |
| R2 | 🟠 | `renderer.debug.checkShaderErrors = false` | [gameApp.ts:298](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L298) | Bật lại ở build dev để bắt lỗi shader khi làm Phase 4 |
| R3 | 🟡 | Không đo draw call / program count trong game | — | Phase 4 (debug overlay) |
| R4 | 🟡 | Texture chưa nén GPU (KTX2) | `public/textures` | Phase 4 |

## 5. Nợ test

| # | Sev | Vấn đề | Sửa ở |
|---|---|---|---|
| T1 | 🟠 | 43 test trong **1 file** 1.700+ dòng | Phase 2 — tách theo system |
| T2 | 🟠 | ✅ Đã sửa — Không test import save độc hại / sai kiểu | Đã thêm test trong `tests/core.test.ts` phủ `deserializeSaveV2`, `deserializeSave`, `listSaveSlots` với `currentMapId` XSS, `quest` sai, field số âm/chuỗi, và `skillForge.fusedSkills` độc hại |
| T3 | 🟠 | Không test zone transition dispose tài nguyên (rò rỉ khi đi qua nhiều portal) | Phase 2 |
| T4 | 🟡 | Không có smoke test chạy game trong trình duyệt | Sau Phase 2 — Playwright mở game, vào sanctuary, kiểm tra không có lỗi console |

## 6. Thứ tự đề xuất

1. ~~**Ngay (≤ 1 ngày)**: B1, B2, T2 (bảo mật) + B4, B5, B6 (thông báo sai)~~ — ✅ Đã hoàn tất (kèm validate B3).
2. **Chơi thử 30–45 phút** theo checklist Phase 2 §8, bổ sung lỗi runtime vào mục 1 của file này (review hiện chưa chơi thử trong trình duyệt).
3. **Phase 1**: B3, A9, D1–D4.
4. **Phase 2**: A1–A8, T1, T3.
5. **Phase 3**: A10, D5.
6. **Phase 4**: D6, D7, D8, R1–R4.
