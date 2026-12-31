# Proposal

## Why

Thanh Vân có 1.372 điểm hoang dã nhưng 63% là trại thường, cả game chỉ có hai kiểu thử luyện, và bay bỏ qua được mọi địa hình. Làm một vùng thật tốt để chốt chuẩn trước khi nhân ra 17 vùng.

## What Changes

- Làm lại bố cục lõi và điểm đến của Thanh Vân theo quy tắc tam giác.
- Trại quái ít hơn và có năm kiểu; trại nghỉ thức dậy khi nhiệm vụ cần.
- Thêm năm kiểu thử luyện, nâng tổng số lên bảy; một phần gắn với Linh Mạch.
- **BREAKING**: bay phải mở khóa theo vùng, và thể lực hồi chậm hơn sau khi bay. Save cũ giữ quyền bay ở vùng đã tới.
- Bản đồ mở dần bằng đài vọng cảnh; gió dẫn đường, mũi tên thành tùy chọn.

## Capabilities

### New Capabilities
- `zone-composition`: bố cục, tầm nhìn và điểm đến của một vùng.
- `wild-activities`: trại quái và thử luyện ngoài hoang dã.
- `flight-access`: quyền bay theo vùng và thể lực khi bay.
- `exploration-guidance`: mở bản đồ và dẫn đường.

### Modified Capabilities

Không có.

## Impact

- `src/data/zones/sanctuary.ts`, `src/core/wildSites.ts`, `poiTrials.ts`, `qinggongPhysics.ts`, `saveSystem.ts`
- `src/systems/world/PoiSystem.ts`, `src/systems/progression/GuideSystem.ts`, giao diện bản đồ và cài đặt
- Save thêm trường có giá trị mặc định. Mọi chữ mới có tiếng Việt và tiếng Anh.
