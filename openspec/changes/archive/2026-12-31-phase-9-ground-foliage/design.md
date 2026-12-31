# Design

## Context

`getZoneTerrainHeight` nội suy trên đúng lưới 10,9 m mà mặt đất dùng để vẽ. Làng, 18 bộ điểm hoang dã và nhiệm vụ phụ đều chọn chỗ bằng hàm này, và mã của chúng nằm trong save. Đổi hàm này là đổi chỗ nội dung.

## Goals / Non-Goals

**Goals:** thêm chi tiết mà không dời nội dung. **Non-Goals:** đào hang hoặc mái đá chìa ra; đổi lõi 900 m của các vùng.

## Decisions

**1. Tách hai hàm chiều cao.** `getZoneTerrainHeight` giữ nguyên và chỉ dùng để chọn chỗ. Hàm mới `getZoneSurfaceHeight` = chiều cao cũ + lớp chi tiết, dùng để vẽ, va chạm và đặt vật theo chiều dọc. Lớp chi tiết giảm về 0 ở lõi 900 m, làng, cổng, đường và quanh mỗi điểm nội dung. Phương án làm mịn thẳng lưới cũ bị loại vì sẽ dời 1.300 điểm mỗi vùng.

**2. Ba mức lưới.** Ô 500 m chia ô con 125 m: bước 2 m trong 150 m, 5 m trong 400 m, xa hơn giữ 10,9 m. Mép ô có váy đất che khe. Dựng qua `workQueue` sẵn có. Va chạm luôn đọc hàm `getZoneSurfaceHeight`, nên không phụ thuộc mức đang vẽ.

**3. Trộn lớp trong shader hiện có.** Mở rộng `applySlopeTerrainShader`: gộp ảnh nền sẵn có (cỏ, đất, đá, sỏi, tuyết) vào một `DataArrayTexture` để chỉ tốn 2 đơn vị ảnh, vì bóng ba lớp đã dùng thêm hai. Vách đá chiếu ba mặt, chỉ ở chỗ dốc.

**4. Cỏ theo cụm.** Giữ vòng cỏ instanced quanh người chơi. Nhiễu ô Voronoi quyết định cụm: chiều cao, hướng, màu và loại lá. Loại chỗ mọc bằng độ dốc, mặt nước và mặt nạ đường mòn.

**5. Cây và đá.** Ưu tiên dựng bằng code như bụi trúc ở Phase 4: tán lá thẻ hướng pháp tuyến cầu, đá khối vát cạnh. Cách này không vướng giấy phép. Chỉ tải mô hình ngoài khi là CC0.

## Risks / Trade-offs

- [Vật lơ lửng hoặc lún] → test so chiều cao đặt vật với mặt đất ở mọi loại nội dung của 18 vùng.
- [Dựng ô 2 m gây khựng] → chia việc qua hàng đợi; đo khung dài nhất khi bay nhanh.
- [Quái và người bị kẹt ở vách] → chi tiết không tạo dốc vượt ngưỡng đi được trong 30 m quanh trại và đường.
