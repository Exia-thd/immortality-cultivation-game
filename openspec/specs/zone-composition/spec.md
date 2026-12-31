# zone-composition Specification

## Purpose

Quy định cách bố trí mốc lớn, vật che tầm nhìn và điểm đến, để mỗi vùng dễ nhận ra và luôn có thứ muốn tới.

## Requirements

### Requirement: Luôn có mốc trong tầm mắt
Trong lõi 900 m của vùng đã làm lại, từ mọi điểm trên đường mòn chính người chơi SHALL nhìn thấy ít nhất hai điểm đáng tới.

#### Scenario: Đi trên đường mòn
- **WHEN** kiểm tầm nhìn từ các điểm cách nhau 25 m trên đường mòn chính của Thanh Vân
- **THEN** mỗi điểm thấy ít nhất hai mốc, đài hoặc hoạt động không bị địa hình che

### Requirement: Cảnh mở dần
Đường mòn chính SHALL có ít nhất bốn chỗ mốc lớn bị che rồi hiện ra lại.

#### Scenario: Tới mốc lớn
- **WHEN** người chơi đi bộ từ sân môn tới mốc lớn nhất
- **THEN** mốc khuất sau địa hình hoặc rừng rồi hiện lại ít nhất bốn lần trên các đường mòn chính

### Requirement: Điểm đến riêng
Điểm đến của vùng đã làm lại SHALL có bố cục không trùng với bất kỳ vùng nào khác.

#### Scenario: So hai vùng
- **WHEN** đặt ảnh trắng đen điểm đến của Thanh Vân cạnh vùng khác
- **THEN** phân biệt được bằng hình khối, không cần màu

### Requirement: Save cũ không kẹt
Khi bố cục đổi, người chơi có vị trí đã lưu nằm trong vật cản SHALL được đưa tới chỗ đứng an toàn gần nhất.

#### Scenario: Vị trí bị công trình mới chiếm
- **WHEN** tải save có vị trí nằm trong một công trình mới
- **THEN** nhân vật xuất hiện ở chỗ trống gần nhất và đi lại được
