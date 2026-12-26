# Phase 6 · Địa hình riêng cho map cũ và 4 map mới

> Trạng thái: **đợt 1 và 2 đã xong** (map rộng 10 km, cư dân, địa cầu, 36 nhiệm vụ chính, 21.420 nhiệm vụ phụ); phần còn lại là đề xuất · Viết ngày 2026-12-26
> Phụ thuộc: Phase 3 (layout từng vùng), Phase 4 (palette, impostor), Phase 5 (hiệu ứng)
> Cỡ việc: S = một bước nhỏ, M = vài file, L = nhiều hệ thống cùng lúc

## 0. Đợt 1 đã làm (2026-12-26)

Quyết định: mở rộng 6 vùng hiện có thật rộng và thêm thật nhiều nhiệm vụ trước, 4 map mới để sau.

### Map

| | Trước | Sau |
|---|---|---|
| Bán kính đi được mỗi vùng | khoảng 0,9 km | 3 km (diện tích gấp khoảng 11 lần) |
| Thôn làng | 0 | 8 mỗi vùng, 48 tất cả, mỗi thôn có điểm dịch chuyển |
| Địa danh lớn mỗi vùng | 3 | 15 |
| Quái mỗi vùng | | khoảng 1.500–1.650, chỉ hiện khi tới gần |
| Khoảng cách tới nơi có việc gần nhất | | trung vị 90 m, xa nhất 311 m |
| Độ giống nhau của địa hình phần mới | 0,30–0,76 | tối đa 0,14 |

- Phần lõi trong bán kính 850 m giữ nguyên, nên save, quest và camp cũ không đổi. Bảng ở mục 2.1 vẫn đúng cho phần lõi.
- Địa hình chia ô 500 m, dựng dần quanh người chơi. Chạy 28 m/s qua vùng hoang trong 16 giây: trung vị 10 ms, p99 12 ms, chậm nhất 14,1 ms, 379 draw call.
- Mã chính: `src/core/wilds.ts`, `wildSites.ts`, `src/engine/world/terrainChunks.ts`, `village.ts`.

### Nhiệm vụ

- **Chính (vàng):** 36 chương "Thanh Kiếm Chưa Xong", 6 chương mỗi vùng, nối thành một mạch, bắt đầu sau quest Thử Luyện Bí Cảnh. Viết tay ở `src/data/quests/mainStory.ts`.
- **Phụ (xanh):** 10.080 = 144 dân làng × 14 cốt truyện × 5 hồi. Mỗi hồi chọn một trong 2–3 đoạn viết tay (196 đoạn, hai ngôn ngữ), ghép với nhân vật, kẻ địch và địa điểm riêng. Không có hai người kể cùng một chuỗi hồi, nhưng từng đoạn văn có lặp lại giữa các thôn.
- Quest phụ được tạo khi cần. Save chỉ giữ bộ đếm của từng người và quest đang làm.
- Muốn nhiều chuyện hơn: thêm đoạn vào `src/data/quests/village/stories.ts`. Thêm cả một cốt truyện là có thêm 720 quest.
- Màu vàng/xanh dùng chung cho dấu trên đầu NPC, cột sáng, radar, bản đồ, khung theo dõi và sổ nhiệm vụ (`src/core/quest/questColors.ts`).

### Chưa làm

Địa hình riêng cho phần lõi, giảm draw call quảng trường (6.1), 4 map mới, bản đồ thủy mặc, động thiên, dungeon có đường vòng.

## 0b. Đợt 2: rộng hơn, có dân, sửa lỗi vật thể (2026-12-26)

Phản hồi sau khi chơi: chân lún xuống đường, có mảng xanh trên đường, map muốn rộng như trái đất, chưa thấy quest hay cư dân.

### Lỗi vật thể: nguyên nhân và cách sửa

| Thấy trong game | Nguyên nhân | Sửa |
|---|---|---|
| Chân, cây, nhà lún hoặc lơ lửng | Vật đứng theo hàm độ cao, còn mặt đất vẽ bằng tam giác rộng 11 m | `getZoneTerrainHeight` trả đúng độ cao của tam giác được vẽ; mọi hệ thống dùng chung |
| Tấm xanh lơ trên đường | Đường chính thấp hơn mực nước ở 4 vùng | Nền đường, lối mòn và đoạn nối ra hoang dã luôn cao hơn nước; lối mòn vẫn lội qua sông |
| Đèn lồng khổng lồ lún giữa đường | Đèn treo bị phóng to 3,4 m, đặt thẳng xuống đất, sai trục nên nằm trên đường | Treo lên cột, đứng hai bên đường |
| Thân cây và lư hương màu xanh dương | Chỉnh tương phản theo từng kênh màu cắt mất đỏ và lục ở vùng tối | Chỉnh theo độ sáng, giảm bão hòa ở vùng tối |
| Vòng sáng quanh rương, trạm bị dốc cắt | Vòng phẳng đặt trên mặt nghiêng | `layRingsOnGround` uốn vòng theo mặt đất |

Vật mới phải lấy độ cao từ `getGroundHeight`, không tự tính.

### Map

- Bán kính đi được 5 km mỗi vùng (trước 3 km), thêm 8 thôn vùng xa: 16 thôn mỗi vùng, 96 tất cả. Thôn và điểm đến cũ giữ nguyên vị trí.
- Bản đồ thế giới là quả địa cầu (`src/ui/worldGlobe.ts`): kéo để xoay, lăn chuột để phóng tới từng thôn. Các đại lục ghi "chưa khai mở" chỉ là cảnh, chưa vào được.

### Cư dân

- Mỗi vùng 51 người giao việc (3 ở trại trung tâm) và 70 cư dân đi lại, trò chuyện, tối thì về nhà. Tổng 306 người giao việc và 420 cư dân.
- Có bảng tên trên đầu, dấu chấm than to dần theo khoảng cách. Khi chưa làm quest phụ nào, khung theo dõi chỉ người giao việc gần nhất và có cột sáng xanh nếu người đó trong 450 m.
- Quest phụ: 306 × 14 cốt truyện × 5 hồi = 21.420. Mỗi cốt truyện có 162 cách ghép hồi, nên một chuỗi có thể được kể hai lần, luôn ở hai vùng khác nhau.

### Đo

Quảng trường Sơn Môn: trung vị 10 ms, p95 20,1 ms, 699 draw call. Vùng xa khi chạy 24 m/s: trung vị 10 ms, chậm nhất 10,3 ms, 212 draw call. Chỉ đo trên một máy, cửa sổ 1264×625.

## 1. Kết luận

1. **Thêm map được.** Mỗi vùng đã là một bộ dữ liệu riêng (layout, palette, cơ chế, quest), engine không giới hạn ở 6 vùng.
2. **Nên sửa địa hình trước khi thêm map.** 6 vùng đang dùng chung một công thức núi, nên map mới làm theo cách cũ cũng sẽ giống map cũ.
3. **Làm từng map một, chơi thử rồi mới làm map kế.** Map đầu tiên nên là sa mạc: ít rủi ro kỹ thuật nhất và có sẵn nguồn model.

Thứ tự đề xuất: **6.1 giảm tải → 6.2 địa hình → 6.3 sa mạc → chơi thử → 6.4 vẽ lại bản đồ → 6.5 động thiên → 6.6 dungeon có đường vòng → 6.7 ba map còn lại.**

## 2. Hiện trạng đo được

### 2.1 Sáu vùng giống nhau về hình dáng

`getZoneTerrainHeight` trong [openWorldGenerator.ts](../01-TongMonTruTinh/web-3d-rpg/src/core/openWorldGenerator.ts) dùng cùng hai lớp núi `ridgeBig` và `ridgeMed`, cùng tần số và cùng vị trí, cho cả 6 vùng. Chỉ độ cao khác nhau, nên đỉnh và thung lũng nằm ở gần như cùng một chỗ.

Hệ số tương quan độ cao giữa các vùng (lấy mẫu mỗi 20 m trong bán kính 860 m; 1 = giống hệt, 0 = không liên quan):

| | Sơn Môn | Trúc Lâm | Đào Hoa | Tuyết Lĩnh | Hỏa Cốc | Lôi Đỉnh |
|---|---|---|---|---|---|---|
| Sơn Môn | – | 0,54 | 0,43 | **0,66** | 0,34 | 0,54 |
| Trúc Lâm | | – | 0,43 | **0,68** | 0,35 | 0,54 |
| Đào Hoa | | | – | 0,53 | 0,30 | 0,51 |
| Tuyết Lĩnh | | | | – | 0,44 | **0,76** |
| Hỏa Cốc | | | | | – | 0,43 |

### 2.2 Các giới hạn khác

| # | Vấn đề | Số liệu |
|---|---|---|
| N1 | Địa hình thấp và phẳng | 4 vùng có độ cao trung vị chỉ 0,5–1,5 m; 95% diện tích thấp hơn 10–16 m, trên bản đồ rộng 1.800 m |
| N2 | Nhiều chỗ trũng ngập nước nhưng không thành hồ có chủ đích | 33–39% diện tích ở 4 vùng nằm dưới mực nước |
| N3 | Lưới địa hình thô | 184 × 184 ô trên 2.000 m, mỗi ô khoảng 11 m, không tạo được vách đá, bậc thang hay hẻm hẹp |
| N4 | Sông chỉ có trong bán kính 405 m | Vùng ngoài không có dòng chảy |
| N5 | Không có hang | Mỗi điểm (x, z) chỉ có một độ cao, trừ đảo bay |
| N6 | Dungeon là một trục chính | Vào → các phòng giữa → phó tướng → boss, phòng phụ là ngõ cụt |
| N7 | Bản đồ thế giới vẽ bằng khối đa giác tối màu | Tọa độ 6 vùng ghi cứng trong [worldMapRenderer.ts](../01-TongMonTruTinh/web-3d-rpg/src/ui/worldMapRenderer.ts), chưa có chỗ cho map mới |
| N8 | Sơn Môn vượt ngân sách vẽ | 476 draw call, mục tiêu 350 |

## 3. Bài học từ game khác

| Nguồn | Điều rút ra | Áp dụng |
|---|---|---|
| **Zelda: Breath of the Wild** (Nintendo, CEDEC 2017) [1][2] | Địa hình dùng khối tam giác 3 cỡ: lớn để định hướng, vừa để che thứ phía sau, nhỏ để tạo nhịp di chuyển. Người chơi chọn trèo qua hoặc đi vòng, và đi tới một điểm thì lộ ra 2–3 điểm mới | Mỗi vùng có núi cỡ lớn, vừa, nhỏ đặt có chủ đích (6.2) |
| Cùng nguồn [2] | Bản đầu đặt sự kiện dọc đường nối các tháp: khoảng 80% người chơi đi cùng một đường và thấy bị dắt mũi. Nintendo sửa bằng nhiều điểm hút có sức hút khác nhau | Bớt phụ thuộc 4 đường thẳng Đông–Tây–Nam–Bắc nối cổng |
| **Where Winds Meet: Hexi** (2026) [3][4] | Bản mở rộng ra thành 3 chương, cách nhau khoảng 4 tuần. Chương sa mạc có cách di chuyển riêng (lướt cát) và boss Wandering Ark đi lang thang khắp sa mạc | Mỗi map mới phải có cách di chuyển riêng; ra từng map |
| Cùng game, bài chơi thử [4] | Bị chê: ít hoạt động hơn bản gốc, vài câu đố lặp lại, nhiều lỗi hơn lúc game mới ra | Giữ quy tắc "luôn có việc trong 200 m"; test xong mới làm map kế |
| **Genshin: Trầm Ngọc Cốc** [5][6] | 3 khu con, một cơ chế riêng xuyên suốt, có cả tầng ngầm; 152 rương chia trên và dưới mặt đất | Chia mỗi map thành 3 khu con; thêm động thiên (6.5) |
| **Zelda: Tears of the Kingdom** [7] | Địa hình nền của tầng ngầm làm rất nhanh, nhưng hoàn thiện tới mức đủ hay thì lâu hơn nhiều | Tính công cho nội dung, không chỉ cho địa hình |
| **Unexplored** (Joris Dormans) [8] | Dungeon là vòng tròn: hai đường khác nhau từ đầu tới cuối, rồi thêm khóa và chìa. Theo tác giả, tạo màn nhỏ thú vị hơn màn lớn | Dungeon có đường vòng (6.6) |

Kỹ thuật Three.js:

- `BatchedMesh` gộp nhiều hình khác nhau dùng chung material và tự bỏ qua vật ngoài khung nhìn [9]. Hợp với đồ trang trí của Sơn Môn.
- Texture KTX2 thường tốn ít bộ nhớ GPU hơn 4–8 lần [10]. Cần khi số vùng tăng.
- Three.js không tự giải phóng bộ nhớ GPU [10]. Mỗi map mới phải qua bài test đổi vùng 10 lần.

## 4. Các bước

### 6.1 Giảm tải Sơn Môn (M)

Gộp đồ trang trí tĩnh ở quảng trường, đưa 476 xuống ≤ 350 draw call. Làm trước vì đây là map người chơi vào đầu tiên.

### 6.2 Địa hình riêng cho 6 vùng (L) · quan trọng nhất

Tách `switch` độ cao thành `src/data/zones/terrain/<zone>.ts`, mỗi vùng một hàm riêng ghép từ bộ công cụ chung: dãy núi theo đường cong, thềm bậc thang, hẻm vực, hồ, miệng núi lửa, cồn cát.

| Vùng | Hình dáng mới |
|---|---|
| Thanh Vân Sơn Môn | Núi chính có bậc thềm lên tông môn, thác đổ xuống một hồ lớn |
| Thúy Trúc Tiên Lâm | Đồi thấp nối nhau, suối ngoằn ngoèo, đường mòn khuất trong trúc |
| Đào Hoa Tiên Cốc | Lòng chảo kín, vách bao quanh, hồ ở giữa, một lối vào hẹp |
| Tuyết Lĩnh Băng Phong | Một ngọn núi chính leo dần từ Nam lên Bắc, có khe băng |
| Xích Diễm Hỏa Cốc | Miệng núi lửa nhiều vòng, sông dung nham tỏa ra ngoài |
| Thái Cổ Lôi Đỉnh | Cao nguyên vỡ thành nhiều mảng, giữa các mảng là vực |

- Lưới địa hình chia mảnh: ô khoảng 4 m quanh người chơi, thô dần ở xa.
- Đường nối cổng uốn theo địa hình, không còn thẳng tắp.
- Camp, rương, quest giữ nguyên tọa độ nếu chỗ đó vẫn đứng được; chỗ nào không thì dời và cập nhật mốc quest.
- **Save cũ:** nếu vị trí đã lưu bị chôn dưới đất hoặc rơi xuống vực thì đưa về điểm dịch chuyển gần nhất.

**Xong khi:** mọi cặp vùng có tương quan ≤ 0,25; mỗi vùng chênh cao ≥ 60 m trong khu chơi; từ điểm vào đi bộ được tới mọi camp và quest; FPS không thấp hơn hiện tại quá 5%.

### 6.3 Map mới số 1: Hãn Hải Sa Mạc (L)

| | |
|---|---|
| Bậc | 7, cấp 20+ (tiếp sau Lôi Đỉnh cấp 16+) |
| Lối vào | Cổng Nam của Xích Diễm Hỏa Cốc |
| Ba khu con | Biển cồn cát · Cổ thành bị cát vùi · Ốc đảo Nguyệt Nha |
| Di chuyển riêng | **Lướt cát:** xuống dốc cồn cát thì tăng tốc và giữ đà để phóng qua cồn kế |
| Cơ chế | **Bão cát:** mỗi vài phút kéo qua, tầm nhìn giảm, đồng thời thổi lộ rương và cửa mộ đang bị vùi. Trú sau tường thành để an toàn |
| Boss | **Sa Hải Cự Côn:** bơi dưới cát, đi khắp map, thấy vệt cát từ xa |
| Nguồn hình | Model gói sa mạc "Crystal Crossroads" của Polygonal Mind, CC0 [11]; texture cát của Poly Haven, CC0 [12] |

**Xong khi:** đạt đủ bộ test vùng hiện có ([zones.test.ts](../01-TongMonTruTinh/web-3d-rpg/tests/zones.test.ts)), ≥ 3 landmark, ≥ 20 điểm đến, ≥ 3 quest, ≤ 350 draw call. Anh chơi thử và đồng ý rồi mới làm 6.7.

### 6.4 Vẽ lại bản đồ thế giới (M)

- Bản đồ kiểu tranh thủy mặc trên giấy: núi vẽ nét mực, biển có sóng, mây che vùng chưa tới. Dùng lại bảng nét mực của Phase 5.
- Dữ liệu vị trí vùng chuyển vào file của từng vùng, để thêm map không phải sửa file vẽ.
- Bản đồ từng vùng vẽ sông, đường mòn, tên khu con; chỗ chưa khám phá phủ sương.

### 6.5 Động thiên (M)

Mỗi vùng thêm 1–2 bí cảnh nhỏ 150–250 m, vào qua hang, đáy giếng hoặc sau thác. Mỗi động có một ý tưởng duy nhất và chơi trong 5–10 phút. Đây là map tách riêng, tải như ải dungeon, nên không cần địa hình nhiều tầng (N5).

### 6.6 Dungeon có đường vòng (M)

Giữ 48 phòng làm tay và 9.999 tầng, thêm 3 kiểu ghép:

1. **Hai đường:** một đường nhiều quái, một đường nhiều bẫy, gặp lại trước boss.
2. **Khóa và chìa:** cửa boss cần chìa nằm ở nhánh bên kia. Đã có phòng kho chìa khóa để dùng lại.
3. **Lối tắt một chiều:** đánh xong phòng khó thì mở cửa về gần đầu ải.

Cách ghép đổi thì hình dáng ải của cùng một số tầng cũng đổi. Kỷ lục đã lưu vẫn giữ.

### 6.7 Ba map còn lại (mỗi map L)

| Map | Bậc | Lối vào | Cơ chế riêng | Rủi ro |
|---|---|---|---|---|
| **U Minh Quỷ Vực** | 8 | Cổng Đông của Hỏa Cốc | **Âm Dương:** đổi qua lại hai thế giới, mỗi bên có cầu và cửa khác nhau | Trung bình. Đồ nghĩa địa có gói KayKit Halloween Bits, cần xem giấy phép trên trang gói |
| **Đông Hải Long Cung** | 9 | Cổng Đông của Lôi Đỉnh | **Bong bóng khí:** nhảy cao và rơi chậm dưới đáy biển, dòng hải lưu đẩy đi xa | Cao. Chưa tìm được model cung điện, phải dựng bằng code |
| **Bồng Lai Vân Hải** | 10 | Cổng Bắc của Lôi Đỉnh | **Ngự kiếm:** toàn đảo bay, đi bằng luồng gió và cầu mây | Cao. Không có mặt đất, phải sửa cách camera và quái đứng. Chưa tìm được model |

## 5. Thêm một map phải sửa những gì

- [ ] Khai báo vùng: `OpenWorldRegionId`, `OPEN_WORLD_REGIONS`, `ZONE_PORTALS` hai chiều (`openWorldGenerator.ts`)
- [ ] Địa hình, sông, cầu, trưởng lão của vùng (`openWorldGenerator.ts`, sau 6.2 là file riêng)
- [ ] Layout, palette, bia đá (`src/data/zones/`)
- [ ] Cơ chế riêng (`zoneMechanics/` và bảng trong `ZoneMechanicSystem.ts`)
- [ ] Cây cỏ (`openWorldBuilder.ts`, `instancedGrass.ts`), model và texture đất (`assetManifest.ts`)
- [ ] NPC, hội thoại, quest dạy cơ chế, tên tiếng Anh (`src/data/quests/`, `dialogues/`, `i18n.ts`)
- [ ] Vị trí trên bản đồ thế giới (`worldMapRenderer.ts`)
- [ ] Ghi nguồn model vào `ASSETS_CREDITS.md`

## 6. Rủi ro

| Rủi ro | Cách giảm |
|---|---|
| Đổi địa hình làm quest hoặc camp nằm chỗ không tới được | Test tự động: từ điểm vào phải đi bộ được tới mọi camp, NPC, mốc quest |
| Save cũ đứng ở chỗ không còn tồn tại | Kiểm tra khi nạp save, đưa về điểm dịch chuyển gần nhất |
| Map cấp 20+ không ai tới được hoặc quá khó | Chơi thử thật từ cấp 16 lên 20 trước khi khóa số |
| Game nặng thêm (thư mục `public` đã 1,1 GB) | Mỗi map mới thêm tối đa 40 MB; nén KTX2 khi làm map thứ hai |
| Quái lặp lại (nhiều vùng dùng chung quái) | Mỗi map mới có ≥ 1 loại quái và 1 boss riêng |

## 7. Cần anh quyết

1. Có đồng ý sửa địa hình 6 map cũ trước khi thêm map mới không?
2. Map mới đầu tiên là sa mạc, hay một trong ba map kia?

## 8. Nguồn

1. [Bản dịch bài nói CEDEC 2017 của Nintendo, Matt Walker](https://gist.github.com/idbrii/e39fe96279aa1670319bfa521d907399). Đây là bản dịch từ bài tường thuật, không phải bản ghi gốc.
2. [How Nintendo Solved Zelda's Open World Problem, Game Maker's Toolkit](https://gmtk.substack.com/p/how-nintendo-solved-zeldas-open-world)
3. [Where Winds Meet: Hexi expansion, PlayStation Blog](https://blog.playstation.com/2026/02/27/where-winds-meet-launches-new-hexi-expansion-on-march-5/) *
4. [Hexi hands-on impressions, GamingBolt](https://gamingbolt.com/?p=638380)
5. [Chenyu Vale exploration, AFK Gaming](https://afkgaming.com/gaming/genshin-impact/genshin-impact-44-chenyu-vale-exploration-mechanics-new-enemies-and-more) *
6. [Chenyu Vale chest locations, Beebom](https://beebom.com/genshin-impact-4-4-chenyu-vale-chest-locations/amp/) *
7. [Tears of the Kingdom's Depths, My Nintendo News](https://mynintendonews.com/2023/09/24/zelda-tears-of-the-kingdoms-depths-didnt-take-as-long-as-youd-expect-to-conceive/) *
8. [Dungeon Generation in Unexplored, Boris the Brave](https://www.boristhebrave.com/2021/04/10/dungeon-generation-in-unexplored/)
9. [BatchedMesh, tài liệu Three.js](https://threejs.org/docs/pages/BatchedMesh.html)
10. [100 Three.js tips, Utsubo](https://www.utsubo.com/blog/threejs-best-practices-100-tips)
11. [CC0 models, Polygonal Mind](https://github.com/ToxSam/cc0-models-Polygonal-Mind)
12. [Giấy phép Poly Haven](https://polyhaven.com/license)

\* Chỉ đọc qua phần tóm tắt của kết quả tìm kiếm, chưa đọc cả bài.

Số liệu ở mục 2.1 và 2.2 (N1–N2) đo ngày 2026-12-26 trên commit `debda56`. N8 lấy từ kết quả Phase 4. Tên map, cơ chế và boss mới là đề xuất, không lấy từ nguồn nào.
