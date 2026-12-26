# 00 · Review Tổng Quan

> Phạm vi: `01-TongMonTruTinh/web-3d-rpg` (Three.js 0.172 + TypeScript 5.7 + Vite 6)
> Ngày review: 2026-12-20

## 1. Kết luận một câu

Game có **nền tảng kỹ thuật mạnh** (GTAO, bloom, ngự phong bay, đổi đội hình, phản ứng nguyên tố, Độ Kiếp) nhưng **thiết kế gameplay còn ở mức demo** — quest chỉ có một chuỗi 6 bước dùng cho dungeon, open zone không có mục tiêu, 6 zone dùng chung một bộ tọa độ đặt nội dung, và toàn bộ logic dồn vào một file 5.661 dòng. Đây là "tech demo" chứ chưa phải "game".

## 2. Số liệu hiện trạng

| Hạng mục | Con số | Ghi chú |
|---|---|---|
| Hero chơi được | 53 | 50 nữ + 3 nam, mix VRM/Sketchfab |
| Ultimate unique | 36 | `UltimateKind` trong `types.ts` |
| Open zone | 6 | mỗi zone 2.000 × 2.000 m |
| Dungeon procedural | 9.999 | `MAX_MAP_ID` trong `dungeonGenerator.ts` |
| Quest step | **6** | dùng chung cho mọi map |
| Quest song song | **1** | flag boolean toàn cục |
| NPC | **2 Trưởng Lão / zone** | chỉ đột phá, mua đan, đổi hero — không giao quest |
| Test | 43 (pass hết) | 1 file `core.test.ts`; `tsc --noEmit` sạch |
| `gameApp.ts` | 5.661 dòng | god class |
| `types.ts` | 4.722 dòng | data + type trộn lẫn |
| `hudManager.ts` | 2.981 dòng | UI bằng innerHTML string |

## 3. Điểm mạnh — giữ và phát huy

1. **Render pipeline tốt**: `EffectComposer` → GTAO half-res → UnrealBloom → OutputPass → color grade → SMAA, có 3 preset `fast/balanced/ultra` ([gameApp.ts:463-549](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L463-L549)).
2. **Streaming zone tiến dần**: chỉ load elder + terrain + scenery trước, quái stream 1/frame khi player lại gần ([gameApp.ts:1001-1115](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L1001-L1115)).
3. **Locomotion phong phú**: nhảy 3 tầng, ngự phong bay 360°, lướt nước, bơi, aerial plunge (`qinggongPhysics.ts`).
4. **Combat có chiều sâu**: parry xanh / unblockable đỏ, perfect dodge, charged skill 3 tầng, 5 phản ứng nguyên tố, 3 dạng Hoành Đao.
5. **Pure-logic core tách khỏi engine**: thư mục `src/core/` không import Three.js → test được headless. Đây là nền tốt để làm quest system.
6. **Đã có sẵn engine quest/dialogue**: `04-EventGraphDialogueEngine` (C#) có Quest State Machine, condition branch, localization, save/load JSON — dùng làm spec cho port sang TS.

## 4. Điểm yếu theo 4 trụ cột

### 4.1 Gameplay

| # | Vấn đề | Bằng chứng | Hậu quả |
|---|---|---|---|
| G1 | Quest chỉ một chuỗi tuyến tính | [questSystem.ts](../01-TongMonTruTinh/web-3d-rpg/src/core/questSystem.ts) — `talk_elder → clear_corridor → find_key → enter_boss_arena → defeat_boss → victory` | Mọi map đều giống nhau, người chơi chán sau 3–5 map |
| G2 | Không có quest song song | `QuestState` là 1 object với `hasKey/gateUnlocked/bossDefeated` boolean ([types.ts:474-481](../01-TongMonTruTinh/web-3d-rpg/src/core/types.ts#L474-L481)) | Không thể có side quest |
| G3 | Open zone không có mục tiêu, nhưng quest dungeon vẫn chạy ngầm | Ô nhiệm vụ ở open zone chỉ hiện dòng gợi ý tĩnh *"Khám phá Tiên Đảo [G], Tủ Đồ 200 Outfit [O]…"* ([hudManager.ts:1065-1072](../01-TongMonTruTinh/web-3d-rpg/src/ui/hudManager.ts#L1065-L1072)); trong khi đó quest dungeon vẫn được tạo khi vào zone ([gameApp.ts:1116](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L1116)) và nhận mọi lượt giết quái → bắn toast sai (xem B4, B5) | Zone 4 km² không có việc gì để làm ngoài đánh quái, và còn hiện thông báo sai địa điểm |
| G4 | Không có motivation loop dài | Không có gear, crafting, faction, reputation | Người chơi không có lý do quay lại |
| G5 | Onboarding quá tải | 25+ phím bind trong `bindInput()` ([gameApp.ts:616-855](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L616-L855)), tất cả mở ngay từ đầu | Người mới không biết bắt đầu từ đâu |
| G6 | Đột phá có Độ Kiếp nhưng không có câu chuyện | Độ Kiếp đã làm khá tốt: nhiều đợt thiên lôi, Tâm Ma phân thân, trời tối dần ([gameApp.ts:2321-2340](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L2321-L2340), [4929-4987](../01-TongMonTruTinh/web-3d-rpg/src/game/gameApp.ts#L4929-L4987)). Nhưng chỉ bấm nút ở modal Trưởng Lão là kích hoạt, không có quest dẫn tới, không có điều kiện ngoài linh thạch + cấp | Khoảnh khắc đỉnh của thể loại tu tiên đã có cơ chế, chỉ thiếu bối cảnh → Phase 1 gắn vào main quest |

### 4.2 Map / Cảnh

| # | Vấn đề | Bằng chứng |
|---|---|---|
| M1 | 5/6 zone đặt 4 plateau ở 4 góc ≈ (±350, ±350), tức cách tâm ~495 m; chỉ Tuyết Lĩnh lệch một plateau lên chính Bắc | [openWorldGenerator.ts:390-435](../01-TongMonTruTinh/web-3d-rpg/src/core/openWorldGenerator.ts#L390-L435) |
| M2 | Mỗi zone 6 floating island cùng kiểu | `getZoneFloatingIslands()` |
| M3 | Nội dung xếp thành các vòng tròn đồng tâm, giữa các vòng là khoảng trống dài | Theo khoảng cách từ tâm: 0–110 m (spawn, 4 camp, shrine, tế đàn) · ~250–280 m (2 camp, 2 tế đàn, 2 hazard) · ~495 m (4 plateau) · ~520–600 m (6 camp biên) · 820 m (portal). Ba dải 110–250 m, 280–490 m, 600–820 m gần như không có gì |
| M7 | **Cả 6 zone dùng chung đúng một bộ tọa độ cứng** cho 15 camp quái, 5 shrine, 4 tế đàn, 4 hazard và 26 thùng gỗ — chỉ khác màu, cây và loại quái | [openWorldGenerator.ts:880-1111](../01-TongMonTruTinh/web-3d-rpg/src/core/openWorldGenerator.ts#L880-L1111). Mọi camp trong cùng zone cũng cùng chỉ số HP/công bất kể xa hay gần |
| M4 | Không có landmark nhìn thấy từ xa để định hướng | Mọi monument là 5 loại GLB dùng lại (`BellStructure/MainAltar/Dragon/ArchBanner/Shrine`) |
| M5 | Dungeon 9.999 map từ 6 layout archetype | `LayoutArchetypeId` có 6 giá trị → lặp rất nhanh |
| M6 | Không có mật độ nội dung theo khoảng cách | Quái phân bố đều, không có "an toàn gần làng, nguy hiểm vùng xa" |

### 4.3 Đồ họa

| # | Vấn đề | Ghi chú |
|---|---|---|
| V1 | Mix style quá rộng | JK anime + Hanfu + Bikini + Cyberpunk + Punk trong cùng thế giới tiên hiệp. **Quyết định: giữ tất cả**, giải quyết bằng Outfit Filter + toon shader chung (xem Phase 4) |
| V2 | Asset CC0 nhiều nguồn khác tỉ lệ | KayKit, Quaternius, Sketchfab, VRM — scale, độ chi tiết, palette khác nhau |
| V3 | Mờ xa không đồng bộ giữa terrain và vật thể | Terrain có aerial perspective riêng, mờ tới 72% trong khoảng 130–760 m ([stylizedShaders.ts:313-324](../01-TongMonTruTinh/web-3d-rpg/src/engine/stylizedShaders.ts#L313-L324)). Cây, kiến trúc, đảo bay chỉ có `FogExp2` density ~0.001 → ở 500 m mờ ~22%. Kết quả: núi xa đã nhạt màu nhưng cây và chùa trên núi vẫn rõ nét, nhìn như dán lên |
| V4 | Terrain thiếu dải theo độ cao | Shader terrain đã có chống lặp texture, vách đá theo độ dốc, viền bờ ướt. Còn thiếu: dải cỏ → đá → tuyết/tro theo độ cao, và đường mòn |
| V5 | Model anime bị chiếu sáng kiểu PBR realistic | Shader nhân vật tên `applyGenshinCharacterShader` nhưng thực tế là PBR realistic + rim ([stylizedShaders.ts:150-155](../01-TongMonTruTinh/web-3d-rpg/src/engine/stylizedShaders.ts#L150-L155)). Texture VRM vốn vẽ phẳng kiểu anime, khi lên PBR sẽ trông như nhựa và bóng đổ loang trên mặt |
| V6 | Lighting chưa có god rays / volumetric | Rừng trúc, đào hoa là chỗ ăn tiền nhưng chưa khai thác |

### 4.4 Lỗi & nợ kỹ thuật

Chi tiết theo file/dòng ở [TECH-DEBT-INVENTORY.md](TECH-DEBT-INVENTORY.md). Tóm tắt:

- God class `gameApp.ts` 5.661 dòng → mọi sửa đổi đều rủi ro.
- 13+ biến cooldown nằm rải rác thay vì một `CooldownTracker`.
- `tsc` sạch và 43/43 test pass → lỗi người chơi gặp nằm ở runtime/gameplay mà test chưa phủ.

**Lỗi đã xác nhận bằng đọc code** (chi tiết B1–B6 trong inventory):

| # | Người chơi thấy gì |
|---|---|
| B1 | Import file save của người khác có thể chạy mã HTML/JS (XSS) |
| B4 | Ở open zone, giết đủ 6 quái thường → toast *"Hoàn thành dọn dẹp Hành Lang! Hãy vào Huyết Sát Điện tìm Rương Vàng…"* — địa điểm không tồn tại |
| B5 | Hạ world boss bất kỳ (vd. Trúc Lâm Ma Tướng) → toast *"Huyết Sát Yêu Tôn đã bị tiêu diệt"* — sai tên boss |
| B6 | Modal Trưởng Lão ghi *"Đội Hình 22 Nhân Vật (19 Nữ · 3 Nam)"* trong khi game có 53 hero |

Còn lại: god class 5.661 dòng, 13+ biến cooldown rời, 22 chỗ gán `innerHTML`, workaround bug ANGLE D3D11 chưa có cách tái hiện, chỉ 1 file test.

### 4.5 Giới hạn của review này

Review dựa trên **đọc code + chạy type-check + chạy test**, chưa chơi thử trong trình duyệt. Vì vậy:

- Lỗi về cảm giác điều khiển, camera, va chạm, hiệu năng thực tế, model bị lỗi hiển thị **chưa được ghi nhận** ở đây.
- Việc nên làm trước Phase 1: chơi 30–45 phút theo checklist ở [02-PHASE-2-REFACTOR.md §8](02-PHASE-2-REFACTOR.md#8-playtest-checklist-chạy-sau-bước-10-13-16), ghi mỗi lỗi một dòng (bước tái hiện · thấy gì · mong đợi gì) vào [TECH-DEBT-INVENTORY.md](TECH-DEBT-INVENTORY.md). Danh sách đó quyết định lỗi nào sửa ngay, lỗi nào để phase sau.
- Workaround bug ANGLE D3D11 (MSAA FBO + bloom đen màn hình) chưa có test tái hiện.
- Chỉ 1 file test, không có test cho UI flow / zone transition.

## 5. Benchmark nhanh

Chi tiết ở [BENCHMARK-REFERENCE-GAMES.md](BENCHMARK-REFERENCE-GAMES.md).

| Game | Bài học áp dụng vào phase |
|---|---|
| Where Winds Meet | Cho phép bỏ main quest làm nghề phụ → Phase 1 (quest type `profession`) |
| Tale of Immortal | Random encounter + bí cảnh → Phase 1 (encounter) + Phase 3 (dungeon roguelite) |
| Seeking Immortality | Thọ mệnh / linh căn tạo áp lực lựa chọn → Phase 1 (time-limited quest) |
| Genshin Impact | World quest chain xuyên zone → Phase 1 + 3 |
| Elden Ring | Landmark nhìn từ xa, NPC di chuyển giữa các vùng → Phase 3 |
| Breath of the Wild | Nhiều shrine ngắn thay vì ít dungeon dài → Phase 3 (dungeon 500 pattern) |
| Wuthering Waves | Thu hồn quái làm trang bị (Echo) → Phase 3 (Yêu Đan) |

## 6. Roadmap

```
Tuần  1  2  3  4  5  6  7  8  9 10 11 12 13
P1    ██████                                   Quest system
P2          █████████                          Refactor god class
P3                   ████████████              Map rework
P4                               ████████████  Visual unify
```

| Phase | Mục tiêu đo được | Doc |
|---|---|---|
| 1 | ≥ 5 quest chạy song song, Quest Log UI, save/load quest | [01](01-PHASE-1-QUEST-SYSTEM.md) |
| 2 | `gameApp.ts` < 800 dòng, 43 test cũ + test Phase 1 pass, thêm ≥ 15 test system | [02](02-PHASE-2-REFACTOR.md) |
| 3 | 6 zone có 6 signature mechanic khác nhau, dungeon có modifier + loot tier | [03](03-PHASE-3-MAP-REWORK.md) |
| 4 | Toon shader áp cho 100% nhân vật + môi trường, FPS balanced ≥ 55 trên GPU tích hợp | [04](04-PHASE-4-VISUAL-UNIFY.md) |
