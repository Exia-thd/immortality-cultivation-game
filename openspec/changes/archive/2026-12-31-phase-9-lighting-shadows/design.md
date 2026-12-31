# Design

## Context

`atmosphere.ts` vá `ShaderChunk` cho mọi vật liệu, còn địa hình, cây và nhân vật dùng `onBeforeCompile` riêng. Mặt trời là một `DirectionalLight` với khung bóng ±20 m, mật độ khoảng 2 cm mỗi điểm. Cây chỉ đổ bóng ở `ultra`; địa hình chỉ nhận bóng.

## Goals / Non-Goals

**Goals:** bóng xa mà giữ độ nét của bóng nhân vật; không đổi shader riêng của từng loại vật liệu.

**Non-Goals:** ánh sáng gián tiếp thời gian thực; WebGPU; tối ưu cho card onboard.

## Decisions

**1. Ba `DirectionalLight` cùng hướng, chỉ đèn đầu chiếu sáng.** Khung bóng ±20, ±90 và ±350 m. Hai đèn sau có cường độ 0, chỉ mang bản đồ bóng. Trong `installAtmosphere`, vá vòng lặp đèn mặt trời của `lights_fragment_begin`: tính ánh sáng một lần, chọn lớp bóng nhỏ nhất chứa điểm đang tô, trộn 10% ở mép.
- Không dùng `CSM` của Three.js: nó gán đè `onBeforeCompile` và ghi đè hai `ShaderChunk` ánh sáng.
- Không nới khung ±20 m: ở ±350 m, mỗi điểm bóng rộng 34 cm và chân nhân vật mất bóng.
- Trong hang và Bí Cảnh chỉ có một đèn mặt trời, nên nhánh ba lớp phải theo `NUM_DIR_LIGHT_SHADOWS`.

**2. Lớp xa cập nhật thưa.** Lớp gần vẽ mỗi khung. Lớp giữa mỗi 2 khung. Lớp xa khi người chơi đi quá 12 m, khi đổi giờ, hoặc khi tải thêm ô đất. Dùng `shadow.autoUpdate = false` và `needsUpdate`. Tâm khung bám theo lưới điểm bóng để không rung.

**3. Vật đổ bóng theo lớp.** Dùng `layers` của camera bóng nếu Three.js r172 cho phép; nếu không thì bật tắt nhóm vật quanh lúc vẽ. Lớp gần: mọi vật như hiện nay. Lớp giữa và xa: nhà, kiến trúc lớn, cây lớn, địa hình. Cỏ và vật nhỏ không đổ bóng xa.

**4. AO ở `balanced`.** Dùng lại `GTAOPass`, nửa độ phân giải, 4 mẫu, tắt viền mực. `ultra` giữ nguyên.

**5. Phơi sáng sửa ở bảng màu, không sửa ACES.** Đổi hệ số chung sẽ làm lệch cả 18 vùng. Chỉ chỉnh cường độ nắng, màu đất, màu sương và mật độ sương của vùng bị cháy.

## Risks / Trade-offs

- [Vượt 16 đơn vị ảnh trên vật liệu có nhiều ảnh] → đếm lúc biên dịch; hết chỗ thì vật liệu đó chỉ dùng hai lớp.
- [Biên dịch lại shader gây khựng] → số đèn cố định suốt vùng mở, biên dịch trước ở màn tải như hiện nay.
- [Số lệnh vẽ tăng] → lớp xa vẽ thưa; đo bằng công cụ chụp.
- [Đất tự đổ bóng bị sọc] → đặt `normalBias` riêng cho từng lớp.
