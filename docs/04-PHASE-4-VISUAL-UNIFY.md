# Phase 4 · Visual Unify

> Thời lượng: ~1 tháng · Ưu tiên: trung bình
> Phụ thuộc: Phase 2 (`RenderSystem`, `AvatarSystem` tách riêng), Phase 3 (layout + landmark đã cố định)
> Quyết định đã chốt: **giữ cả 53 hero** mix style; thống nhất bằng shader chung + Outfit Filter, không cắt hero.

## 1. Vấn đề gốc

Cảm giác "xấu" không đến từ thiếu hiệu ứng — pipeline đã có GTAO, bloom, SMAA, ACES, color grade. Nó đến từ **thiếu thống nhất**:

1. **Hướng style lưng chừng**: `applyGenshinCharacterShader` ([stylizedShaders.ts:155](../01-TongMonTruTinh/web-3d-rpg/src/engine/stylizedShaders.ts#L155)) mang tên Genshin nhưng comment ghi "Realistic Cinematic PBR … Where Winds Meet / Black Myth: Wukong style". Terrain shader ghi "Mondstadt / Liyue aesthetic". Nhân vật anime VRM đứng trên nền PBR → trông như dán vào.
2. **Asset nhiều nguồn**: KayKit, Quaternius, Sketchfab, VRM, Poly Haven — khác độ chi tiết, palette, tỉ lệ texel.
3. **Mờ xa không đồng bộ**: terrain có aerial perspective riêng, mờ tới 72% trong khoảng 130–760 m ([stylizedShaders.ts:313-324](../01-TongMonTruTinh/web-3d-rpg/src/engine/stylizedShaders.ts#L313-L324)); còn cây, kiến trúc, đảo bay chỉ có `FogExp2` density ~0.001 → ở 500 m mờ ~22%. Núi xa đã nhạt nhưng cây và chùa trên núi vẫn rõ nét → cảm giác dán lên.
4. **53 hero mix style** (JK, Hanfu, Bikini, Cyberpunk…) xuất hiện cạnh nhau ngay từ màn chọn hero.

## 2. Hướng chọn: Stylized Anime Xianxia

Chọn **stylized (toon/cel) có màu thủy mặc** làm style chính, vì:

- Phần lớn 53 hero là VRM anime → toon là style "tự nhiên" của chúng.
- Toon che được chênh lệch chất lượng asset (outline + ramp làm phẳng chi tiết thừa).
- Hợp chủ đề tiên hiệp (tranh thủy mặc, mây, núi lớp).
- Benchmark cùng hướng: Genshin, Honkai Star Rail, Wuthering Waves (phần nhân vật), Tower of Fantasy.

Không bỏ PBR hoàn toàn: **địa hình và kiến trúc giữ PBR nhưng "nhuộm" stylized** (ramp ánh sáng, giảm specular, tăng màu ambient) để cùng ngôn ngữ với nhân vật.

### Definition of Done

- [ ] 100% nhân vật (53 hero, NPC, quái) dùng một `ToonCharacterMaterial` thống nhất
- [ ] Outline cho nhân vật, quái, prop lớn
- [ ] Môi trường dùng terrain/foliage shader cùng bảng màu zone
- [ ] Fog lớp + aerial perspective; núi ở 500 m+ tách được 3 lớp màu
- [ ] God rays ở bamboo_forest và peach_valley
- [ ] Outfit Filter "Thuần Tiên Hiệp / Tất Cả" hoạt động ở màn chọn hero và wardrobe
- [ ] Preset `balanced` ≥ 55 FPS trên GPU tích hợp (Intel Iris Xe / UHD 7xx) ở 1080p, sanctuary
- [ ] Bộ 10 ảnh mốc (chụp ở Phase 2 bước 0) có bản "sau" để so sánh

## 3. Hạng mục kỹ thuật

### 3.1 Toon character material

Không thay toàn bộ material (tránh mất texture/morph/skin). Dùng cùng kỹ thuật `onBeforeCompile` đang dùng trong `applyGenshinCharacterShader`, nhưng thay khối ánh sáng:

- **Diffuse ramp 3 bậc**: sáng / bán bóng / bóng, biên mềm `smoothstep` rộng ~0.04. Màu bóng **không phải đen** mà là màu da/vải dịch sang tím-lam nhẹ (bảng shadow tint theo zone).
- **Rim light** giữ từ shader cũ, nhưng cắt cứng hơn (band).
- **Specular tóc**: dải sáng anisotropic giả cho tóc (theo tên material chứa `hair`, đã có hàm phân loại material trong `outfitApplier.ts`).
- **Mặt**: tắt bóng đổ lên mặt, dùng SDF đơn giản theo hướng mặt trời so với hướng đầu để tránh bóng loang lổ (vấn đề phổ biến của VRM dưới đèn PBR).
- **Emission** giữ cho mắt, trang sức, vũ khí.

Đổi tên: `applyGenshinCharacterShader` → `applyToonCharacterShader`. Giữ `customProgramCacheKey` ổn định để không tăng số shader program.

### 3.2 Outline

Hai lựa chọn — làm **A**, để B cho `ultra`:

| | Kỹ thuật | Chi phí | Ghi chú |
|---|---|---|---|
| A | Inverted hull (mesh nhân bản, back-face, đẩy theo normal) | +1 draw/mesh nhân vật | Ổn định, hợp skinned mesh; độ dày theo khoảng cách camera |
| B | Post-process edge (depth + normal Sobel) | 1 pass full-screen | Áp cho cả môi trường; chỉ bật ở `ultra` |

Chỉ outline nhân vật, quái, NPC, vũ khí và prop > 2 m. Không outline cỏ/cây nhỏ.

### 3.3 Môi trường

| Hạng mục | Việc |
|---|---|
| Terrain | Giữ `applySlopeTerrainShader` (đã có chống lặp texture, vách đá theo độ dốc, viền bờ ướt); thêm ramp ánh sáng giống nhân vật và dải theo độ cao (cỏ → đá → tuyết/tro tùy zone) — phần này shader hiện chưa có |
| Foliage | Giữ `applyFoliageWindShader`; thêm màu gradient gốc → ngọn và translucency giả khi ngược sáng |
| Cỏ | Đã instanced; thêm màu theo noise lớn (mảng cỏ đậm/nhạt) để tránh đơn sắc |
| Kiến trúc | Giảm metalness, tăng saturation mái ngói, ramp ánh sáng |
| Nước | Giữ `waterShader`; thêm foam viền bờ dựa trên khoảng cách sông (`getZoneRiverDistance` có sẵn) |

### 3.4 Không khí và ánh sáng

| Hạng mục | Việc |
|---|---|
| Fog + aerial perspective | Đưa đoạn aerial perspective đang chỉ có trong terrain shader ra thành **một shader chunk dùng chung** (thay `fog_fragment`) cho terrain, cây, kiến trúc, đảo bay, quái — cùng đường cong khoảng cách và cùng màu chân trời. Thêm height fog cho thung lũng. Đây là thay đổi nhỏ nhưng ảnh hưởng lớn nhất tới cảm giác "dán" |
| God rays | Pass radial blur từ vị trí mặt trời trên mask độ sáng, half-res; bật ở bamboo_forest, peach_valley và khi `balanced`+ |
| Mây | Lớp mây biển (sea of clouds) dưới các plateau cao và đảo bay — billboard instanced, chỉ 1 draw call |
| Bảng màu | Mỗi zone một file palette: sky, fog, shadow tint, rim, ambient — thay các hex rải rác trong `OPEN_WORLD_REGIONS` |
| Color grade | Giữ `createGenshinColorGradePass`, đổi tên; thêm LUT 3D mỗi zone |

### 3.5 Hiệu năng

| Việc | Lý do |
|---|---|
| Nén texture KTX2 (Basis) cho terrain/scenery | Giảm VRAM và thời gian tải zone |
| LOD 2 bậc cho cây/kiến trúc qua `THREE.LOD` | Zone 2 × 2 km, cây xa không cần full mesh |
| Impostor billboard cho cây > 300 m | Đã có instanced, thêm bậc impostor |
| Ngân sách draw call: ≤ 350 ở balanced | Đo bằng `renderer.info.render.calls`, hiển thị trong debug overlay |
| Giữ pool 2 torch light | Tránh recompile shader (ràng buộc hiện có) |
| Theo dõi WebGPU renderer của Three.js | Không chuyển trong phase này; ghi lại để đánh giá khi Three.js nâng cấp |

## 4. 53 hero: Outfit Filter

Không cắt hero. Thêm bộ lọc theo **tag phong cách** vào mỗi hero (field mới trong data hero sau khi tách ở Phase 2):

```ts
type StyleTag = 'xianxia' | 'wuxia' | 'anime_school' | 'modern' | 'summer' | 'fantasy' | 'cyber';
```

| Chế độ | Hiện |
|---|---|
| **Thuần Tiên Hiệp** (mặc định cho người chơi mới) | `xianxia`, `wuxia` |
| **Tất Cả** | 53 hero |

Áp dụng tại: màn chọn hero, modal đội hình, wardrobe. Lưu lựa chọn trong localStorage.

Hero ngoài tag tiên hiệp có thể **mở khóa qua quest companion** (Phase 1 Q5) → vừa giữ hết hero, vừa không làm người chơi mới lạc tông ở phút đầu.

Bổ sung nhỏ cho đồng bộ: mọi hero nhận cùng bộ hiệu ứng aura cảnh giới và cùng shader → dù trang phục khác, ánh sáng/viền/màu bóng giống nhau.

## 5. UI

Phần nhìn thấy nhiều nhất nhưng hay bị bỏ quên:

- Một font tiêu đề kiểu thư pháp + một font thân dễ đọc (hỗ trợ tiếng Việt có dấu).
- Khung modal họa tiết mây/cuộn giấy thay khung bo góc mặc định.
- Bộ icon skill thống nhất (hiện dùng emoji `⚔️ 🔥 🌊` trong data hero → thay bằng icon SVG cùng nét).
- Toast ngắn lại: nhiều toast hiện dài 1–2 dòng kèm mô tả kỹ thuật ("Shadow 2K · Filmic Bloom · 4.2k cỏ") → rút còn tên preset.

## 6. Task breakdown

| # | Task | Ngày |
|---|---|---|
| 4.1 | Palette file mỗi zone, gom hex rải rác | 1 |
| 4.2 | `applyToonCharacterShader` (ramp, rim, tóc, mặt) | 3 |
| 4.3 | Inverted hull outline + độ dày theo khoảng cách | 1.5 |
| 4.4 | Áp shader cho 53 hero + quái + NPC, sửa material lỗi riêng lẻ | 3 |
| 4.5 | Terrain ramp + blend độ cao | 1.5 |
| 4.6 | Foliage gradient + translucency, cỏ theo noise | 1 |
| 4.7 | Height fog + aerial perspective chung | 1.5 |
| 4.8 | God rays pass | 1.5 |
| 4.9 | Sea of clouds | 1 |
| 4.10 | LUT color grade mỗi zone | 1 |
| 4.11 | Outfit Filter + style tag 53 hero | 1 |
| 4.12 | UI font, khung modal, icon SVG | 3 |
| 4.13 | KTX2 + LOD + impostor | 2 |
| 4.14 | Edge outline post-process (ultra) | 1 |
| 4.15 | Đo hiệu năng, so ảnh mốc, chỉnh | 2 |
| | **Tổng** | **~26 ngày** |

## 7. Test

1. Mọi hero load xong có material đã patch toon (kiểm tra cờ `userData`)
2. Số shader program sau khi đi qua 6 zone không tăng quá ngưỡng (đọc `renderer.info.programs.length`)
3. Outfit Filter: chế độ Thuần Tiên Hiệp chỉ trả hero có tag tương ứng; Tất Cả trả 53
4. Palette mỗi zone đủ trường
5. Đổi preset đồ họa không rò rỉ render target (đếm trước/sau)

## 8. Rủi ro

| Rủi ro | Giảm thiểu |
|---|---|
| Một số VRM/Sketchfab có material lạ, patch không ăn | Danh sách ngoại lệ theo modelKey; fallback giữ shader cũ cho model đó |
| Outline làm tăng draw call gấp đôi cho nhân vật | Chỉ nhân vật trong 60 m có outline; xa hơn tắt |
| Bug ANGLE D3D11 với FBO (đã gặp) khi thêm pass god rays | Pass mới dùng cùng cấu hình HalfFloat non-MSAA như composer hiện tại; test trên Intel UHD trước khi merge |
| Đổi style làm người chơi cũ hụt hẫng | Giữ preset "Classic" (shader cũ) trong menu đồ họa 1 phiên bản |
