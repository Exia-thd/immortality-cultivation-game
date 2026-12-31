# Proposal

## Why

Lưới địa hình có một đỉnh mỗi 10,9 m và shader tô gần như một màu cỏ, nên đồi nào cũng tròn, bờ nước gãy khúc và nửa dưới màn hình trống. Mặt đất chiếm phần lớn khung hình nên phải sửa trước khi làm bố cục.

## What Changes

- Địa hình chi tiết gần người chơi, có vách đá, bậc đất và bờ suối.
- Bốn lớp nền trộn theo độ dốc, độ ẩm và đường mòn.
- Cỏ mọc thành cụm, nhiều dáng lá, có mảng hoa.
- Bờ nước có bọt, đá ướt, lau sậy; nước đổi màu theo độ sâu.
- Thay đá gần như đen và cây trơ cành bằng bộ vẽ cùng tông.

## Capabilities

### New Capabilities
- `terrain-surface`: hình dáng và bề mặt đất, bờ nước, kèm bảo đảm về va chạm và vị trí nội dung.
- `ground-cover`: cỏ, hoa, cây và đá phủ trên mặt đất.

### Modified Capabilities

Không có.

## Impact

- `src/core/openWorldGenerator.ts`, `landNoise.ts`; `src/engine/world/terrainChunks.ts`, `stylizedShaders.ts`, `instancedGrass.ts`, `instancedFlora.ts`, `waterShader.ts`
- `src/game/questWorld.ts` và các nơi đặt vật theo chiều cao đất
- Tài nguyên mới, nếu có, phải vào `docs/10-GIAY-PHEP-TAI-NGUYEN.md`. Không đổi định dạng save.
