# Phase 5 · Hiệu ứng chiến đấu

> Kiểm tra ngày 2026-12-26 trên nhánh `feat/roadmap-phases`. Phần 1 (giật khung hình) **đã sửa**. Phần 2–6 là kế hoạch; bước 5.1–5.3 **đã xong**.

## 1. Giật và đứng khung hình — đã sửa

Đo từng khung hình khi chạy, đánh, tung chiêu, đổi nhân vật (GTX 970M, 1904×1072, preset Cân bằng). Các lần đo trước chỉ lấy FPS trung bình lúc đứng yên nên không thấy lỗi này.

| Nguyên nhân | Cách sửa |
|---|---|
| Mỗi mảnh quần áo giữ một bản sao bộ xương: 6 nhân vật có 103 bộ, gần 15.000 khớp tính lại mỗi khung | `engine/rigClone.ts`: các mảnh dùng chung một bộ xương |
| Shader của hiệu ứng bị xóa khi hiệu ứng tắt, lần đánh sau biên dịch lại | `engine/shaderStability.ts`: `ProgramKeeper`, `releaseMaterial` |
| Hiệu ứng, model đồng đội và quái chỉ nạp khi gặp lần đầu | `systems/render/WarmupSystem.ts`: nạp và vẽ thử sau màn hình tải |
| Vật liệu dùng chung giữa mesh thường và mesh instanced bị tra lại shader ở mỗi lần vẽ | `separateMaterialKinds`, `instancedTwin`, vật liệu đổ bóng riêng theo loại |
| three.js tính khung bao theo từng đỉnh cho mỗi nhân vật mới | `useRestBounds` |
| Cuối màn tải vẽ thẳng ra màn hình, biên dịch thêm một bộ shader chỉ dùng một khung | Vẽ qua `renderScene`, biên dịch song song bằng `compileScene` |
| HUD làm mờ nền (`backdrop-filter`) và di chuyển số sát thương bằng `left/top` | Bỏ làm mờ, di chuyển bằng `transform` |
| Hit-stop của phản ứng nguyên tố nối nhau khi trúng nhiều quái, trông như treo máy | `GameApp.hitStop`: đòn nhẹ cách nhau ít nhất 0,6 giây |

| Số đo | Trước | Sau |
|---|---|---|
| CPU của khung nặng nhất, sơn môn | 949 ms | 31 ms |
| CPU của khung nặng nhất khi đổi nhân vật | 787 ms | 30 ms |
| Khung hình trung vị khi đứng yên, sơn môn | 17,2 ms | 12,6 ms |
| Shader biên dịch giữa trận, một vòng đánh | 33 | 1 |
| Nạp vùng núi lửa | 22,5 giây (lúc đang sửa, đã gồm nạp trước) | 7,3 giây |

Bản exe, cửa sổ 1520×825, chạy, chém và né bằng phím thật, không có quái: 75–98 FPS (kỹ năng còn khóa theo nhiệm vụ nên chưa đo trên exe); lần mở thứ hai khung chậm nhất 22 ms.

**Còn lại:** ở lần mở đầu tiên sau khi cài, trình duyệt biên dịch shader cho giao diện HTML và có thể khựng 0,1–0,3 giây khi một kiểu giao diện mới hiện ra. Trong lần thử exe, lần mở thứ hai không còn khung nào quá 50 ms.

## 2. Hiệu ứng: đang sai ở đâu

Ảnh chụp ở 25% và 60% thời lượng: [chiêu thường](images/phase5-hieu-ung-chieu-thuong.jpg) · [tuyệt kỹ](images/phase5-hieu-ung-tuyet-ky.jpg).

| # | Mức | Vấn đề | Bằng chứng |
|---|---|---|---|
| V1 | 🔴 | **Lộ khối hình học thô.** Ấn Long Đế là hộp vàng, mưa kiếm và băng là hình nón, tia lửa là hình thoi, rồng nước là các vòng tròn | 46 vật liệu trơn trong `shaderVfx.ts`, không cái nào có texture |
| V2 | 🔴 | **Sai nguyên tố.** 8/11 loại kỹ năng (130/159 kỹ năng) gọi hiệu ứng sét viết cứng. Hồi máu, khiên, lướt chém đều ra tia điện | `CombatSystem.castSkill` |
| V3 | 🔴 | **Lóa trắng.** Cộng sáng chồng nhiều lớp trên nền sáng làm mất màu; tuyệt kỹ phủ kín màn hình, che cả nhân vật lẫn quái | Ảnh tuyệt kỹ: `phoenix_empress`, `sunflower` |
| V4 | 🟠 | **Tuyệt kỹ giống nhau.** 36 loại chỉ có 23 hàm vẽ, và cả 23 dùng chung một vòng sàn | `createGlowingRuneDomain` |
| V5 | 🟠 | **Không có nhịp.** Hiệu ứng hiện đủ ngay, rồi mờ dần. Thiếu tụ lực, bùng nổ và tàn dư | Khung 25% và 60% gần như giống nhau |
| V6 | 🟠 | **Vết chém yếu.** Là vành khuyên nằm ngang, không bám đường lưỡi đao | `createShaderSlashArc` |
| V7 | 🟠 | **Trúng đòn nhạt.** Mọi vũ khí và nguyên tố ra cùng một chùm hình thoi | `spawnBurst`, gọi 41 chỗ |
| V8 | 🟠 | **Cảnh báo đòn khó đọc.** Chỉ có viền mảnh, phẳng, dễ chìm vào dốc | `TelegraphVfx.ts` |
| V9 | 🟡 | **Cắt cứng vào mặt đất và nhân vật**, lộ đường giao | Không có làm mềm theo độ sâu |
| V10 | 🟡 | Mỗi lần đánh vẫn tạo và hủy mesh | Không có pool |

## 3. Hướng chọn

Cùng phong cách với nhân vật đã làm ở Phase 4: **mảng màu rõ, viền sắc, nét mực**, không dùng ánh sáng mờ kiểu tả thực. Bốn quy tắc cho mọi hiệu ứng:

1. **Ba nhịp:** tụ lực → bùng nổ → tàn dư. Phần sáng nhất kéo dài tối đa 0,12 giây.
2. **Ba tông màu:** lõi sáng, màu nguyên tố, rìa đậm. Chỉ lõi được cộng sáng; phần còn lại trộn thường để giữ màu trên nền sáng.
3. **Không che trận đấu:** nhân vật và quái luôn nhìn thấy. Hiệu ứng phủ tối đa 35% màn hình sau nhịp bùng nổ.
4. **Nhìn là biết nguyên tố**, kể cả khi tắt màu.

| Nguyên tố | Hình dáng | Chuyển động | Tàn dư |
|---|---|---|---|
| Kim | Kiếm khí, mảnh vàng sắc | Thẳng, nhanh | Vết cắt sáng trên đất |
| Mộc | Lá, dây leo, cánh hoa | Xoáy, nở ra | Lá rơi |
| Thủy | Dải nước, giọt, tinh thể băng | Cuộn, dội lại | Vũng nước, sương |
| Hỏa | Lưỡi lửa nét vẽ | Bốc lên, liếm | Tàn lửa, vết cháy |
| Thổ | Đá nứt, bụi | Trồi lên, nặng | Vết nứt, bụi lắng |

Sét chỉ dành cho chiêu và hero có chủ đề lôi.

## 4. Các bước

### Bước 5.1 · Nền tảng — xong 26/12/2026
- Bộ phát hạt instanced: một lần vẽ cho mỗi loại hạt, dùng pool, không tạo mesh khi đánh (V10).
- Một shader hiệu ứng chung: texture nhiễu cuộn, tan dần theo ngưỡng, dải ba tông màu, mềm theo độ sâu (V9).
- Atlas nét vẽ (khói, lửa, lá, giọt nước, mảnh đá, vệt kiếm) sinh bằng code, cộng 12 texture CC0 đã có trong `public/textures/vfx`.
- Trang thử hiệu ứng chỉ có ở bản dev: chọn hiệu ứng, tua thời gian, chụp ảnh.

### Bước 5.2 · Đòn cơ bản và trúng đòn — xong 26/12/2026
- Vệt chém bám đường đi thật của lưỡi đao (V6); chém nặng thêm nét mực.
- Trúng đòn theo nguyên tố và độ mạnh: thường, chí mạng, phá thế (V7).
- Đỡ, né hoàn mỹ, phá thế có hình riêng.

**Kết quả 5.1 và 5.2** · [ảnh sau khi làm](images/phase5-sau-buoc-5-2.jpg)

- **Animation bị cắt (lỗi mới tìm ra).** Đòn 1 vung ra sau lưng; đòn kết thúc và chuột phải dừng khi còn đang lấy đà, nên nhát chém không bao giờ hiện ra. Nay mỗi đòn phát từ ngay trước nhát chém (`data/attackSwings.ts`), dưới 0,12 giây sau khi bấm; vệt chém dùng cùng góc, độ nghiêng và thời điểm với lưỡi đao.
- Hạt: một lần vẽ cho **mọi** loại, chuyển động tính trên GPU. Vệt chém, vòng sóng, vết nứt dùng lại mesh có sẵn. Chém, trúng đòn, đỡ, né, phá thế không tạo vật thể nào.
- Mọi chỗ gọi `spawnShockwave` và `spawnBurst` cũng dùng hình mới.
- Trang thử: chạy `npm run dev` rồi mở `http://localhost:4100/?fx` (thêm `&zone=snow_peaks` để đổi map).
- Đánh 5 quái ở 1904×1072: đánh thường trung vị 15,6 ms (trước 22,2 ms), 95% khung dưới 25,7 ms, không biên dịch shader. Vẫn có 2 khung trên 80 ms khi giao diện mới hiện lần đầu.

**Khác plan**
- Không làm mềm theo độ sâu: cách này phải vẽ thêm một lượt độ sâu. Thay vào đó hạt được kéo về phía camera và dừng trên mặt đất.
- Chưa dùng 12 texture CC0; atlas sinh bằng code đã đủ.
- Tia báo đòn xanh/đỏ của địch để lại cho bước 5.5. Hạt năng lượng và sét của kỹ năng vẫn là hình cũ, thuộc bước 5.3.

### Bước 5.3 · Kỹ năng theo nguyên tố — xong 26/12/2026
- `castSkill` chỉ nói "loại chiêu + nguyên tố"; bảng dữ liệu `data/vfx/skillVfx.ts` quyết định hình (V2).
- 11 loại chiêu × 5 nguyên tố ghép từ khoảng 15 mảnh dùng lại, cộng biến thể lôi.

**Kết quả 5.3** · [ảnh sau khi làm](images/phase5-sau-buoc-5-3.jpg)

- `data/vfx/skillVfx.ts` có hai bảng: bộ hình của 7 nguyên tố và công thức của 11 loại chiêu (17 mảnh). Thêm kỹ năng mới không cần viết code vẽ; `engine/vfx/SkillVfx.ts` lo phần vẽ.
- Màu nguyên tố dẫn, màu riêng của từng hero chỉ làm điểm nhấn.
- Sét chỉ còn ở nguyên tố Lôi. Bộ sét cũ (`thunderVfx.ts`) đã bỏ, thay bằng nét mực trong `LightningVfx.ts`; đòn tụ lực, bão sét và sét của boss cũng đổi theo.
- Làm lại cả phản ứng nguyên tố, hạt năng lượng, đạn kỹ năng và chỗ đạn nổ. Vòng khiên đổi màu theo nguyên tố.
- Sửa luật chơi: `earth_slam` luôn gây sát thương Thổ dù chiêu thuộc Hỏa (4 kỹ năng). Nay đúng nguyên tố ghi trên chiêu.
- Tung đủ 159 kỹ năng vào 5 quái ở 1904×1072 (trình duyệt): trung vị 10,3 ms, 95% dưới 16,7 ms, không biên dịch shader game.
- Khựng khi đánh lần đầu là do trình duyệt vẽ chữ sát thương và ô hồi chiêu lần đầu. Nay giao diện chiến đấu được vẽ thử sau màn tải (`WorldOverlays.prime`): khung chậm nhất 707 → 133 ms. Ẩn giao diện thì khung chậm nhất là 32 ms.
- Bản exe, bấm phím thật, không có quái: kỹ năng 97 FPS, một khung 93 ms.

**Còn lại:** 12 ảnh trong `public/textures/vfx` không còn dùng.

### Bước 5.4 · Tuyệt kỹ
- Làm riêng cho 16 hero Thuần Tiên Hiệp trước: rồng nước có thân và đầu, phượng hoàng có cánh, mưa kiếm là kiếm thật, ấn Long Đế là ngọc tỷ có chữ (V1, V4).
- 37 hero còn lại: thay khối thô bằng bộ mảnh ở 5.3, mỗi loại tuyệt kỹ có ít nhất một điểm nhận dạng.
- Lúc tung chiêu, nền tối đi nhẹ để hiệu ứng nổi mà không cần tăng sáng (V3).

### Bước 5.5 · Địch và cảnh báo
- Vùng cảnh báo bám địa hình, có mép sáng chạy theo thời gian ra đòn (V8). Đỏ là phải né, xanh là đỡ được, kèm ký hiệu khác nhau cho người mù màu.
- Đạn, vũng độc và chiêu boss dùng chung bộ mảnh nguyên tố.

### Bước 5.6 · Cân chỉnh
- Mức hiệu ứng trong cài đặt: Đầy đủ / Vừa / Ít. Tùy chọn giảm rung và chớp.
- Khớp âm thanh với nhịp bùng nổ.

## 5. Hoàn thành khi

- [ ] Không còn hộp, nón, hình thoi trơn nào lộ ra trong ảnh chụp toàn bộ hiệu ứng
- [ ] Mỗi kỹ năng ra đúng nguyên tố; có test quét đủ 159 kỹ năng (xong) và 36 loại tuyệt kỹ (chờ 5.4)
- [ ] Sau nhịp bùng nổ, hiệu ứng phủ tối đa 35% màn hình
- [ ] Đánh 5 quái ở 1080p, preset Cân bằng, GTX 970M: 95% khung hình dưới 25 ms, không khung nào quá 50 ms do code game
- [ ] Không có shader biên dịch trong lúc đánh
- [ ] Có ảnh trước/sau cho mọi hiệu ứng

## 6. Rủi ro

| Rủi ro | Cách xử lý |
|---|---|
| 36 tuyệt kỹ là khối lượng lớn | Bộ mảnh dùng lại; ưu tiên 16 hero Thuần Tiên Hiệp |
| Trộn thường nhiều lớp gây nặng GPU | Giới hạn số hạt và số lớp theo preset |
| Hiệu ứng đẹp nhưng lệch vùng sát thương | Mọi hiệu ứng nhận bán kính thật từ dữ liệu chiêu; bật khung vùng trúng ở trang thử |
