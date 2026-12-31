# flight-access Specification

## Purpose

Quy định khi nào người chơi được bay và bay tốn gì, để địa hình có ý nghĩa mà bay vẫn là phần thưởng đáng giá.

## Requirements

### Requirement: Mở khóa bay theo vùng
Người chơi SHALL bay được ở một vùng khi đạt cảnh giới khuyến nghị của vùng hoặc đã mở đài vọng cảnh trung tâm của vùng.

#### Scenario: Chưa mở khóa
- **WHEN** người chơi bấm phím bay ở vùng chưa mở khóa
- **THEN** nhân vật không bay và màn hình cho biết cách mở khóa

#### Scenario: Mở đài trung tâm
- **WHEN** người chơi mở đài vọng cảnh trung tâm
- **THEN** bay được ở vùng đó ngay và mãi về sau

### Requirement: Save cũ giữ quyền bay
Khi tải save tạo trước thay đổi, người chơi SHALL bay được ở mọi vùng đã từng tới.

#### Scenario: Save cũ
- **WHEN** tải save cũ đã mở điểm dịch chuyển ở ba vùng
- **THEN** cả ba vùng đó bay được ngay

### Requirement: Thể lực sau khi bay
Sau khi đáp xuống, thể lực đã dùng để bay SHALL cần ít nhất 8 giây để hồi từ cạn tới đầy; thể lực dùng cho việc khác hồi như trước.

#### Scenario: Đáp xuống khi cạn thể lực
- **WHEN** người chơi bay tới cạn thể lực rồi đáp xuống
- **THEN** thể lực đầy lại sau ít nhất 8 giây

### Requirement: Không kẹt vì thiếu bay
Mọi mục tiêu cốt truyện bắt buộc SHALL tới được khi chưa mở khóa bay ở vùng đó, hoặc có đường mở khóa đi bộ tới được.

#### Scenario: Vùng mới
- **WHEN** người chơi tới một vùng chưa mở khóa bay vì cốt truyện
- **THEN** đài vọng cảnh trung tâm tới được bằng đường bộ
