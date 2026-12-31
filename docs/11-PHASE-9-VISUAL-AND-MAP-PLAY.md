# Phase 9 · Nâng chất hình ảnh và lối chơi trên map

> Dành cho: dev và người làm nội dung của đợt tiếp theo.
> Trạng thái: **đã triển khai cả 4 đợt cho 18 vùng**, ngày 2026-12-31. Kết quả ở mục 9; mục 1–8 giữ nguyên như lúc đề xuất.
> Review trên commit `3025937`, ngày 2026-12-31.

## 1. Kết luận

Plan hình ảnh cũ (Phase 4) đúng hướng: chọn anime xianxia, dùng chung shader, palette và sương mù. Nhân vật và hiệu ứng chiêu đã khá. Phần kéo chất lượng xuống bây giờ là **mặt đất, bóng đổ và bố cục cảnh**, và Phase 4 chưa đụng tới ba thứ này.

Lối chơi map cùng gốc bệnh: map rất rộng nhưng địa hình phẳng, nội dung lặp, và bay qua hết được. Vì vậy hai phần nên làm chung: sửa địa hình vừa làm cảnh đẹp hơn, vừa tạo chỗ để chơi.

**Đề xuất:** không thêm vùng mới. Làm Thanh Vân Sơn Môn thật tốt trước, duyệt bằng ảnh và chơi thử, rồi mới nhân ra 17 vùng còn lại.

## 2. Hiện trạng

![Sáu vùng cũ, preset balanced. Cột 1: điểm đến; cột 2: (300, 300); cột 3: (1800, 900)](images/phase9-hien-trang-6-vung.jpg)

![Bốn cảnh ở preset ultra](images/phase9-hien-trang-ultra.jpg)

### Hình ảnh

| # | Vấn đề | Bằng chứng | Ảnh hưởng |
|---|---|---|---|
| H1 | Bóng mặt trời chỉ phủ ±20 m quanh nhân vật | `openWorldBuilder.ts:348` (`sSpan = 20`) | Nhà, cây, núi ngoài 20 m không có bóng, trông như đặt hờ trên đất |
| H2 | Lưới địa hình có một đỉnh mỗi 10,9 m | `TERRAIN_STEP` = 500 / 46 | Không thể có vách đá, bậc đất, bờ suối; đồi nào cũng tròn; bờ nước gãy khúc |
| H3 | Mặt đất gần như một màu | Shader tô một màu cỏ, ảnh chỉ góp độ sáng (`stylizedShaders.ts`, `applySlopeTerrainShader`) | Nửa dưới màn hình trống chi tiết ở hầu hết ảnh |
| H4 | Điểm đến các vùng cũ cùng một bố cục | Cột 1 của ảnh: sân tròn, cùng lư hương, cùng vị trí tháp | Sang vùng mới mà cảm giác chỉ đổi màu |
| H5 | Vùng sáng bị cháy | Tuyết Lĩnh (1800, 900) và Thiên Đình: nhân vật chìm trong nền trắng | Mất hình khối, khó đánh nhau |
| H6 | AO chỉ có ở `ultra` | `RenderSystem.ts` | Mặc định `balanced` thiếu bóng tiếp xúc ở chân vật |
| H7 | Asset chưa cùng ngôn ngữ | Đá quét ảnh gần như đen, cây trơ cành, nhà phẳng màu, đứng cạnh nhau | Cảnh giống ghép từ nhiều game |

### Lối chơi map

| # | Vấn đề | Bằng chứng |
|---|---|---|
| M1 | Nội dung hoang dã chủ yếu là trại quái | Thanh Vân: 1.372 điểm, trong đó 865 trại thường (63%) và 151 trại vàng. Tuyết Lĩnh: 1.326 điểm, 872 trại (66%) |
| M2 | Cả thế giới chỉ có 2 kiểu thử luyện | Thắp 4 đèn theo thứ tự và bay qua 7 vòng. Đường bay luôn cùng một hình xoắn (`poiTrials.ts`). Riêng Thanh Vân có 94 cái |
| M3 | Bay làm mặt đất mất ý nghĩa | Bay 22–36 m/s, một bình thể lực đi khoảng 860–920 m, chạm đất hồi đầy sau khoảng 4 giây |
| M4 | Cơ chế vùng đứng riêng lẻ | 18 cơ chế đã có và tốt, nhưng thử luyện, rương và trại không dùng tới chúng |
| M5 | Không có cảm giác khám phá | Bản đồ mở sẵn, không có điểm nhìn để mở dần; đi đâu cũng theo mũi tên |

M1 và M2 đúng vào điều người chơi chê ở Where Winds Meet: nhiều về lượng, thiếu về chất.

## 3. Game lấy làm chuẩn

Mỗi game chỉ lấy một hai điều, làm được trên Three.js.

| Game | Lấy gì | Không theo |
|---|---|---|
| **Genshin Impact** (chuẩn chính về hình) | Bóng nhiều lớp phủ tới xa (bài nói của miHoYo nêu mục tiêu 800 m), nhiều loại AO, môi trường vẽ cùng tông với nhân vật | Độ phân giải 4K, pipeline compute |
| **Ghost of Tsushima** | Cỏ mọc thành cụm, cao thấp và đổi màu theo cụm; gió dẫn đường thay cho mũi tên | Mô phỏng gió đầy đủ |
| **Where Winds Meet** | Mật độ cảnh võ hiệp, khinh công nối liền các địa hình | Ánh sáng tả thực, giao diện dày đặc |
| **Zelda: Breath of the Wild** (chuẩn chính về map) | Quy tắc tam giác: hình lớn làm mốc, hình vừa che rồi mở tầm nhìn, hình nhỏ tạo nhịp | Vật lý hóa học toàn thế giới |
| **Wuthering Waves** | Di chuyển nhanh, liền mạch, có chỗ để dùng | — |

## 4. Chuẩn để nghiệm thu

- **Phần cứng:** card rời là máy mục tiêu. Đề xuất mốc RTX 3060, 1080p, `ultra` ≥ 60 FPS. Lần đo gần nhất trên card rời là GTX 970M: `balanced` 45–61 FPS, `ultra` 35–42 FPS ở quảng trường.
- **Card onboard:** không tối ưu riêng, giữ `fast` làm lối lùi. Tham khảo: Intel UHD 630 ở 1600 × 900 đạt 21 / 18 / 12 FPS cho `fast` / `balanced` / `ultra`. Mục "≥ 55 FPS trên GPU tích hợp" của Phase 4 coi như bỏ.
- **Ảnh:** mỗi vùng 3 góc máy cố định, chụp trước và sau mỗi đợt. Đặt cạnh ảnh Genshin cùng loại cảnh khi duyệt.
- **Lối chơi:** người chơi thử 15 phút không mở bản đồ, đếm số lần tự rẽ khỏi đường đi chính. Mục tiêu ≥ 4 lần, gặp ≥ 4 kiểu hoạt động khác nhau.

## 5. Kế hoạch

Khối lượng: S = một phần nhỏ của hệ thống, M = một hệ thống, L = nhiều hệ thống hoặc nhiều nội dung làm tay.

### Đợt 1 · Ánh sáng và bóng (tác động lớn nhất so với công sức)

| # | Việc | Cỡ | Xong khi |
|---|---|---|---|
| 1.1 | Công cụ chụp 54 góc cố định, ghi kèm FPS và draw call | S | Chạy một lệnh ra đủ ảnh |
| 1.2 | Bóng 3 lớp: 0–20 m, 20–90 m, 90–350 m. Lớp xa cập nhật thưa | M | Nhà và cây cách 200 m có bóng trên đất, không thấy vệt chuyển lớp |
| 1.3 | Bật AO cho `balanced`, bản nhẹ | S | Chân tường, gốc cây có bóng tiếp xúc |
| 1.4 | Chỉnh phơi sáng và palette cho Tuyết Lĩnh, Thiên Đình, rồi rà 16 vùng còn lại | S | Nhân vật luôn tách khỏi nền; trời và đất không cháy trắng |

**Rủi ro của 1.2:** không dùng được `CSM` có sẵn của Three.js. Nó gán đè `onBeforeCompile` và ghi đè hai `ShaderChunk` ánh sáng, làm mất shader địa hình, cây và nhân vật. Phải tự viết phần chọn lớp bóng trong `atmosphere.ts`.

### Đợt 2 · Mặt đất và cây cỏ

| # | Việc | Cỡ | Xong khi |
|---|---|---|---|
| 2.1 | Địa hình nhiều mức: 2 m gần người chơi, 5 m ở giữa, 11 m ở xa; che khe giữa các mức | L | Có vách đá, bậc đất, bờ suối sắc nét |
| 2.2 | Trộn 4 lớp nền thật (cỏ, đất, đá, sỏi/tuyết) theo độ dốc, độ ẩm và đường mòn; vách đá chiếu ba mặt | M | Ảnh cột 2 và 3 không còn nền một màu |
| 2.3 | Cỏ mọc thành cụm, 3–4 dáng lá, thêm hoa theo mảng; vòng cỏ xa thưa dần | M | Đồng cỏ có mảng dày, mảng thưa, chỗ trống |
| 2.4 | Bờ nước: bọt viền, đá ướt, lau sậy; nước đổi màu theo độ sâu | M | Hết đường bờ gãy khúc |
| 2.5 | Thay đá quét ảnh và cây trơ cành bằng bộ vẽ cùng tông, 6–8 mẫu mỗi nhóm khí hậu | L | Không còn đá đen; mọi mẫu có giấy phép trong bảng tài nguyên |

**Ràng buộc của 2.1:** chiều cao địa hình cũng dùng cho va chạm, quái, làng và vị trí trong save. Ở đợt này giữ nguyên chiều cao tại lõi 900 m, làng và cổng; chi tiết mới chỉ thêm ở ngoài. Lõi Thanh Vân chỉ đổi ở việc 3.1, khi đó phải đặt lại nhân vật, quái và điểm hồi sinh, và đẩy save cũ đang đứng chỗ kẹt về điểm an toàn.

### Đợt 3 · Thanh Vân làm mẫu: bố cục và lối chơi

| # | Việc | Cỡ | Xong khi |
|---|---|---|---|
| 3.1 | Làm tay lõi 900 m theo quy tắc tam giác: 1 mốc lớn, 4–5 hình vừa che tầm nhìn, đường đi mở cảnh dần | L | Từ mọi điểm trên đường mòn thấy 2–3 thứ muốn tới |
| 3.2 | Điểm đến có bố cục riêng, khung hình đầu tiên có chủ thể rõ | M | Nhận ra vùng từ ảnh trắng đen |
| 3.3 | Gom trại quái: bớt khoảng 60%, phần còn lại chia 5 kiểu (trại có lính gác, phục kích, hộ tống bảo vật, tổ quái có chúa, hai phe đánh nhau) | M | Trại thường ≤ 35% tổng số điểm |
| 3.4 | Nâng từ 2 lên 7 kiểu thử luyện; mỗi kiểu có tham số để không cái nào giống hệt cái nào. Năm kiểu mới: dẫn dòng linh khí, đỡ đòn đúng nhịp, leo tháp theo gió, truy vết linh thú, giải trận pháp trên đất | L | Hai thử luyện cùng kiểu gần nhau khác bố cục |
| 3.5 | Nối thử luyện và rương với cơ chế vùng, ví dụ ở Thanh Vân phải dẫn Linh Mạch tới cổng đá để mở | M | ≥ 1/3 thử luyện của vùng dùng cơ chế vùng |
| 3.6 | Bay có luật: mở khóa theo cảnh giới ở mỗi vùng, thể lực chạm đất hồi chậm hơn, cột gió và điểm bám nối tiếp nhau | M | Đi bộ và khinh công là lựa chọn tốt ở cự ly dưới 300 m |
| 3.7 | Bản đồ mở dần qua đài vọng cảnh; gió và cánh hoa dẫn tới mục tiêu, mũi tên thành tùy chọn | M | Chơi được trọn chương đầu khi tắt mũi tên |

**Phải giữ:** nhiệm vụ săn quái và nhiệm vụ phụ đang trỏ vào trại. Bớt trại thì phải giữ id cũ, chuyển nhiệm vụ sang trại gần nhất, và chạy lại test chống kẹt.

**3.6 cần chơi thử kỹ nhất:** bay tự do là điểm game đang hơn đối thủ. Không cấm bay ở vùng đã mở khóa; save cũ giữ quyền bay ở các vùng đã tới.

### Đợt 4 · Nhân ra 17 vùng

Chỉ bắt đầu khi Thanh Vân được duyệt. Mỗi vùng làm: điểm đến riêng, 1 mốc lớn, dáng địa hình riêng, 2 thử luyện gắn cơ chế vùng.

1. Năm vùng cũ còn lại, vì người chơi gặp sớm nhất.
2. Sáu vùng Quyển Hai đầu.
3. Sáu vùng cuối.

## 6. Thứ tự và điểm dừng

| Mốc | Nội dung | Quyết định |
|---|---|---|
| A | Xong đợt 1 | So 54 cặp ảnh |
| B | Xong đợt 2, chỉ áp cho Thanh Vân | Duyệt chất lượng nền trước khi làm bố cục |
| C | Xong đợt 3 | Chơi thử 15 phút; đạt thì sang đợt 4, chưa đạt thì sửa tiếp Thanh Vân |

Nếu chỉ làm được một phần, làm 1.2, 1.4, 2.2 và 3.3 trước.

## 7. Không làm trong phase này

- Vùng mới, nhân vật mới.
- Chuyển sang WebGPU: phải viết lại toàn bộ shader vá qua `onBeforeCompile`.
- Ánh sáng gián tiếp thời gian thực, ray tracing.

## 8. Giới hạn của lần review

- Chụp 6 vùng cũ và 2 vùng mới. Mười vùng còn lại chưa xem bằng mắt.
- Chưa đo trên card rời; mốc RTX 3060 là đề xuất.
- Phần game đối chiếu dựa trên bài viết và tóm tắt bài nói, chưa xem bản gốc trên GDC Vault.

## 9. Kết quả triển khai

![Trước (trái) và sau (phải), cùng góc máy, mức balanced](images/phase9-truoc-sau.jpg)

### Đã có gì

| Đợt | Kết quả |
|---|---|
| 1 · Ánh sáng | Bóng ba lớp phủ khoảng 350 m; bóng tiếp xúc ở `balanced`; 54/54 ảnh nghiệm thu cháy sáng không quá 3% (trước đó 8 ảnh vượt, nặng nhất 71,0%; nay nặng nhất 2,8%) |
| 2 · Mặt đất | Lưới 2 m gần người chơi, có vách và bậc đất; bốn lớp nền; cỏ theo cụm, hoa theo mảng; bờ nước có bọt, bờ băng có viền sương giá; đá và cây vẽ cùng tông |
| 3 · Lối chơi | 5 kiểu trại, trại thường không quá 35%; 7 kiểu thử luyện, một phần ba bị phong ấn và mở bằng cơ chế vùng; đài vọng cảnh, bản đồ mở dần, luật bay, gió dẫn đường |
| 4 · 18 vùng | Mỗi vùng có bố cục điểm đến, mốc lớn, dáng cây và màu đá riêng |

### Đã kiểm thế nào

- Test tự động cho luật trại, thử luyện, địa hình, tầm nhìn trên đường mòn, bố cục từng cặp vùng, save cũ ở từng vùng.
- Bản phát hành: vào Thanh Vân, 107 shader đều hợp lệ, console không có lỗi, không chứa công cụ chụp.
- Trong trình duyệt: thắng cả 7 kiểu thử luyện, thử cả 5 kiểu trại, mở được cổng phong ấn ở cả 18 vùng. Các bài thử này dùng script dịch chuyển nhân vật, tua nhanh thanh trạng thái và hạ quái tức thì; chúng chứng minh luật chạy đúng, không chứng minh độ khó vừa tay.
- Chương hướng dẫn và chương đầu chạy bằng phím thật với mũi tên tắt, độ khó Tu La, không cần bay. Riêng trận trùm Bí Cảnh tầng 1 và chương đầu, người chơi thử tự động chết 3 lần nên đã được giữ đầy máu.
- Bay 36 m/s trong 60 giây: khung dài nhất 159 ms → 90 ms, nhưng khung trung bình 35 ms → 47 ms.

### Khác so với thiết kế

- **Trại không bị xóa mà được cho nghỉ.** Mã trại giữ nguyên, nhiệm vụ trỏ tới thì trại thức dậy.
- **Lõi Thanh Vân không dời địa hình.** Bố cục mới dựng bằng công trình và hàng cây che; làng, quái và save cũ đứng nguyên chỗ.
- **Không thêm tệp mô hình hay ảnh nào.** Đá và cây mới là mô hình sẵn có được tô lại hoặc dựng bằng code, nên bảng giấy phép không đổi.
- **Địa cầu không vẽ lại,** vì không vùng nào dời chỗ.
- **Thêm ngoài kế hoạch:** danh sách dịch chuyển chỉ còn hiện trạm đã tìm ra (trước đây dịch chuyển được tới cả trạm chưa tìm ra); sửa lỗi bấm Esc ở bảng thất bại làm nhân vật chết mãi; sửa bản build hỏng khi chạy từ terminal mở ở `c:\` thay vì `C:\` (Three.js bị đóng gói hai lần, cây, cỏ và viền nhân vật không hiện đúng).

### Còn phải làm bằng tay

- **Chưa đo trên card rời.** Mốc 60 FPS với RTX 3060, 1080p, `ultra` chưa được xác nhận.
- **Chưa có người chơi thử 15 phút.** Luật bay và độ khó của 5 kiểu trại cần cảm nhận thật.

### Số đo 54 góc

Mức `balanced`, trên Intel UHD 630, mỗi ô là trước → sau. FPS trung bình 22 → 22. Đo ngay sau khi tải vùng nên FPS chỉ để tham khảo. Cột cháy sáng tính điểm ảnh từ 225/255 trở lên; số trước được tính lại từ ảnh mốc theo cùng ngưỡng.

| Vùng | Góc | Cháy sáng (%) | FPS | Lệnh vẽ | Tam giác (triệu) |
|---|---|---|---|---|---|
| Thanh Vân | điểm đến | 0,1 → 0,0 | 18 → 16 | 599 → 895 | 1,8 → 3,0 |
| Thanh Vân | trong lõi | 0,0 → 0,0 | 27 → 26 | 256 → 377 | 0,8 → 1,6 |
| Thanh Vân | hoang dã | 3,9 → 2,6 | 23 → 22 | 277 → 293 | 0,9 → 1,6 |
| Trúc Lâm | điểm đến | 1,0 → 0,0 | 19 → 18 | 449 → 759 | 2,2 → 3,9 |
| Trúc Lâm | trong lõi | 0,0 → 0,0 | 24 → 18 | 226 → 334 | 1,0 → 3,1 |
| Trúc Lâm | hoang dã | 1,6 → 0,7 | 22 → 17 | 199 → 355 | 1,1 → 3,2 |
| Đào Hoa | điểm đến | 0,1 → 0,0 | 20 → 18 | 426 → 654 | 1,6 → 2,7 |
| Đào Hoa | trong lõi | 0,0 → 0,0 | 18 → 22 | 318 → 502 | 1,7 → 2,2 |
| Đào Hoa | hoang dã | 2,1 → 0,6 | 18 → 22 | 181 → 302 | 1,0 → 1,7 |
| Tuyết Lĩnh | điểm đến | 3,6 → 0,1 | 14 → 18 | 443 → 718 | 2,5 → 2,9 |
| Tuyết Lĩnh | trong lõi | 1,0 → 0,0 | 21 → 24 | 217 → 350 | 1,2 → 1,8 |
| Tuyết Lĩnh | hoang dã | 71,0 → 2,8 | 19 → 22 | 175 → 350 | 1,0 → 1,9 |
| Hỏa Cốc | điểm đến | 0,2 → 0,0 | 18 → 20 | 429 → 686 | 1,4 → 2,6 |
| Hỏa Cốc | trong lõi | 0,1 → 0,1 | 24 → 26 | 217 → 322 | 0,7 → 1,5 |
| Hỏa Cốc | hoang dã | 0,0 → 0,0 | 18 → 16 | 190 → 318 | 0,7 → 1,7 |
| Lôi Đỉnh | điểm đến | 0,1 → 0,0 | 15 → 18 | 458 → 766 | 1,9 → 2,8 |
| Lôi Đỉnh | trong lõi | 0,0 → 0,0 | 18 → 25 | 246 → 415 | 1,1 → 1,7 |
| Lôi Đỉnh | hoang dã | 0,0 → 0,0 | 20 → 24 | 186 → 321 | 0,9 → 1,7 |
| Liên Hoa | điểm đến | 0,2 → 0,1 | 16 → 18 | 426 → 711 | 2,8 → 3,1 |
| Liên Hoa | trong lõi | 0,1 → 0,0 | 20 → 22 | 225 → 334 | 1,7 → 1,9 |
| Liên Hoa | hoang dã | 4,9 → 1,2 | 23 → 22 | 214 → 300 | 1,3 → 1,7 |
| Hồng Diệp | điểm đến | 0,1 → 0,0 | 17 → 18 | 403 → 617 | 3,2 → 3,0 |
| Hồng Diệp | trong lõi | 0,0 → 0,0 | 24 → 24 | 257 → 341 | 2,1 → 1,9 |
| Hồng Diệp | hoang dã | 1,4 → 0,2 | 26 → 23 | 200 → 302 | 1,0 → 1,6 |
| Nam Cương | điểm đến | 3,8 → 0,1 | 17 → 18 | 488 → 704 | 2,6 → 3,3 |
| Nam Cương | trong lõi | 0,0 → 0,0 | 24 → 21 | 265 → 389 | 1,0 → 1,8 |
| Nam Cương | hoang dã | 0,0 → 0,0 | 22 → 21 | 174 → 346 | 1,3 → 1,9 |
| Hãn Hải | điểm đến | 0,1 → 0,0 | 22 → 20 | 454 → 749 | 1,4 → 2,6 |
| Hãn Hải | trong lõi | 0,0 → 0,0 | 28 → 24 | 212 → 354 | 0,6 → 1,4 |
| Hãn Hải | hoang dã | 0,2 → 0,0 | 30 → 27 | 192 → 270 | 0,6 → 1,5 |
| Bích Hải | điểm đến | 0,3 → 0,7 | 20 → 20 | 431 → 788 | 1,9 → 3,1 |
| Bích Hải | trong lõi | 42,1 → 0,1 | 28 → 27 | 238 → 362 | 1,2 → 1,8 |
| Bích Hải | hoang dã | 4,7 → 2,6 | 28 → 23 | 195 → 314 | 0,6 → 1,6 |
| Long Cung | điểm đến | 0,7 → 0,1 | 21 → 19 | 439 → 714 | 1,5 → 3,0 |
| Long Cung | trong lõi | 0,0 → 0,0 | 25 → 24 | 258 → 404 | 0,8 → 1,8 |
| Long Cung | hoang dã | 0,0 → 0,0 | 24 → 22 | 171 → 286 | 0,7 → 1,8 |
| Cửu U | điểm đến | 0,1 → 0,1 | 20 → 20 | 444 → 795 | 1,4 → 2,9 |
| Cửu U | trong lõi | 0,0 → 0,0 | 27 → 26 | 214 → 368 | 0,6 → 1,5 |
| Cửu U | hoang dã | 0,0 → 0,0 | 24 → 24 | 153 → 262 | 0,6 → 1,5 |
| U Minh | điểm đến | 0,2 → 0,5 | 19 → 20 | 502 → 768 | 1,6 → 2,7 |
| U Minh | trong lõi | 0,0 → 0,0 | 24 → 25 | 260 → 436 | 0,8 → 1,6 |
| U Minh | hoang dã | 0,0 → 0,0 | 24 → 24 | 212 → 282 | 0,9 → 1,5 |
| Thủy Tinh Giới | điểm đến | 0,2 → 0,1 | 20 → 19 | 426 → 691 | 1,7 → 2,7 |
| Thủy Tinh Giới | trong lõi | 0,5 → 0,0 | 26 → 25 | 255 → 371 | 1,1 → 1,8 |
| Thủy Tinh Giới | hoang dã | 0,0 → 0,1 | 24 → 19 | 193 → 300 | 0,7 → 1,6 |
| Bồng Lai | điểm đến | 0,5 → 0,5 | 19 → 18 | 456 → 709 | 1,9 → 3,0 |
| Bồng Lai | trong lõi | 0,2 → 0,0 | 30 → 27 | 246 → 356 | 0,7 → 1,6 |
| Bồng Lai | hoang dã | 3,6 → 0,1 | 24 → 24 | 173 → 277 | 0,9 → 1,6 |
| Tinh Hà | điểm đến | 0,1 → 0,1 | 18 → 18 | 436 → 718 | 1,7 → 2,8 |
| Tinh Hà | trong lõi | 0,0 → 0,0 | 25 → 25 | 234 → 382 | 1,0 → 1,6 |
| Tinh Hà | hoang dã | 0,0 → 0,0 | 26 → 24 | 183 → 282 | 0,7 → 1,5 |
| Thiên Đình | điểm đến | 0,4 → 0,6 | 20 → 19 | 398 → 731 | 1,5 → 2,9 |
| Thiên Đình | trong lõi | 0,9 → 0,0 | 26 → 24 | 280 → 416 | 0,9 → 1,5 |
| Thiên Đình | hoang dã | 3,0 → 0,1 | 25 → 24 | 194 → 308 | 0,8 → 1,6 |

Chụp lại: chạy bản dev với `?capture=<nhãn>`, rồi gọi `__capture.run()` trong console. Ảnh nằm trong `captures/<nhãn>/`, không đưa vào git.


