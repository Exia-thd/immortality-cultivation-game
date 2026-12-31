# ground-cover Specification

## Purpose

Quy định cỏ, hoa, cây và đá phủ trên mặt đất, để cảnh có nhịp dày thưa và cùng phong cách với nhân vật.

## Requirements

### Requirement: Cỏ mọc thành cụm
Cỏ SHALL mọc thành cụm khác nhau về chiều cao, màu và hướng, có cả mảng dày và chỗ trống.

#### Scenario: Đồng cỏ
- **WHEN** người chơi nhìn một đồng cỏ rộng 60 m
- **THEN** thấy mảng dày, mảng thưa và mảng hoa thay cho cỏ rải đều

### Requirement: Cỏ không mọc sai chỗ
Cỏ SHALL không mọc trên đường mòn, vách đá, sân lát đá hoặc dưới nước.

#### Scenario: Đường mòn
- **WHEN** đường mòn đi qua đồng cỏ
- **THEN** lòng đường không có cỏ và hai bên thưa dần

### Requirement: Cây và đá cùng phong cách
Cây và đá SHALL dùng chung bảng màu của vùng; không mẫu nào gần như đen dưới nắng ban ngày.

#### Scenario: Đá dưới nắng
- **WHEN** nhìn mặt được chiếu nắng của một tảng đá vào ban ngày
- **THEN** độ sáng trung bình của mặt đó ít nhất 25% thang sáng, trừ vùng dung nham

### Requirement: Tài nguyên có giấy phép
Mọi mô hình và ảnh thêm mới SHALL có nguồn và giấy phép cho phép dùng thương mại trong bảng tài nguyên.

#### Scenario: Thêm một mô hình
- **WHEN** một tệp mô hình mới được đưa vào dự án
- **THEN** bảng giấy phép có dòng ghi nguồn, tác giả và giấy phép của nó
