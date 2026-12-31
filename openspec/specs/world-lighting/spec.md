# world-lighting Specification

## Purpose

Quy định bóng đổ, bóng tiếp xúc và độ sáng của các vùng ngoài trời, để vật thể gắn với mặt đất và nhân vật luôn dễ nhìn.

## Requirements

### Requirement: Bóng mặt trời phủ xa
Ở mức `balanced` và `ultra`, hệ thống SHALL vẽ bóng mặt trời của kiến trúc, cây lớn và địa hình trong bán kính ít nhất 300 m quanh người chơi.

#### Scenario: Công trình ở xa
- **WHEN** người chơi nhìn một ngôi nhà cách 200 m vào ban ngày ở mức `balanced`
- **THEN** ngôi nhà có bóng trên mặt đất

#### Scenario: Mức fast
- **WHEN** người chơi chọn mức `fast`
- **THEN** hệ thống không vẽ bản đồ bóng nào

### Requirement: Chuyển lớp bóng không lộ
Bóng SHALL chuyển từ gần ra xa mà không có đường ranh nhìn thấy, và không rung khi người chơi di chuyển.

#### Scenario: Chạy qua đồng trống
- **WHEN** người chơi chạy thẳng 100 m dưới nắng
- **THEN** không thấy vệt ranh giữa các lớp bóng và mép bóng không nhấp nháy

### Requirement: Một mặt trời
Các lớp bóng thêm vào SHALL không làm đổi độ sáng của vật thể nằm ngoài bóng.

#### Scenario: So độ sáng
- **WHEN** chụp cùng một điểm không có bóng trước và sau thay đổi, cùng bảng màu
- **THEN** độ sáng trung bình lệch không quá 2%

### Requirement: Bóng tiếp xúc ở mức mặc định
Mức `balanced` SHALL có bóng tiếp xúc ở chân tường, gốc cây và đá.

#### Scenario: Chân tường
- **WHEN** người chơi đứng cạnh một ngôi nhà ở mức `balanced`
- **THEN** đường tiếp giáp tường và đất tối hơn phần đất trống

### Requirement: Cảnh không cháy sáng
Ở mọi vùng, ban ngày, phần ảnh cháy trắng SHALL không vượt quá 3% ở góc máy nghiệm thu.

#### Scenario: Vùng tuyết
- **WHEN** chụp ba góc nghiệm thu của Tuyết Lĩnh vào ban ngày
- **THEN** không quá 3% điểm ảnh có độ sáng từ 225/255 trở lên

#### Scenario: Nhân vật giữa nền sáng
- **WHEN** nhân vật đứng trên nền tuyết hoặc nền Thiên Đình
- **THEN** đường viền nhân vật nhìn rõ và sương không phủ trắng nhân vật
