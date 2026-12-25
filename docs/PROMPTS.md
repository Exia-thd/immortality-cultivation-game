# Prompt triển khai · copy-paste cho Claude Code

> Dành cho: người chạy từng bước của roadmap bằng Claude Code.
> Mỗi prompt dùng được trong một session mới, không cần lịch sử chat trước đó.
> Chạy theo thứ tự. Xong bước nào thì commit bước đó rồi mới mở session mới cho bước tiếp theo.

Code game: `01-TongMonTruTinh/web-3d-rpg`. Kế hoạch chi tiết: `docs/`.

---

## Bước 0 · Sửa lỗi B1 và B4–B6 (khoảng 1 ngày)

```text
Repo: e:/GameDEV/immortality-cultivation-game, code game ở 01-TongMonTruTinh/web-3d-rpg.
Đọc docs/TECH-DEBT-INVENTORY.md, mục "Lỗi đã xác nhận", rồi sửa 4 lỗi sau.

B1 · XSS khi import file save:
- Trong src/core/saveSystem.ts, deserializeSaveV2 đang spread ...parsed.player mà không kiểm tra kiểu.
- Viết hàm sanitize theo whitelist cho PlayerState: chỉ nhận các field đã biết, ép đúng kiểu (number hữu hạn, string có giới hạn độ dài, enum hợp lệ), field sai thì dùng giá trị mặc định.
- Làm tương tự cho phần quest.
- Ở hudManager.ts (khoảng dòng 2396), phần tóm tắt save slot phải dùng textContent thay cho innerHTML.
- Rà cả 22 chỗ gán innerHTML trong hudManager.ts. Chỗ nào chèn dữ liệu lấy từ save hoặc từ người dùng thì escape hoặc đổi sang textContent.
- Thêm test: file save có currentMapId = "<img src=x onerror=alert(1)>" và player.level = "abc" phải load ra giá trị an toàn.

B4/B5 · Thông báo sai trong open zone:
- gameApp.ts (khoảng dòng 4028) gọi onEnemyDefeated cho mọi lần hạ quái, nên ở open zone hiện toast "Huyết Sát Điện…" và "Huyết Sát Yêu Tôn".
- Chặn chuỗi quest dungeon khi this.world.isOpenWorld.
- Thông báo hạ world boss phải dùng đúng tên boss của zone đó.

B6 · Số nhân vật cứng:
- hudManager.ts (khoảng dòng 2183) ghi cứng "Đội Hình 22 Nhân Vật (19 Nữ · 3 Nam)".
- Tính số này từ HERO_CLASSES.

Ràng buộc:
- Không đổi gameplay khác, không thêm dependency.
- Chạy npx tsc --noEmit và npx vitest run, tất cả test phải pass (hiện có 43, cộng test mới).
- Cuối cùng báo lại: file nào đã đổi, test nào đã thêm, và kết quả lệnh. Cập nhật trạng thái B1, B4, B5, B6 trong docs/TECH-DEBT-INVENTORY.md.
```

---

## Bước 0.5 · Chơi thử và ghi lỗi (30–45 phút, anh tự làm)

Chơi 1 vòng: tạo save mới → Sanctuary → bay qua 2 zone → vào 3 dungeon → đột phá 1 lần. Ghi lỗi vào file nháp theo mẫu `hành động → kết quả thấy → kết quả mong đợi`. Sau đó dán file nháp vào prompt này:

```text
Repo: e:/GameDEV/immortality-cultivation-game, code game ở 01-TongMonTruTinh/web-3d-rpg.
Dưới đây là danh sách lỗi anh gặp khi chơi thử. Với từng lỗi:
1. Tìm nguyên nhân trong code, ghi file:dòng.
2. Xếp mức độ (critical/major/minor).
3. Thêm vào docs/TECH-DEBT-INVENTORY.md theo đúng format bảng đang có, đánh số tiếp từ B7.
Lỗi nào critical thì sửa luôn và thêm test nếu được. Lỗi còn lại chỉ ghi vào docs.
Chạy tsc và vitest trước khi báo lại.

<dán danh sách lỗi ở đây>
```

---

## Phase 1 · Hệ thống nhiệm vụ (chia 3 session)

### 1a · Nền móng

```text
Repo: e:/GameDEV/immortality-cultivation-game, code game ở 01-TongMonTruTinh/web-3d-rpg.
Đọc kỹ docs/01-PHASE-1-QUEST-SYSTEM.md. Lần này chỉ làm phần nền móng, chưa làm UI:
- Thêm types QuestDef, QuestObjective, QuestReward, QuestRuntime, QuestJournal đúng như docs.
- Thêm GameEvent bus. Phát event từ các chỗ hiện có: hạ quái, nói chuyện với NPC, nhặt đồ, tới vị trí, đột phá.
- Port schema dialogue từ 04-EventGraphDialogueEngine/GraphModels.cs sang TypeScript, kèm 3 action mới: OpenShop, OpenBreakthrough, GiveReward.
- Thêm SaveDataV3 và hàm migrate từ V2. Save cũ phải load được và giữ nguyên toàn bộ hero, đồ, tiến độ.
- Viết test cho: tiến độ objective, hoàn thành quest, migrate V2→V3, dialogue có điều kiện.
Không đổi phím, chưa sửa HUD. tsc và vitest phải pass. Báo lại danh sách file và test.
```

### 1b · Nội dung Sanctuary

```text
Repo: e:/GameDEV/immortality-cultivation-game, code game ở 01-TongMonTruTinh/web-3d-rpg.
Nền móng quest đã có (QuestJournal, GameEvent bus, dialogue TS). Đọc docs/01-PHASE-1-QUEST-SYSTEM.md, phần NPC và 5 quest Sanctuary.
- Đặt 6 NPC vào Sanctuary và gán dialogue cho từng NPC.
- Viết data cho 5 quest: Main "Nhập Môn Thanh Vân", Side "Linh thảo", Bounty "Hộ Pháp", Encounter "Tu sĩ gặp nạn" (có karma), Companion.
- Quest Companion chỉ mở khóa hero với save mới. Save cũ đã có đủ hero thì giữ nguyên.
- Chuyển chuỗi quest dungeon cũ thành một quest template, để B4 không thể tái phát.
Thêm test cho từng quest đi từ đầu đến cuối bằng event giả. tsc và vitest phải pass.
```

### 1c · UI và mở khóa dần

```text
Repo: e:/GameDEV/immortality-cultivation-game, code game ở 01-TongMonTruTinh/web-3d-rpg.
Quest data và logic đã xong. Đọc docs/01-PHASE-1-QUEST-SYSTEM.md, phần UI và mở khóa phím.
- Làm Quest Log và quest tracker trên HUD, thay hộp gợi ý tĩnh ở hudManager.ts (khoảng dòng 1065).
- Thêm marker NPC (!, ?) và marker mục tiêu trên minimap.
- Mở khóa phím dần theo tiến độ quest như docs mô tả. Chuyển J sang mở Quest Log và dời đòn đánh thường sang phím khác, ghi rõ phím mới.
- Tất cả text lấy từ data phải dùng textContent, không dùng innerHTML.
tsc và vitest phải pass. Chạy npm run dev và mô tả các bước để anh tự kiểm tra trên trình duyệt.
```

---

## Phase 2 · Tách gameApp.ts (chia theo các bước trong docs)

Chạy prompt này nhiều lần, mỗi lần 2–3 bước, cho đến hết 16 bước:

```text
Repo: e:/GameDEV/immortality-cultivation-game, code game ở 01-TongMonTruTinh/web-3d-rpg.
Đọc docs/02-PHASE-2-REFACTOR.md. Xem git log để biết đã xong tới bước nào, rồi làm 2–3 bước tiếp theo.
Quy tắc:
- Chỉ di chuyển code, không đổi hành vi. Không sửa balance, không đổi tên field trong save.
- Sau mỗi bước chạy tsc và vitest, và commit riêng một commit cho bước đó.
- Số dòng trong docs có thể đã lệch sau Phase 1, nên tìm theo tên hàm.
Cuối session báo lại: các bước đã xong, số dòng gameApp.ts trước và sau, và những mục trong checklist playtest (mục 8) mà anh cần tự chơi để kiểm tra.
```

---

## Phase 3 · Rework map (một session cho mỗi zone, sau đó tới dungeon)

```text
Repo: e:/GameDEV/immortality-cultivation-game, code game ở 01-TongMonTruTinh/web-3d-rpg.
Đọc docs/03-PHASE-3-MAP-REWORK.md. Lần này làm zone: <tên zone>.
- Chuyển tọa độ camp, shrine, tế đàn, hazard, đồ phá được của zone này từ openWorldGenerator.ts sang file ZoneLayout JSON riêng. Các zone khác tạm giữ bộ tọa độ cũ.
- Bố trí lại theo quy tắc trong docs: độ nguy hiểm tăng dần, khoảng cách giữa các POI không quá ~25 giây chạy bộ, có landmark nhìn thấy từ xa.
- Lấp các dải trống 110–250, 280–490, 600–820 m.
- Làm signature mechanic của zone theo docs.
- Viết test kiểm tra layout: không có POI nằm trong nước hoặc trên vách dốc, và khoảng cách giữa hai POI gần nhau không vượt ngưỡng.
tsc và vitest phải pass. Báo lại tọa độ spawn và đường đi gợi ý để anh bay kiểm tra.
```

Thứ tự zone gợi ý: zone khởi đầu trước, snow_peaks sau cùng. Khi xong 6 zone, chạy thêm:

```text
Repo: e:/GameDEV/immortality-cultivation-game, code game ở 01-TongMonTruTinh/web-3d-rpg.
Đọc docs/03-PHASE-3-MAP-REWORK.md, phần dungeon. Làm hệ thống room template (48 room), floor band, 12 modifier, 3 slot trang bị 5 tier và Yêu Đan.
Giữ đủ 9,999 tầng, cùng seed thì phải ra cùng dungeon. Save cũ đang ở tầng N phải vào lại được đúng tầng N.
Viết test kiểm tra seed ổn định và kiểm tra mọi tầng đều sinh được.
```

---

## Phase 4 · Đồng bộ hình ảnh (làm mục mờ xa trước tiên)

```text
Repo: e:/GameDEV/immortality-cultivation-game, code game ở 01-TongMonTruTinh/web-3d-rpg.
Đọc docs/04-PHASE-4-VISUAL-UNIFY.md. Lần này làm mục: <tên mục>.
Thứ tự gợi ý:
1. Shared aerial-perspective chunk cho mọi object (sửa chỗ núi mờ 72% mà cây chỉ mờ 22%).
2. Palette và LUT riêng cho từng zone.
3. Toon character shader (đổi tên applyGenshinCharacterShader thành applyToonCharacterShader) và outline inverted-hull.
4. God rays và biển mây.
5. Outfit Filter theo StyleTag.
6. Font, icon UI, KTX2 và LOD.
Ràng buộc:
- Preset "fast" không được tụt FPS so với hiện tại.
- Mọi hiệu ứng mới phải tắt được theo preset.
- Giữ đủ 53 hero và 200 outfit.
tsc và vitest phải pass. Chạy npm run dev, rồi ghi lại góc camera và vị trí nên chụp ảnh trước và sau để anh so sánh.
```

---

## Mẹo khi chạy

- Bật plan mode (Shift+Tab) cho các prompt lớn (1a, 2, 3) để duyệt kế hoạch trước khi Claude sửa code.
- Thư mục này **chưa phải git repo**. Chạy `git init` và commit trạng thái hiện tại trước Bước 0, để mỗi bước đều quay lại được.
- Xong mỗi phase, chạy `/code-review` trước khi merge.
