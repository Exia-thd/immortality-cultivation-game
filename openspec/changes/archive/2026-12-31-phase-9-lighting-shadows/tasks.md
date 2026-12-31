# Tasks

## 1. Công cụ chụp

- [x] 1.1 Thêm `src/dev/zoneCapture.ts` với 3 góc cho mỗi vùng, khóa giờ và thời tiết; kiểm bằng cách chụp 1 vùng ra 3 ảnh và 3 dòng số đo
- [x] 1.2 Tính tỉ lệ điểm cháy sáng; kiểm bằng unit test với ảnh mẫu toàn trắng, toàn đen và nửa trắng
- [x] 1.3 Chụp 54 ảnh mốc trước khi sửa, lưu bảng số đo vào `docs/`; kiểm đủ 54 dòng
- [x] 1.4 Chạy build và kiểm không có mã `zoneCapture` trong `dist`

## 2. Bóng ba lớp

- [x] 2.1 Vá shader chọn lớp bóng trong `atmosphere.ts`; kiểm bằng test chuỗi vá còn khớp với bản Three.js đang dùng và cảnh trong hang vẫn biên dịch
- [x] 2.2 Tạo ba đèn, bám lưới điểm bóng và lịch cập nhật; kiểm bằng unit test cho hàm bám lưới và lịch cập nhật
- [x] 2.3 Phân nhóm vật đổ bóng theo lớp, cho địa hình đổ bóng; kiểm nhà và cây cách 200 m có bóng trong ảnh chụp
- [x] 2.4 Nối với ba mức đồ họa; kiểm `fast` không có bản đồ bóng, đổi mức 10 lần không tăng số texture

## 3. AO và phơi sáng

- [x] 3.1 Bật AO nhẹ ở `balanced`; kiểm bằng ảnh chân tường trước và sau
- [x] 3.2 Chỉnh Tuyết Lĩnh và Thiên Đình, rồi 16 vùng còn lại; kiểm 54 ảnh đều có tỉ lệ cháy sáng không quá 3%

## 4. Kiểm tra chung

- [x] 4.1 Kiểm tra kiểu và toàn bộ test đạt
- [x] 4.2 Chụp lại 54 ảnh, ghép cặp trước và sau, ghi số đo và điểm khác thiết kế vào tài liệu Phase 9
