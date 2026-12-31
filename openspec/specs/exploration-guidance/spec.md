# exploration-guidance Specification

## Purpose

Quy định cách bản đồ mở ra và cách dẫn đường, để người chơi khám phá bằng mắt thay vì chạy theo mũi tên.

## Requirements

### Requirement: Đài vọng cảnh mở bản đồ
Mỗi vùng SHALL có ít nhất năm đài vọng cảnh; mỗi đài mở phần bản đồ quanh nó và đánh dấu điểm đáng tới nhìn thấy từ đó.

#### Scenario: Mở một đài
- **WHEN** người chơi kích hoạt đài vọng cảnh
- **THEN** phần bản đồ quanh đài hiện rõ và trạng thái được lưu

#### Scenario: Save cũ
- **WHEN** tải save tạo trước thay đổi
- **THEN** vùng đã từng tới hiện bản đồ đầy đủ

### Requirement: Mục tiêu luôn hiện trên bản đồ
Mục tiêu nhiệm vụ SHALL hiện trên bản đồ kể cả ở phần chưa mở.

#### Scenario: Mục tiêu trong phần chưa mở
- **WHEN** mục tiêu nhiệm vụ nằm ở phần bản đồ chưa mở
- **THEN** bản đồ vẫn hiện dấu mục tiêu

### Requirement: Gió dẫn đường
Khi có mục tiêu, người chơi SHALL gọi được một luồng gió bay về phía mục tiêu.

#### Scenario: Gọi gió
- **WHEN** người chơi gọi gió lúc đang có mục tiêu
- **THEN** luồng gió và cánh hoa bay về hướng mục tiêu trong vài giây

### Requirement: Mũi tên là tùy chọn
Cài đặt SHALL cho bật hoặc tắt mũi tên mục tiêu; mặc định bật ở chương hướng dẫn và trong Bí Cảnh, tắt sau đó với game mới.

#### Scenario: Save cũ
- **WHEN** người chơi có save cũ mở game
- **THEN** mũi tên vẫn bật cho tới khi họ tự tắt
