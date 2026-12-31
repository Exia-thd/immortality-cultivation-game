# visual-capture Specification

## Purpose

Cho phép người phát triển chụp và đo cùng những góc máy sau mỗi thay đổi, để nghiệm thu hình ảnh bằng bằng chứng.

## Requirements

### Requirement: Chụp góc cố định
Bản dev SHALL chụp được ba góc cố định cho mỗi vùng trong 18 vùng, với cùng giờ trong ngày và cùng thời tiết.

#### Scenario: Chụp một vùng
- **WHEN** người phát triển yêu cầu chụp một vùng
- **THEN** hệ thống trả về ba ảnh không có giao diện, đặt tên theo vùng và góc

### Requirement: Ghi số đo kèm ảnh
Mỗi ảnh SHALL đi kèm FPS, số lệnh vẽ, số tam giác, tỉ lệ điểm cháy sáng, mức đồ họa và tên card đồ họa.

#### Scenario: Xem số đo
- **WHEN** một lượt chụp hoàn tất
- **THEN** có một bảng số đo với một dòng cho mỗi ảnh

### Requirement: Không có trong bản phát hành
Bản phát hành SHALL không chứa công cụ chụp.

#### Scenario: Đóng gói
- **WHEN** đóng gói bản phát hành
- **THEN** không có tệp nào của công cụ chụp trong thư mục đầu ra
