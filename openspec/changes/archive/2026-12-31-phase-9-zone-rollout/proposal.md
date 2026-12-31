# Proposal

## Why

Sau khi Thanh Vân được duyệt, 17 vùng còn lại phải đạt cùng chuẩn. Nếu không, người chơi rời vùng đầu là thấy chất lượng tụt.

## What Changes

- Mỗi vùng có điểm đến riêng, một mốc lớn và địa hình có dáng riêng.
- Mỗi vùng có ít nhất hai thử luyện dùng cơ chế của chính nó.
- Tỉ lệ hoạt động mới áp cho mọi vùng.
- Bộ cây, đá và nền theo từng khí hậu.

## Capabilities

### New Capabilities
- `zone-identity`: chuẩn tối thiểu về hình ảnh và lối chơi mà cả 18 vùng phải đạt.

### Modified Capabilities

Không có.

## Impact

- `src/data/zones/*.ts`, `src/data/zones/far/*.ts`, `src/engine/world/landmarks*.ts`, các thử luyện theo cơ chế vùng
- Phụ thuộc ba thay đổi trước và việc Đạt duyệt vùng mẫu.
