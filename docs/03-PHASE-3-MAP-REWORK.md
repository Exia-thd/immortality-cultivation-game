# Phase 3 · Map Rework

> Thời lượng: 2–4 tuần · Ưu tiên: trung bình–cao
> Phụ thuộc: Phase 1 (quest dẫn dắt khám phá), Phase 2 (`WorldSystem` tách riêng)
> Quyết định đã chốt: **giữ cả 6 open zone và 9.999 dungeon**, chỉ nâng chất lượng.

## 1. Mục tiêu

1. Mỗi open zone có **bản sắc riêng** về cách chơi, không chỉ khác màu và cây.
2. Zone 2 × 2 km (vùng chơi bán kính 900 m) có nội dung phân bố hợp lý, có lý do để đi tới mọi khu vực.
3. Dungeon 9.999 map trở thành **endgame roguelite** có lý do cày (modifier + loot tier), không lặp cảm giác sau vài map.

### Definition of Done

- [x] 6 zone có 6 signature mechanic khác nhau, mỗi mechanic có ≥ 1 quest dạy cách chơi
- [x] Mỗi zone có layout plateau/landmark **riêng**, không còn công thức 4 góc ±350
- [x] Mỗi zone ≥ 3 landmark nhìn thấy từ xa ≥ 400 m — có 18 landmark, cao 20–60 m; chưa đo riêng từng cái ở mốc 400 m
- [x] Mỗi zone ≥ 12 điểm quan tâm (POI) ở vùng 300–800 m từ tâm — ≥ 20 POI/zone, trong đó test bắt buộc ≥ 6 ở vành 300–800 m (đúng mục tiêu §3.4)
- [x] Dungeon: ≥ 40 room template thủ công, ≥ 12 modifier, 5 tier loot — 48 template, 12 modifier
- [x] Hệ trang bị tối thiểu (3 slot) nhận loot từ dungeon
- [x] Test BFS walkability hiện có ([core.test.ts:559](../01-TongMonTruTinh/web-3d-rpg/tests/core.test.ts#L559)) vẫn pass trên mẫu 150+ map

## 2. Hiện trạng

| # | Vấn đề | Vị trí |
|---|---|---|
| M1 | 5/6 zone đặt 4 plateau ở 4 góc ≈ (±350, ±350) (~495 m từ tâm); Tuyết Lĩnh lệch một plateau lên chính Bắc | [openWorldGenerator.ts:390-435](../01-TongMonTruTinh/web-3d-rpg/src/core/openWorldGenerator.ts#L390-L435) |
| M2 | 6 floating island cùng kiểu mỗi zone | `getZoneFloatingIslands` |
| M3 | Nội dung xếp vòng tròn đồng tâm: 0–110 m · ~260 m · ~495 m (plateau) · ~560 m (camp biên) · 820 m (portal). Dải 110–250, 280–490, 600–820 m gần như trống | `generateOpenZoneBlueprint` |
| M0 | **Cả 6 zone dùng chung một bộ tọa độ cứng** cho 15 camp, 5 shrine, 4 tế đàn, 4 hazard, 26 thùng; mọi camp trong zone cùng HP/công | [openWorldGenerator.ts:880-1111](../01-TongMonTruTinh/web-3d-rpg/src/core/openWorldGenerator.ts#L880-L1111) — đây là nguyên nhân chính khiến các zone "giống nhau" |
| M4 | Monument chỉ 5 GLB dùng lại cho cả 24 plateau | `PlateauSpec.monument` |
| M5 | 6 layout archetype cho 9.999 dungeon | `LayoutArchetypeId` |
| M6 | Khác biệt giữa zone chủ yếu là màu, flora, hazard | `OPEN_WORLD_REGIONS` |
| M7 | Hazard chỉ 3 loại dùng chung (`flame_vent`, `lightning_obelisk`, `frost_mire`) | `HazardKind` |

## 3. Open zone

### 3.1 Signature mechanic mỗi zone

| Zone | Tier | Mechanic | Cách chơi | Tái dùng code có sẵn |
|---|---|---|---|---|
| **Thanh Vân Sơn Môn** | 1 | **Linh Mạch** | Mạch linh khí phát sáng dưới đất; đứng trên mạch + giữ `E` để hấp thụ → hồi MP, tích XP cảnh giới. Mạch cạn sau khi dùng, hồi sau 5 phút | `instancedFlora` (vẽ mạch), `shaderVfx` |
| **Thúy Trúc Tiên Lâm** | 2 | **Ẩn Thân Trúc Lâm** | Đứng trong bụi trúc dày → quái mất dấu; đánh lén từ sau = sát thương ×2.5. Ninja tuần tra có tầm nhìn hình nón | `enemyController` aggro range, `instancedGrass` |
| **Đào Hoa Tiên Cốc** | 3 | **Ngày / Đêm hai mặt** | Ban ngày NPC tiên nữ, hồ yên bình. Ban đêm cùng vị trí là hồ ly tinh, quái mạnh hơn, rương ẩn mới hiện. Quest khác nhau theo giờ | `cycleTimeOfDay`, `TimeOfDayMode` |
| **Tuyết Lĩnh Băng Phong** | 4 | **Hàn Khí** | Thanh "Hàn Khí" tăng dần khi ở ngoài trời; đầy → chậm và mất HP. Đứng gần lửa trại / dùng skill Hỏa / mặc áo bông để giảm | `frostSlowTimer`, `Bonfire_Lit.glb` |
| **Xích Diễm Hỏa Cốc** | 5 | **Dung Nham Triều** | Mặt dung nham dâng/hạ theo chu kỳ 90 s; lúc hạ lộ đường tắt và rương, lúc dâng phải lên cao/ngự phong | `waterShader` lava, `WATER_LEVEL` động |
| **Thái Cổ Lôi Đỉnh** | 6 | **Thiên Lôi** | Ở vùng trống → bị đánh dấu, 3 s sau sét đánh. Trú dưới mái/cây hoặc dùng Lôi Trụ dẫn sét vào quái. Người chơi hệ Lôi được hấp thụ sét | `thunderVfx`, `activeThunderStorms` |

Mỗi mechanic là 1 module nhỏ trong `src/systems/world/zoneMechanics/<zone>.ts` theo interface:

```ts
interface ZoneMechanic {
  zoneId: OpenWorldRegionId;
  init(ctx: GameContext): void;
  update(dt: number, ctx: GameContext): void;
  hudWidget?(): HTMLElement;   // thanh Hàn Khí, đồng hồ dung nham…
  dispose(): void;
}
```

### 3.2 Bố cục zone: từ công thức sang thiết kế tay

Thay `getZonePlateaus` / `getZoneFloatingIslands` sinh vị trí theo công thức bằng **file layout JSON viết tay** cho từng zone:

```
src/data/zones/
  sanctuary.layout.json
  bamboo_forest.layout.json
  ...
```

```ts
interface ZoneLayout {
  zoneId: OpenWorldRegionId;
  hubs: HubSpec[];            // làng/trạm: an toàn, có NPC, waypoint
  landmarks: LandmarkSpec[];  // to, cao, nhìn từ xa
  pois: PoiSpec[];            // điểm nhỏ: rương ẩn, bia đá, camp quái, puzzle
  plateaus: PlateauSpec[];    // giữ type cũ, vị trí tự do
  floatingIslands: FloatingIslandSpec[];
  paths: PathSpec[];          // đường mòn nối hub ↔ landmark
  dangerZones: DangerZoneSpec[]; // vùng quái tier cao
}
```

Terrain noise (`getZoneTerrainHeight`) giữ nguyên; layout chỉ đặt nội dung lên trên và làm phẳng nền tại hub/plateau như hiện tại.

Camp, shrine, tế đàn, hazard, thùng gỗ cũng chuyển vào layout JSON — bỏ các mảng tọa độ cứng dùng chung trong `generateOpenZoneBlueprint`. Giữ hàm `nudgeToDryLand` để tự đẩy điểm đặt ra khỏi nước.

### 3.3 Quy tắc bố cục

1. **Gradient nguy hiểm**: 0–200 m quanh điểm đến portal là an toàn (quái tier zone − 1), 200–600 m là tier zone, > 600 m và plateau boss là tier zone + 1.
2. **Quy tắc khoảng cách POI**: đứng ở bất kỳ đâu, chạy bộ ~25 giây phải gặp một POI. Tốc độ chạy của hero ~7–8 m/s → khoảng cách tới POI gần nhất ≤ ~180–200 m. (Bay ngự phong 22 m/s, tăng tốc 36 m/s — tức chỉ ~8 giây bay, nên khi bay người chơi sẽ thấy POI liên tục; đó là chủ ý.)
3. **Landmark định hướng**: mỗi zone ≥ 3 công trình cao (tháp, cây cổ thụ khổng lồ, tượng, núi có thác) đặt ở hướng khác nhau, có glow nhẹ ban đêm. Học Elden Ring: nhìn thấy → muốn tới.
4. **Đường mòn**: vẽ đường đá/đất nối hub với landmark (decal trên terrain shader), quái đặt dọc đường để dẫn người chơi.
5. **Không đối xứng**: không zone nào có 4 plateau ở 4 góc.

### 3.4 Loại POI

| Loại | Mô tả | Phần thưởng |
|---|---|---|
| Rương ẩn | Sau thác, trên đảo bay, dưới hồ | Item, linh thạch |
| Bia đá cổ | Đọc → lore + mảnh bia; đủ 5 mảnh mở công pháp | Kỹ năng, lore |
| Camp quái | 4–8 quái + rương canh giữ (đã có `campChests`) | Loot |
| Thử luyện ngắn | Puzzle 1–3 phút: đốt đèn theo thứ tự, đỡ đòn đúng nhịp, bay qua vòng | Linh thạch, outfit |
| Linh dược quý | Node thu thập hiếm, có quái canh | Item đột phá |
| Encounter | Spawn quest encounter (Phase 1) | Theo quest |
| Linh Mạch / mechanic node | Điểm tương tác mechanic của zone | Theo mechanic |

Mục tiêu: **≥ 12 POI/zone**, trong đó ≥ 6 nằm ở vành 300–800 m.

### 3.5 Landmark và monument

Monument hiện chỉ có 5 GLB. Không cần asset mới để bắt đầu — **ghép kit**:

- Ghép nhiều GLB có sẵn (`ArchBanner + Lamp01 + Rock + BellStructure`) thành prefab mới qua file JSON (`prefabs/*.json`: danh sách model + transform).
- Mỗi zone ≥ 3 prefab landmark riêng. Ví dụ sanctuary: Cửu Tầng Tháp Kiếm (xếp chồng MainAltar + BellStructure), Thác Thanh Vân, Cổ Tùng Vạn Niên (scale cây ×8).
- Sau Phase 4 có thể thay bằng model riêng mà không đổi layout.

### 3.6 NPC di chuyển giữa zone

Học Elden Ring/Genshin: 2–3 NPC có lộ trình qua nhiều zone theo tiến độ quest (ví dụ tu sĩ gặp nạn ở sanctuary → xuất hiện lại ở peach_valley khi player đạt Kim Đan, nhớ lựa chọn karma ở Phase 1).

Dữ liệu: `npcSchedules.json` — mỗi NPC một danh sách `{ condition, zoneId, position, dialogueId }`, chọn mục đầu tiên có condition đúng.

## 4. Dungeon 9.999 map → endgame roguelite

### 4.1 Giữ seed, đổi cách ghép

`generateDungeonBlueprint(mapId, difficulty)` vẫn là hàm tất định theo `mapId` — giữ API, giữ `MAX_MAP_ID = 9999`, giữ La Bàn chọn map.

Thay "6 layout archetype sinh tường" bằng **ghép room template thủ công**:

```
src/data/dungeon/rooms/
  entrance_*.json   (6)
  combat_*.json     (16)
  treasure_*.json   (6)
  puzzle_*.json     (6)
  rest_*.json       (3)
  elite_*.json      (5)
  boss_*.json       (6, mỗi biome 1)
```

Mỗi room: kích thước lưới, tường, cửa ra vào (N/S/E/W), điểm spawn, điểm rương, điểm hazard. Generator dùng `mulberry32(mapId)` chọn chuỗi room: `entrance → 3–7 phòng giữa → (elite) → boss`, nối cửa khớp hướng. 40+ template × thứ tự × biome × modifier → đủ khác biệt.

Dungeon chia **dải tầng**:

| Tầng | Số phòng giữa | Mở |
|---|---|---|
| 1–50 | 3 | Hướng dẫn, quest chain cũ |
| 51–500 | 4–5 | Modifier 1 |
| 501–2.000 | 5–6 | Modifier 2, elite room |
| 2.001–9.999 | 6–7 | Modifier 3, loot tier cao |

"~500 pattern thiết kế" trong quyết định = tổ hợp template có kiểm duyệt; số map vẫn là 9.999.

### 4.2 Modifier

Khi vào map ≥ 51, người chơi **chọn 1 trong 3** modifier ngẫu nhiên (theo seed). Modifier khó hơn = loot tốt hơn.

| Modifier | Hiệu ứng | Loot bonus |
|---|---|---|
| Huyết Nguyệt | Quái hút máu 15% | +20% |
| Cuồng Phong | Quái nhanh 25% | +15% |
| Phong Linh | Không dùng được đan | +30% |
| Thiên Lôi | Sét đánh ngẫu nhiên mọi người | +20% |
| Hư Không | Mất 2 HP/s, giết quái hồi 5% | +25% |
| Tinh Anh Tụ Hội | Gấp đôi quái tinh anh | +35% |
| Ngũ Hành Hỗn Loạn | Phản ứng nguyên tố ×1.5 cho cả quái | +15% |
| Đơn Đao | Không swap đội | +25% |
| Linh Mạch Khô | MP không tự hồi | +20% |
| Gương Ma | Quái phản 10% sát thương | +20% |
| Sương Mù | Tầm nhìn 25 m, minimap tắt | +15% |
| Thời Hạn | Hoàn thành trong 5 phút | +40% |

Tái dùng `EliteAffix` và `DIFFICULTIES` multipliers có sẵn.

### 4.3 Trang bị tối thiểu

Hiện không có gear → loot dungeon không có ý nghĩa. Thêm 3 slot, áp cho **cả đội** (không theo hero, tránh nhân 53 lần công sức):

| Slot | Chỉ số chính |
|---|---|
| Pháp Bảo | Công |
| Hộ Phù | Thủ, HP |
| Ngọc Bội | Bạo kích, nguyên tố |

| Tier | Tên | Tầng rơi | Số dòng phụ |
|---|---|---|---|
| 1 | Phàm phẩm (trắng) | 1+ | 0 |
| 2 | Linh phẩm (lam) | 30+ | 1 |
| 3 | Bảo phẩm (tím) | 300+ | 2 |
| 4 | Tiên phẩm (vàng) | 1.500+ | 3 |
| 5 | Hồng Mông (đỏ) | 5.000+ | 3 + hiệu ứng đặc biệt |

**Yêu Đan** (học Echo của Wuthering Waves): boss dungeon rơi Yêu Đan mang tên boss, gắn vào Ngọc Bội để có 1 hiệu ứng chủ động. Thợ rèn `smith_lao_thiet` (Phase 1) mở chức năng nâng cấp/tách gear.

### 4.4 Bảng xếp hạng cá nhân

Lưu local: tầng cao nhất mỗi độ khó, thời gian nhanh nhất mỗi dải tầng. Hiện trong La Bàn.

## 5. Task breakdown

| # | Task | Ngày |
|---|---|---|
| 3.1 | `ZoneLayout` schema + loader + chuyển layout hiện tại sang JSON (giữ nguyên vị trí để so sánh) | 1.5 |
| 3.2 | Thiết kế lại layout 6 zone (hub, landmark, POI, path, danger) | 4 |
| 3.3 | Prefab kit ghép GLB + 18 landmark | 2 |
| 3.4 | Path decal trên terrain shader | 1 |
| 3.5 | 6 zone mechanic module + HUD widget | 5 |
| 3.6 | 6 quest dạy mechanic (dùng engine Phase 1) | 1.5 |
| 3.7 | POI types (bia đá, thử luyện, linh dược) | 2 |
| 3.8 | NPC schedule xuyên zone | 1 |
| 3.9 | Room template schema + 48 room | 4 |
| 3.10 | Generator ghép room + dải tầng | 2 |
| 3.11 | Modifier chọn 1/3 | 1.5 |
| 3.12 | Gear 3 slot + 5 tier + Yêu Đan + UI | 3 |
| 3.13 | Test + cân bằng + playtest | 2 |
| | **Tổng** | **~31 ngày** (song song được 3.2–3.8 với 3.9–3.12 nếu 2 người) |

## 6. Test cần thêm

1. Mọi layout JSON load được; mọi hub/POI nằm trên đất đi được và không trong collider
2. Khoảng cách tối đa từ điểm bất kỳ (lưới 50 m) tới POI gần nhất ≤ 200 m
3. Không zone nào có 4 plateau đối xứng (kiểm tra độ lệch vị trí)
4. Dungeon: 150+ mapId mẫu → BFS từ entrance tới boss luôn tồn tại (mở rộng test hiện có)
5. Room ghép: mọi cửa nối khớp hướng
6. Cùng mapId → cùng blueprint (tất định)
7. Modifier áp đúng multiplier
8. Gear tier không rơi dưới tầng tối thiểu
9. Zone mechanic: Hàn Khí tăng ngoài trời, giảm gần lửa; dung nham hạ mở collider đường tắt

## 7. Rủi ro

| Rủi ro | Giảm thiểu |
|---|---|
| Thiết kế tay 6 zone tốn thời gian | Làm sanctuary + bamboo trước, playtest, rồi nhân rộng |
| Zone mechanic gây khó chịu (Hàn Khí, Thiên Lôi) | Ngưỡng mềm, có cảnh báo HUD, độ khó Phàm Nhân giảm 50% |
| Gear phá cân bằng combat hiện có | Gear cộng tối đa +60% công ở tier 5; chỉnh sau playtest |
| Save cũ không có gear/layout mới | SaveDataV4 thêm `equipment`, mặc định rỗng |


## 8. Kết quả triển khai (2026-12-26)

Đã làm đủ các hạng mục 3.1–3.12. Những chỗ khác với thiết kế ban đầu:

| Thiết kế | Thực tế | Lý do |
|---|---|---|
| Layout và room template bằng JSON | File TypeScript (`src/data/zones/*.ts`, `src/data/dungeon/rooms.ts`) | Được kiểm kiểu lúc biên dịch, không cần viết loader |
| `npcSchedules.json` | Trường `when` và `hours` trong `npcs.ts` | Dùng lại bộ điều kiện của quest |
| Huyết Nguyệt: quái hút 15% sát thương | Mỗi đòn trúng người chơi hồi 5% HP cho quái, boss 1% | Hút theo sát thương gần như vô nghĩa ở tầng sâu vì HP quái quá lớn |
| Gương Ma: phản 10% | Phản 10%, trần 1,5% HP mỗi đòn, không gây chết | Không có trần thì tự chết khi sát thương cao |
| Hư Không: mất 2 HP/s | Mất 1% HP tối đa mỗi giây, không gây chết | 2 HP/s không đáng kể khi HP vài nghìn |
| SaveDataV4 | Mở rộng `progress` của V3, thiếu trường thì lấy mặc định | Không cần thêm một bước nâng cấp save |
| Phòng "puzzle" | Phòng "trap": bãi bẫy phải canh nhịp để tới rương | Puzzle đúng nghĩa chưa làm trong dungeon |
| Thử luyện "đỡ đòn đúng nhịp" | Chưa làm; có thử luyện thắp đèn và bay qua vòng | Để dành |
| Thưởng outfit cho thử luyện | Linh thạch, XP, điểm tu luyện | 200 outfit vốn đã mở miễn phí được |

Thay đổi cân bằng: đường cong HP/công của quái giữ nguyên tới tầng 50, sau đó tăng chậm lại. Trước đây HP quái tầng 9.999 gấp khoảng 6.300 lần tầng 1 nên không ai đánh nổi; giờ khoảng 160 lần. Con số này dựa trên tính toán, **chưa có playtest dài** ở tầng sâu.
