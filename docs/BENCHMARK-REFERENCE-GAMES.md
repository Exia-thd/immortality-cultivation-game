# Benchmark · Game Tham Khảo

> Mục đích: rút ra bài học cụ thể, gắn với phase trong roadmap. Không sao chép, chỉ học cấu trúc.
> Nghiên cứu ngày 2026-12-20.

## Tổng hợp

| Game | Thể loại | Học gì | Phase |
|---|---|---|---|
| Where Winds Meet | Wuxia open world action | Tự do bỏ main quest làm nghề; võ học nâng cấp qua khám phá; combat nhịp thế | 1, 3 |
| Tale of Immortal | Xianxia sandbox | Random encounter, bí cảnh, nhiều nhánh cốt truyện | 1, 3 |
| Seeking Immortality (觅长生) | Xianxia RPG | Linh căn, thọ mệnh, lựa chọn có giá | 1 |
| Amazing Cultivation Simulator | Xianxia sect sim | Đột phá là sự kiện kịch tính, môn phái là hệ thống | 1, 3 |
| Genshin Impact | Anime open world | World quest chain xuyên vùng, phản ứng nguyên tố, art direction thống nhất | 1, 3, 4 |
| Wuthering Waves | Anime open world action | Echo (thu hồn quái làm trang bị), parkour, combat tốc độ | 3, 4 |
| Elden Ring | Open world soulslike | Landmark nhìn từ xa, NPC quest đan xen, không chỉ đường | 3 |
| Zelda: Breath of the Wild | Open world | Nhiều shrine ngắn, quy tắc "luôn thấy điều gì đó thú vị" | 3 |

## Chi tiết

### Where Winds Meet (Everstone, PC/PS5 11/2025, Xbox 6/2026)

- Người chơi có thể **bỏ main quest** để làm thầy thuốc, thương nhân, vệ sĩ hoặc chỉ du ngoạn.
- Nội công mở qua quest và khám phá, nâng bằng điểm tu luyện, chuyên môn hóa theo nhánh.
- Combat góc nhìn thứ ba, đổi vũ khí, 40+ Mystic Arts, cơ chế huyệt đạo để khống chế hoặc chữa.
- Điểm bị chê: open world "quá tải" hoạt động.

**Áp dụng**: quest type `profession` sau Phase 1 (thầy thuốc dùng hệ đan sẵn có); cây công pháp mở bằng bia đá ở Phase 3. Tránh nhồi quá nhiều icon trên map — dùng quy tắc mật độ POI ở Phase 3 §3.3.

### Tale of Immortal

- Ba nhánh cốt truyện chính, random encounter, bí cảnh, hang yêu thú.

**Áp dụng**: quest `encounter` (Phase 1 Q4) và dungeon có modifier (Phase 3 §4.2).

### Seeking Immortality (觅长生)

- Đánh giá Steam cao nhất thể loại (~93%), dù không có bản tiếng Anh chính thức.
- Một tu sĩ khám phá thế giới mở, mỗi lựa chọn ảnh hưởng tư chất/thọ mệnh.

**Áp dụng**: quest có `timeLimitSeconds`, flag karma (Phase 1). Thọ mệnh đầy đủ là ý tưởng để sau, không trong 4 phase.

### Amazing Cultivation Simulator

- Quản lý môn phái; đột phá là sự kiện có rủi ro, có thiên kiếp.

**Áp dụng**: game đã có `TribulationTrial` trong `xianxiaBreakthrough.ts` — Phase 1 gắn nó vào quest main Q1 bước 5 để đột phá trở thành khoảnh khắc đỉnh.

### Genshin Impact

- World quest chain dài kéo qua nhiều vùng; mỗi vùng có cơ chế riêng (gió, điện, nước…).
- Art direction thống nhất tuyệt đối giữa nhân vật và môi trường.

**Áp dụng**: signature mechanic mỗi zone (Phase 3 §3.1); toon shader chung (Phase 4). Game đã có party swap + phản ứng nguyên tố theo Genshin — giữ.

### Wuthering Waves

- Combat tốc độ cao, ít dừng tính phản ứng.
- Echo: thu hồn quái làm trang bị có kỹ năng chủ động.
- Điểm bị chê: thế giới nhiều đồng cỏ phẳng, ít độ cao → cảnh ít thay đổi; puzzle rải ngẫu nhiên không có hướng.

**Áp dụng**: Yêu Đan (Phase 3 §4.3). Bài học ngược: zone của mình cũng rộng và nhiều đồng phẳng → Phase 3 thêm landmark cao, mây biển, đảo bay có ý nghĩa.

### Elden Ring

- Không quest log; NPC quest đan xen, dẫn về cốt truyện chính.
- Landmark lớn nhìn thấy từ xa thay cho chỉ đường.

**Áp dụng**: NPC schedule xuyên zone (Phase 3 §3.6); quy tắc landmark (Phase 3 §3.3). **Không** bỏ quest log — khán giả xianxia/anime quen có log; giữ log nhưng có quest ẩn không hiện marker.

### Zelda: Breath of the Wild

- 4 dungeon chính đi theo thứ tự tùy ý, 100+ shrine ngắn, side quest không bắt buộc.

**Áp dụng**: POI "thử luyện ngắn" 1–3 phút (Phase 3 §3.4); dungeon dạng room template ngắn (Phase 3 §4.1).

## Kỹ thuật web 3D

| Nguồn | Điểm chính | Phase |
|---|---|---|
| 100 Three.js performance tips (2026) | LOD, nén texture KTX2/Basis, atlas giảm draw call, shader mediump trên mobile | 4 |
| AAA rendering techniques short list (2026) | Cascaded shadow, GPU instancing, triplanar PBR, screen-space fog | 4 |
| Three.js WebGPU renderer | Đang trở thành đường mặc định ở các bản Three.js mới | theo dõi, không trong 4 phase |

## Nguồn

- [Best Cultivation Games 2026 — bladerpg.com](https://www.bladerpg.com/en/cultivation-game/)
- [Best Xianxia Games in 2026 — bladerpg.com](https://www.bladerpg.com/en/xianxia-game/)
- [16 Best Wuxia Games in 2026 — bladerpg.com](https://www.bladerpg.com/en/wuxia-game/)
- [Where Winds Meet — Wikipedia](https://en.wikipedia.org/wiki/Where_Winds_Meet)
- [Where Winds Meet Gameplay Guide](https://www.wherewindsmeet.cc/gameplay)
- [Where Winds Meet review 2026 — Clutchrig](https://clutchrig.com/reviews/where-winds-meet-review-2026/)
- [Wuthering Waves: Masterclass on Pointless Open World Design — Medium](https://medium.com/@mizukkuro/wuthering-waves-masterclass-on-pointless-open-world-design-bd477f4ecdee)
- [Side Quests in Open World Games — Elden Ring & Witcher 3 — Medium](https://medium.com/@prashantranjan494/lets-chat-about-side-quests-in-video-games-6a02e8296d9e)
- [Open-World Games With The Best Side Quests — Game Rant](https://gamerant.com/open-world-games-best-side-quests-ranked/)
- [100 Three.js Tips That Actually Improve Performance (2026) — Utsubo](https://www.utsubo.com/blog/threejs-best-practices-100-tips)
- [A short list of rendering techniques used in modern AAA games — Cinevva](https://app.cinevva.com/blog/2026-05-03-aaa-rendering-techniques)
