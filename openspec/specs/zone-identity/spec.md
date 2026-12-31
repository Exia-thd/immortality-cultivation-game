# zone-identity Specification

## Purpose

Đặt chuẩn tối thiểu để mỗi vùng trong 18 vùng có hình ảnh và cách chơi riêng, không chỉ khác màu.

## Requirements

### Requirement: Điểm đến không trùng nhau
Mỗi vùng trong 18 vùng SHALL có bố cục điểm đến và một mốc lớn không dùng lại ở vùng khác.

#### Scenario: So các vùng
- **WHEN** so công trình và vị trí tương đối ở điểm đến của hai vùng bất kỳ
- **THEN** hai bố cục khác nhau và mốc lớn khác nhau

### Requirement: Thử luyện theo cơ chế vùng
Mỗi vùng SHALL có ít nhất hai thử luyện chỉ giải được bằng cơ chế riêng của vùng.

#### Scenario: Vùng dung nham
- **WHEN** người chơi ở Xích Diễm Hỏa Cốc làm thử luyện của vùng
- **THEN** phải canh dung nham hạ để tới đích

### Requirement: Tỉ lệ hoạt động chung
Ở mọi vùng, trại thường đang hoạt động SHALL không quá 35% tổng số điểm hoang dã đang hoạt động.

#### Scenario: Đếm 18 vùng
- **WHEN** đếm điểm hoang dã đang hoạt động của từng vùng
- **THEN** không vùng nào có trại thường vượt 35%

### Requirement: Đạt chuẩn ảnh
Ba góc nghiệm thu của mỗi vùng SHALL đạt chuẩn cháy sáng, chất liệu nền và độ sáng của đá đã nêu cho thế giới mở.

#### Scenario: Chụp nghiệm thu
- **WHEN** chụp 54 góc sau khi xong
- **THEN** mọi ảnh đạt các ngưỡng đó
