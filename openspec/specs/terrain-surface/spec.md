# terrain-surface Specification

## Purpose

Quy định hình dáng và bề mặt đất của thế giới mở, đồng thời giữ va chạm, vị trí nội dung và save cũ đúng với thứ người chơi nhìn thấy.

## Requirements

### Requirement: Địa hình có chi tiết nhỏ
Trong bán kính 150 m quanh người chơi, mặt đất ngoài lõi 900 m SHALL thể hiện được hình khối rộng từ 4 m, gồm vách, bậc đất và bờ suối.

#### Scenario: Vách đá
- **WHEN** người chơi tới gần một sườn dốc ngoài hoang dã
- **THEN** thấy mép vách rõ ràng thay cho sườn tròn

### Requirement: Chân khớp mặt đất
Chiều cao dùng cho va chạm SHALL lệch không quá 5 cm so với mặt đất nhìn thấy gần người chơi.

#### Scenario: Đi trên nền gồ ghề
- **WHEN** nhân vật đi qua vùng có chi tiết nhỏ
- **THEN** chân không lún và không lơ lửng quá 5 cm

### Requirement: Không có khe hở
Ranh giới giữa các mức chi tiết của địa hình SHALL không để lộ khe nhìn xuyên qua.

#### Scenario: Bay qua ranh giới
- **WHEN** người chơi bay ngang qua nhiều ô đất
- **THEN** không thấy khe trời hoặc khe nền giữa các ô

### Requirement: Nội dung cũ giữ nguyên chỗ
Thay đổi địa hình SHALL giữ nguyên tọa độ ngang và mã định danh của làng, cổng, trại, nhiệm vụ và điểm hoang dã.

#### Scenario: Tải save cũ
- **WHEN** người chơi mở save tạo trước thay đổi
- **THEN** mọi nhiệm vụ đang làm trỏ đúng nơi cũ và nhân vật đứng trên mặt đất

### Requirement: Nền có nhiều lớp
Mặt đất SHALL trộn ít nhất ba chất liệu nhìn phân biệt được ở mỗi vùng, theo độ dốc, độ ẩm và đường mòn.

#### Scenario: Sườn dốc cạnh suối
- **WHEN** người chơi nhìn một sườn dốc sát mặt nước
- **THEN** thấy đá ở chỗ dốc, sỏi hoặc đất ướt sát nước và cỏ ở chỗ thoải

### Requirement: Bờ nước tự nhiên
Nơi nước gặp đất SHALL có viền bọt hoặc đất ướt, và nước nông sáng hơn nước sâu.

#### Scenario: Bờ hồ
- **WHEN** người chơi đứng ở bờ hồ
- **THEN** mép nước là đường cong mềm và màu nước đậm dần ra xa bờ
