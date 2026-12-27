# Phase 7 · Dễ hiểu cho người mới và hệ thống tu luyện

> Trạng thái: đã xong, 2026-12-27, nhánh `feat/world-expansion`.

## Vấn đề

Người mới vào game không biết phải làm gì:

- 8 nút biểu tượng không có tên, 9 ô kỹ năng bị khóa mà không giải thích.
- Độ khó mặc định là Tu La (khó), còn chỗ chọn độ khó nằm trong mục "Phím Tắt".
- Lên cấp không được chọn gì. Nguyên liệu chỉ dùng để trả nhiệm vụ.
- Không có màn hình nhân vật, việc hằng ngày, thành tựu hay trang hướng dẫn.

## Hướng dẫn

| Phần | Cách chạy |
|---|---|
| Bài học theo tình huống | 21 bài, mỗi lúc hiện một bài đúng khi cần (sắp gục thì nhắc uống đan, địch lóe xanh thì dạy đỡ). Làm được là bài biến mất. Bài không cơ bản tự ẩn sau 45 giây. |
| Mũi tên mục tiêu | Chỉ tới bước tiếp theo của nhiệm vụ chính kèm khoảng cách, ra mép màn hình khi mục tiêu ở ngoài tầm nhìn. Trong Bí Cảnh, mũi tên chỉ tới việc kế tiếp của tầng. |
| Màn hình chính | Chọn độ khó ngay trên nút vào game. Mặc định cho người mới là Phàm Nhân. |
| HUD | Mỗi nút ghi phím bên dưới. Ô chưa mở khóa được ẩn đi. |

Người chơi có bản lưu cũ đã qua phần nhập môn không phải học lại các bài cơ bản.

## Sổ Tu Luyện [Tab]

| Tab | Nội dung |
|---|---|
| Nên làm gì | Danh sách việc đáng làm nhất lúc này, mỗi việc có nút đi thẳng tới chỗ làm |
| Nhân vật | Chiến lực, 8 chỉ số, thuộc tính, bảng cảnh giới |
| Luyện đan | Túi đan, 8 đan phương, nơi tìm từng nguyên liệu |
| Phần thưởng | 4 nhật khóa mỗi ngày kèm rương, 14 thành tựu 4 mốc, danh hiệu |
| Cách chơi | 7 trang hướng dẫn, nút tắt gợi ý và nút học lại |

## Luật

- **Thuộc tính**: 3 điểm mỗi cấp, tối đa 60 điểm một loại. Lực Đạo (công), Căn Cốt (sinh lực), Hộ Thể (thủ), Ngộ Tính, Linh Căn. Cả đội dùng chung. Tẩy Tủy Đan trả lại toàn bộ điểm.
- **Luyện đan**: 5 bậc. Bậc cao mở đan phương mới, kéo dài đan dược và tăng tỉ lệ ra gấp đôi. Đan tăng lực kéo dài 5 phút ở bậc 1.
- **Nhật khóa**: 4 việc chọn từ 9 loại theo ngày trên máy người chơi. Làm xong cả 4 được rương lớn.
- **Thành tựu**: mốc cuối cho danh hiệu. Chỉ danh hiệu đang đeo mới cộng chỉ số.

## Code

| Phần | Nơi |
|---|---|
| Luật thuần, có test | `src/core/cultivation/` |
| Nối vào game | `src/systems/progression/CultivationSystem.ts`, `GuideSystem.ts`, `advice.ts` |
| Giao diện | `src/ui/panels/CultivationWindow.ts`, `GuideOverlay.ts` |
| Nội dung trang hướng dẫn | `src/data/handbook.ts` |
| Test | `tests/cultivation.test.ts` |

Thêm bài học: thêm một dòng vào `LESSONS`, trong đó `when` là lúc hiện và `on` là tín hiệu hoàn thành. Tín hiệu mới gửi bằng `guide.note(...)`.

## Sửa kèm

- Đá viền phòng Bí Cảnh dày tới 7 m trong khi tường va chạm chỉ 0,9 m, nên camera và nhân vật chui vào đá. Đá giờ chỉ nhô tối đa 1,3 m tính từ đường tường.
- Tên vùng, thông báo và thanh máu Boss không còn bị hàng nút che ở cửa sổ hẹp hơn 1500 px.

## Chưa làm

- Chưa cho người mới thật chơi thử. Việc kiểm tra mới chạy bằng kịch bản tự động.
- Chữ trên bảng nhiệm vụ của Bí Cảnh chưa có bản tiếng Anh.
