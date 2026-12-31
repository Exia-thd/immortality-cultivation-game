# Design

## Context

Vị trí hoang dã do `generateWildSites` sinh ra từ ô lưới, mã của chúng nằm trong save và được bộ sinh nhiệm vụ phụ dùng để chọn trại. Đợt 1 của review tháng 12 đã có cơ chế trại tự gọi thêm quái khi nhiệm vụ trỏ vào. Phụ thuộc `phase-9-ground-foliage`.

## Goals / Non-Goals

**Goals:** chứng minh công thức trên một vùng, viết theo dữ liệu để nhân ra được. **Non-Goals:** đổi cốt truyện; vùng khác, trừ luật bay và thể lực áp cho cả 18 vùng.

## Decisions

**1. Trại nghỉ thay vì xóa trại.** Giữ nguyên danh sách và mã điểm. Thêm hàm thuần `siteActivity(zone, site)` trả về kiểu trại hoặc `dormant`. Trại nghỉ không có quái, chỉ còn dấu tích; nhiệm vụ trỏ tới thì thức bằng cơ chế gọi quái sẵn có. Xóa trại sẽ làm hỏng nhiệm vụ trong save.

**2. Thử luyện là bảng luật thuần.** Mỗi kiểu một tệp trong `src/core/trials/` với `generate(seed)`, `step` và `isSolvable`; phần hình ở `src/systems/world/trials/`. Kiểu mới lấy chỗ từ hai kiểu cũ và một phần trại nghỉ. Mã cũ giữ nguyên nên phần thưởng đã nhận không nhận lại được.

**3. Quyền bay.** Lưu `flightZones` trong tiến trình. Khi thiếu trường này, suy ra từ điểm dịch chuyển đã mở. Vùng khởi đầu mở bằng đài trung tâm, đặt trên tuyến hướng dẫn. Phương án chỉ theo cảnh giới bị loại vì người chơi có thể kẹt lâu mà không có cách tự mở.

**4. Nợ thể lực khi bay.** Trạng thái khinh công thêm phần thể lực đã tiêu do bay, hồi tối đa 12 điểm mỗi giây. Nhảy và chạy nước vẫn hồi 28 điểm mỗi giây.

**5. Dẫn đường.** Lộ trình gió dùng lại mục tiêu của `GuideSystem`. Mặt nạ bản đồ lưu theo mã đài, không lưu ảnh.

**6. Bố cục Thanh Vân.** Giữ tọa độ của trưởng lão, cổng, nhiệm vụ chính và làng; dời núi, rừng, công trình và đường quanh chúng. Tầm nhìn kiểm tự động bằng cách dò tia trên hàm chiều cao.

## Risks / Trade-offs

- [Người chơi hụt vì mất bay sớm] → đài trung tâm mở được trong vài phút đầu; chơi thử trước khi nhân rộng.
- [Hai phe quái đánh nhau tốn CPU] → chỉ chạy trong 80 m quanh người chơi, tối đa một trại một lúc.
- [Nhiệm vụ săn thiếu quái] → chạy lại test chống kẹt trên mọi nhiệm vụ săn của 18 vùng.

## Migration Plan

Trường save mới đều có giá trị mặc định suy từ dữ liệu cũ. Quay lại bản trước thì trường lạ bị bỏ qua, không mất tiến trình.
