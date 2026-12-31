# Docs · Thanh Vân Bí Cảnh 3D — Review & Roadmap

> Dành cho: dev sẽ triển khai 4 phase theo thứ tự.
> Last updated: 2026-12-31

Thư mục này chứa review toàn cảnh game `01-TongMonTruTinh/web-3d-rpg` và roadmap 4 phase được chốt sau buổi review.

## Index

| File | Nội dung | Thời lượng dự kiến |
|---|---|---|
| [00-REVIEW-OVERVIEW.md](00-REVIEW-OVERVIEW.md) | Đánh giá hiện trạng · điểm mạnh · điểm yếu · benchmark các game cùng thể loại | — |
| [01-PHASE-1-QUEST-SYSTEM.md](01-PHASE-1-QUEST-SYSTEM.md) | Thêm quest multi-track, NPC quest giver, Quest Log UI | 1–2 tuần |
| [02-PHASE-2-REFACTOR.md](02-PHASE-2-REFACTOR.md) | Tách `gameApp.ts` 5661 dòng thành 6 system | 2–3 tuần |
| [03-PHASE-3-MAP-REWORK.md](03-PHASE-3-MAP-REWORK.md) | Mỗi zone 1 signature mechanic · 9,999 dungeon → 500 handcraft + roguelite | 2–4 tuần |
| [04-PHASE-4-VISUAL-UNIFY.md](04-PHASE-4-VISUAL-UNIFY.md) | Toon shader · volumetric god rays · outfit filter preset | 1 tháng |
| [05-PHASE-5-COMBAT-VFX.md](05-PHASE-5-COMBAT-VFX.md) | Sửa giật khung hình (đã xong) · làm lại hiệu ứng chiến đấu theo ngũ hành (đã xong) | — |
| [06-PHASE-6-NEW-MAPS.md](06-PHASE-6-NEW-MAPS.md) | Đợt 1 và 2 đã xong: map rộng 10 km, cư dân, địa cầu, 36 quest chính, 21.420 quest phụ · Đề xuất tiếp: 4 map mới, vẽ lại bản đồ, dungeon có đường vòng | — |
| [07-PHASE-7-CULTIVATION-SYSTEMS.md](07-PHASE-7-CULTIVATION-SYSTEMS.md) | Đã xong: hướng dẫn người mới, Sổ Tu Luyện, thuộc tính, luyện đan, nhật khóa, thành tựu | — |
| [08-PHASE-8-EIGHTEEN-ZONES.md](08-PHASE-8-EIGHTEEN-ZONES.md) | Đã xong: 12 vùng mới (tổng 18), mỗi vùng một cơ chế, 36 chương Quyển Hai, 64.260 quest phụ | — |
| [09-REVIEW-2026-12-28.md](09-REVIEW-2026-12-28.md) | Review tổng thể: kết quả chạy thử, 12 việc cần sửa, so với đối thủ, kế hoạch 5 đợt và kết quả triển khai | — |
| [10-GIAY-PHEP-TAI-NGUYEN.md](10-GIAY-PHEP-TAI-NGUYEN.md) | Giấy phép từng mô hình nhân vật: 19 dùng được, 14 đã ngừng dùng, 20 còn vướng | — |
| [11-PHASE-9-VISUAL-AND-MAP-PLAY.md](11-PHASE-9-VISUAL-AND-MAP-PLAY.md) | Đã xong: bóng xa, mặt đất và cây cỏ mới, 5 kiểu trại, 7 kiểu thử luyện, luật bay, bản đồ mở dần, 18 vùng có bố cục riêng · Còn chờ đo trên card rời và chơi thử | — |
| [BENCHMARK-REFERENCE-GAMES.md](BENCHMARK-REFERENCE-GAMES.md) | Phân tích chi tiết 7 game tham khảo và bài học áp dụng | — |
| [TECH-DEBT-INVENTORY.md](TECH-DEBT-INVENTORY.md) | Danh sách nợ kỹ thuật cụ thể theo file · dòng · severity | — |

## Nguyên tắc chung

1. **Không phá cái đang chạy** — mọi phase phải giữ 43/43 test hiện có pass.
2. **Sửa B1 (bảo mật) và B4–B6 (thông báo sai) trước khi vào Phase 1**, rồi chơi thử 30–45 phút để bổ sung lỗi runtime — xem [TECH-DEBT-INVENTORY.md](TECH-DEBT-INVENTORY.md#1-lỗi-đã-xác-nhận).
3. **Giữ cả 53 hero + 9,999 dungeon** — không cut scope, chỉ nâng chất lượng.
4. **Phase 1 trước, visual sau cùng** — gameplay > đồ họa với độc giả xianxia.
5. **Mỗi phase 1 PR gộp lớn** không chia nhỏ gây churn.

Prompt copy-paste để chạy từng bước bằng Claude Code: [PROMPTS.md](PROMPTS.md).

## Decision log

| Ngày | Quyết định | File liên quan |
|---|---|---|
| 2026-12-20 | Giữ cả 53 hero mix style | [04-PHASE-4-VISUAL-UNIFY.md](04-PHASE-4-VISUAL-UNIFY.md) · Outfit Filter preset |
| 2026-12-20 | Giữ cả 6 zone + 9,999 dungeon | [03-PHASE-3-MAP-REWORK.md](03-PHASE-3-MAP-REWORK.md) · rework quality |
| 2026-12-20 | Thứ tự phase: 1 → 2 → 3 → 4 | — |
| 2026-12-28 | Ngừng dùng 14 nhân vật có mô hình bị cấm, vẫn giữ file trong dự án | [10-GIAY-PHEP-TAI-NGUYEN.md](10-GIAY-PHEP-TAI-NGUYEN.md) |
| 2026-12-31 | Card rời là máy mục tiêu; `fast` là lối lùi cho card onboard | [11-PHASE-9-VISUAL-AND-MAP-PLAY.md](11-PHASE-9-VISUAL-AND-MAP-PLAY.md) |
| 2026-12-31 | Bay mở khóa theo từng vùng: đạt cảnh giới khuyến nghị hoặc mở đài vọng cảnh trung tâm; save cũ giữ quyền bay ở vùng đã tới | [11-PHASE-9-VISUAL-AND-MAP-PLAY.md](11-PHASE-9-VISUAL-AND-MAP-PLAY.md) |

## Lịch sử chỉnh sửa docs

| Ngày | Thay đổi |
|---|---|
| 2026-12-20 | Bản đầu |
| 2026-12-20 | Rà soát lại bằng code: sửa số test (43), sửa nhận định sai về Độ Kiếp (đã có), shader terrain (đã có chống lặp + vách đá + aerial perspective), con số fog (~22% ở 500 m), vị trí plateau (~495 m), tốc độ bay (22 m/s). Thêm phát hiện: 6 zone dùng chung bộ tọa độ cứng; lỗi B4–B6; mục "giới hạn của review" (chưa chơi thử trong trình duyệt) |
| 2026-12-26 | Triển khai xong 4 phase trên nhánh `feat/roadmap-phases`; kết quả và phần khác thiết kế ghi ở cuối mỗi file phase |
| 2026-12-26 | Thêm Phase 5: kết quả sửa giật khung hình và kế hoạch làm lại hiệu ứng chiến đấu |
| 2026-12-26 | Phase 5.1–5.2: nền tảng hiệu ứng nét mực, chém và trúng đòn theo nguyên tố, sửa animation chém bị cắt |
| 2026-12-26 | Phase 5.3: 159 kỹ năng ra đúng nguyên tố, sét chỉ còn ở hệ Lôi, giảm khựng khi đánh lần đầu |
| 2026-12-26 | Phase 5.4–5.6: 36 tuyệt kỹ mới, cảnh báo đỏ/xanh theo địa hình, mức hiệu ứng trong menu, chữ sát thương hết gây khựng |
| 2026-12-26 | Thêm đề xuất Phase 6: địa hình riêng cho 6 vùng, 4 map mới, bản đồ thủy mặc, động thiên, dungeon có đường vòng |
| 2026-12-26 | Phase 6 đợt 1: 6 vùng rộng 6 km với 48 thôn, 36 quest chính (vàng), 10.080 quest phụ (xanh) |
| 2026-12-26 | Phase 6 đợt 2: vùng rộng 10 km với 96 thôn, 420 cư dân, 21.420 quest phụ, bản đồ địa cầu, sửa chân lún, đường ngập, đèn lồng, màu vùng tối |
| 2026-12-27 | Phase 7: hướng dẫn theo tình huống, mũi tên mục tiêu, Sổ Tu Luyện (thuộc tính, luyện đan, nhật khóa, thành tựu), sửa đá lấn vào phòng Bí Cảnh |
| 2026-12-27 | Phase 8: thêm 12 vùng thành 18, mỗi vùng địa hình, boss và cơ chế riêng; Quyển Hai 36 chương; địa cầu vẽ lại |
| 2026-12-28 | Thêm review tổng thể: kẹt nhiệm vụ săn, cân bằng lệch, so sánh đối thủ, kế hoạch 5 đợt |
| 2026-12-28 | Triển khai xong 5 đợt trên nhánh `feat/review-fixes`; thêm bảng giấy phép tài nguyên |
| 2026-12-31 | Phase 9: nâng hình ảnh và lối chơi trên map cho cả 18 vùng; có số đo và ảnh trước, sau |
