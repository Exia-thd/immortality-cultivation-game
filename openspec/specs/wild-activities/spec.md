# wild-activities Specification

## Purpose

Quy định các hoạt động ngoài hoang dã, để người chơi gặp nhiều kiểu việc khác nhau thay vì lặp lại trại quái.

## Requirements

### Requirement: Trại thường không áp đảo
Ở vùng đã làm lại, trại thường đang hoạt động SHALL không quá 35% tổng số điểm hoang dã đang hoạt động.

#### Scenario: Đếm điểm Thanh Vân
- **WHEN** đếm các điểm hoang dã đang hoạt động của Thanh Vân
- **THEN** trại thường chiếm không quá 35%

### Requirement: Năm kiểu trại
Trại quái SHALL có năm kiểu chơi khác nhau: có lính gác, phục kích, giữ bảo vật, tổ có chúa và hai phe giao chiến.

#### Scenario: Trại phục kích
- **WHEN** người chơi tới gần rương mồi của trại phục kích
- **THEN** quái xuất hiện quanh người chơi sau dấu hiệu báo trước

#### Scenario: Hai phe giao chiến
- **WHEN** người chơi quan sát trại hai phe từ xa
- **THEN** hai nhóm quái đánh nhau cho tới khi người chơi can thiệp

### Requirement: Trại nghỉ thức dậy vì nhiệm vụ
Trại đang nghỉ SHALL hoạt động khi một nhiệm vụ đang mở trỏ tới nó.

#### Scenario: Nhiệm vụ săn từ save cũ
- **WHEN** nhiệm vụ săn đang mở trỏ vào một trại nghỉ
- **THEN** trại có đủ quái để hoàn thành nhiệm vụ

### Requirement: Bảy kiểu thử luyện
Hệ thống SHALL có bảy kiểu thử luyện: thắp đèn, bay qua vòng, dẫn linh khí, đỡ đòn đúng nhịp, leo tháp theo gió, truy vết linh thú và giải trận pháp.

#### Scenario: Hoàn thành thử luyện
- **WHEN** người chơi hoàn thành lần đầu một thử luyện bất kỳ
- **THEN** nhận thưởng một lần và thử luyện được đánh dấu đã xong trong save

#### Scenario: Thất bại
- **WHEN** người chơi thất bại hoặc bỏ đi
- **THEN** thử luyện trở về trạng thái đầu và làm lại được ngay

### Requirement: Thử luyện không trùng nhau
Hai thử luyện cùng kiểu cách nhau dưới 1.500 m SHALL khác bố cục, và mỗi bố cục luôn giải được.

#### Scenario: So hai thử luyện gần nhau
- **WHEN** so hai thử luyện cùng kiểu trong bán kính 1.500 m
- **THEN** số phần tử, thứ tự hoặc vị trí của chúng khác nhau

### Requirement: Dùng cơ chế vùng
Ở vùng đã làm lại, ít nhất một phần ba thử luyện SHALL cần cơ chế riêng của vùng.

#### Scenario: Cổng Linh Mạch
- **WHEN** người chơi ở Thanh Vân dẫn đủ linh khí từ Linh Mạch tới cổng đá
- **THEN** cổng đá mở và phần thưởng lấy được
