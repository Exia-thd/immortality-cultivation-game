# Design

## Context

Ba thay đổi trước đã đưa luật bay, trại, thử luyện, địa hình và ánh sáng thành hệ thống dùng chung. Phần còn lại chủ yếu là dữ liệu và công trình của từng vùng.

## Goals / Non-Goals

**Goals:** làm theo nhóm, mỗi nhóm phát hành được riêng. **Non-Goals:** vùng mới, cơ chế vùng mới.

## Decisions

**1. Điểm đến là dữ liệu.** Mỗi vùng khai báo danh sách công trình và vị trí; bỏ đoạn đặt sân tròn, lư hương và tháp dùng chung trong `openWorldBuilder.ts`.

**2. Ba nhóm theo thứ tự người chơi gặp.** Nhóm 1: năm vùng cũ. Nhóm 2: Liên Hoa, Hồng Diệp, Nam Cương, Hãn Hải, Bích Hải, Thủy Tinh Giới. Nhóm 3: Long Cung, U Minh, Bồng Lai, Cửu U, Tinh Hà, Thiên Đình.

**3. Thử luyện vùng dùng lại bảy kiểu**, thêm điều kiện từ cơ chế vùng thay vì viết kiểu mới. Như vậy giữ được test giải được của từng kiểu.

**4. Cây và đá theo năm khí hậu:** ôn đới, tuyết, khô nóng, đầm lầy và biển, linh giới. Mỗi vùng đổi màu và tỉ lệ trong bộ của mình.

## Risks / Trade-offs

- [Làm nhanh, vùng lại giống nhau] → test so bố cục từng cặp và duyệt ảnh trắng đen sau mỗi nhóm.
- [Đổi vị trí làm hỏng nhiệm vụ] → giữ tọa độ trưởng lão, cổng, làng và trùm như ở Thanh Vân.
