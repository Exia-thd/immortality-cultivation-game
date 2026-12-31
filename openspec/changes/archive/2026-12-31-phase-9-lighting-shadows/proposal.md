# Proposal

## Why

Bóng mặt trời chỉ phủ ±20 m quanh nhân vật, AO chỉ có ở `ultra`, và vài vùng sáng bị cháy trắng. Cảnh xa vì vậy trông như đặt hờ trên đất. Đây là đợt có tác động lớn nhất so với công sức, xem `docs/11-PHASE-9-VISUAL-AND-MAP-PLAY.md`.

## What Changes

- Bóng mặt trời ba lớp, phủ tới khoảng 350 m ở `balanced` và `ultra`.
- AO nhẹ ở `balanced`.
- Chỉnh phơi sáng và bảng màu để nhân vật luôn tách khỏi nền ở cả 18 vùng.
- Công cụ dev chụp 54 góc cố định kèm số đo, dùng nghiệm thu mọi đợt sau.

## Capabilities

### New Capabilities
- `world-lighting`: bóng đổ, bóng tiếp xúc và độ sáng của thế giới mở theo từng mức đồ họa.
- `visual-capture`: chụp ảnh và đo hiệu năng ở các góc máy cố định để so trước và sau.

### Modified Capabilities

Không có.

## Impact

- `src/engine/atmosphere.ts`, `openWorldBuilder.ts`, `instancedFlora.ts`, `world/terrainChunks.ts`
- `src/systems/render/RenderSystem.ts`, `src/data/zones/palettes.ts`, `src/data/zones/far/*.ts`
- Thêm `src/dev/zoneCapture.ts`, chỉ nạp ở bản dev. Không thêm thư viện, không đổi save.
