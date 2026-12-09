# Danh Mục Model 3D & Tài Nguyên Sử Dụng — Thanh Vân Bí Cảnh 3D

Tài liệu này liệt kê đầy đủ toàn bộ model 3D, animation, texture và âm thanh đang sử dụng trong `01-TongMonTruTinh/web-3d-rpg/public/`.

- Các model **có link nguồn trực tiếp** được ghi đầy đủ URL tải, tác giả và bản quyền ngay trong bảng.
- Các model **không có link nguồn online** (model custom hoặc bản tải trước không lưu URL) được lưu trữ nguyên bản tại thư mục [`asset_store/`](./asset_store/README.md) để đảm bảo dự án luôn tái tạo được 100%.

---

## 1. 53 Nhân Vật Chơi Được (`HERO_CLASSES`)

### 1.1. 4 Nhân Vật Mới & Custom (Sketchfab có link + `asset_store/woman_01/`)

| # | Hero ID | Tên Nhân Vật | File Trong Game (`public/models/`) | Nguồn / Link Tải Hoặc Kho Lưu Trữ | Tác Giả / Ghi Chú | Bản Quyền |
|---:|---|---|---|---|---|---|
| 1 | `HaLamDoThi` | **Hạ Lam** | `sketchfab/sf_woman_01.glb` | Local Archive: [`asset_store/woman_01/`](./asset_store/woman_01/) (`Woman_01.fbx` + `Woman_01.fbm.zip`) | Syerulizzat 3D (`Woman_Free` — đã giảm 940K→96K tris & gắn 22 xương bằng `scripts/build-woman01.mjs`) | Custom Local |
| 2 | `LangHieuVu` | **Lăng Hiểu Vũ** | `sketchfab/sf_ling_xiaoyu.glb` | https://sketchfab.com/3d-models/ling-xiaoyu-60c5b58fbdb143fdb51980046fdad761 | Sketchfab (gộp 1.215→22 xương & nén `< 5 MB` bằng `scripts/build-new-sketchfab.mjs`) | CC Attribution |
| 3 | `BachYTienNu` | **Bạch Y Tiên Nữ** | `sketchfab/sf_ancient_china.glb` | https://sketchfab.com/3d-models/beautiful-women-in-ancient-china-29d936ffd3c84dde9a3a69637c596363 | Sketchfab (chuẩn hóa Y-up 1.74m & gắn 22 xương bằng `scripts/build-new-sketchfab.mjs`) | CC Attribution |
| 4 | `HoaVuKyBao` | **Hỏa Vũ Kỳ Bào** | `sketchfab/sf_mai_qipao.glb` | https://sketchfab.com/3d-models/mai-shiranui-chinese-qipao-edition-afd72333b0154d40a1d5d9be85cad365 | Sketchfab (sửa vật liệu PBR & gắn 22 xương bằng `scripts/build-new-sketchfab.mjs`) | CC Attribution |

### 1.2. 9 Nhân Vật Sketchfab Đời Đầu (Không lưu URL gốc → Lưu nguyên bản trong `asset_store/sketchfab_originals/`)

| # | Hero ID | Tên Nhân Vật | File Trong Game (`public/models/`) | Kho Lưu Trữ Bản Gốc | Ghi Chú Xử Lý (`scripts/fix-sketchfab-models.mjs`) |
|---:|---|---|---|---|---|
| 5 | `TuyetMaiMielsie` | **Tuyết Mai (Mielsie)** | `sketchfab/sf_mielsie_snowberry.glb` | [`asset_store/sketchfab_originals/sf_mielsie_snowberry.glb`](./asset_store/sketchfab_originals/sf_mielsie_snowberry.glb) | Hạ tay phải DQS không cắt áo + gắn bàn tay 5 ngón đối xứng + chỉnh khớp chân |
| 6 | `QuyenNuHocDuong` | **Bạch Linh** | `sketchfab/sf_school_fighter.glb` | [`asset_store/sketchfab_originals/sf_school_fighter.glb`](./asset_store/sketchfab_originals/sf_school_fighter.glb) | Phản chiếu tay trái sang phải qua mặt phẳng đối xứng thân 18.75° |
| 7 | `HuyetTocNuVuong` | **Huyết Cơ (Vampire)** | `sketchfab/sf_vampire_girl.glb` | [`asset_store/sketchfab_originals/sf_vampire_girl.glb`](./asset_store/sketchfab_originals/sf_vampire_girl.glb) | Cân chỉnh khớp hông/đùi đối xứng |
| 8 | `ThieuNuHoodie` | **Khả Nhi (Hoodie)** | `sketchfab/sf_asian_hoodie.glb` | [`asset_store/sketchfab_originals/sf_asian_hoodie.glb`](./asset_store/sketchfab_originals/sf_asian_hoodie.glb) | Cân chỉnh khớp hông/đùi đối xứng |
| 9 | `PhongNhanJett` | **Phong Vũ (Jett)** | `sketchfab/sf_jett_valorant.glb` | [`asset_store/sketchfab_originals/sf_jett_valorant.glb`](./asset_store/sketchfab_originals/sf_jett_valorant.glb) | Nguyên bản đã rig chuẩn A-Pose |
| 10 | `ThieuNuPunk` | **Lam Yên** | `sketchfab/sf_punk_girl.glb` | [`asset_store/sketchfab_originals/sf_punk_girl.glb`](./asset_store/sketchfab_originals/sf_punk_girl.glb) | Chuẩn hóa hình thể & chân dài VRM-body |
| 11 | `DaMiHoangHon` | **Hồng Diệp** | `sketchfab/sf_sexy_girl.glb` | [`asset_store/sketchfab_originals/sf_sexy_girl.glb`](./asset_store/sketchfab_originals/sf_sexy_girl.glb) | Chuẩn hóa hình thể & bodysuit VRM-body |
| 12 | `VuNuLeggings` | **Tử Hồng** | `sketchfab/sf_leggings_girl.glb` | [`asset_store/sketchfab_originals/sf_leggings_girl.glb`](./asset_store/sketchfab_originals/sf_leggings_girl.glb) | Chuẩn hóa hình thể VRM-body |
| 13 | `CoBeKeoNgot` | **Mộng Vi** | `sketchfab/sf_just_a_girl.glb` | [`asset_store/sketchfab_originals/sf_just_a_girl.glb`](./asset_store/sketchfab_originals/sf_just_a_girl.glb) | Chuẩn hóa hình thể & chân dài VRM-body |

### 1.3. 13 Nữ Hiệp Sketchfab Chân Dài Đợt 2 (Đang Hoạt Động — Lưu bản `.glb` trong `asset_store/sketchfab_originals/`)

| # | Hero ID | Tên Nhân Vật | File Trong Game (`public/models/`) | Kho Lưu Trữ Bản Lưu | Ghi Chú (`scripts/fix-new-sketchfab-models.mjs`) |
|---:|---|---|---|---|---|
| 14 | `LuyenTruMitsuri` | **Mitsuri · Luyến Trụ** | `sketchfab/sf_mitsuri_bikini.glb` | [`asset_store/sketchfab_originals/sf_mitsuri_bikini.glb`](./asset_store/sketchfab_originals/sf_mitsuri_bikini.glb) | Free-arm rig chuẩn, 4.84 MiB |
| 15 | `NuChienBinhCammy` | **Cammy · Đặc Nhiệm Xoáy Tiễn** | `sketchfab/sf_cammy_bikini.glb` | [`asset_store/sketchfab_originals/sf_cammy_bikini.glb`](./asset_store/sketchfab_originals/sf_cammy_bikini.glb) | DQS T-pose→A-pose -52° + sửa vai/nách mượt & khóa cằm Head, 2.10 MiB |
| 16 | `HaiYenHaNhat` | **Hải Yến · Vũ Cơ Biển Xanh** | `sketchfab/sf_bikini_summer2.glb` | [`asset_store/sketchfab_originals/sf_bikini_summer2.glb`](./asset_store/sketchfab_originals/sf_bikini_summer2.glb) | Free-arm rig chuẩn, 1.49 MiB |
| 17 | `AnhKimHaiDao` | **Ánh Kim · Nữ Thần Nắng Vàng** | `sketchfab/sf_blonde_bikini.glb` | [`asset_store/sketchfab_originals/sf_blonde_bikini.glb`](./asset_store/sketchfab_originals/sf_blonde_bikini.glb) | DQS T-pose→A-pose -52° + sửa vai/nách mượt & cắt viền vai thừa Prim[1], 1.75 MiB |
| 18 | `HacSaBiAn` | **Hắc Sa · Ảnh Kiếm Bịt Mắt** | `sketchfab/sf_black_bikini.glb` | [`asset_store/sketchfab_originals/sf_black_bikini.glb`](./asset_store/sketchfab_originals/sf_black_bikini.glb) | DQS T-pose→A-pose -52° + sửa vai/nách mượt & cắt viền vai thừa Prim[1], 1.59 MiB |
| 19 | `RosalynxNuTuong` | **Rosalynx · Hồng Bạo Nữ Tướng** | `sketchfab/sf_rosalynx_pink.glb` | [`asset_store/sketchfab_originals/sf_rosalynx_pink.glb`](./asset_store/sketchfab_originals/sf_rosalynx_pink.glb) | DQS mở dáng bước chéo + tách sạch tóc hồng + xóa dải ren thừa sau đùi |
| 20 | `HacNgocDaHoi` | **Hắc Ngọc · Dạ Hội Siêu Mẫu** | `sketchfab/sf_ruffle_dress.glb` | [`asset_store/sketchfab_originals/sf_ruffle_dress.glb`](./asset_store/sketchfab_originals/sf_ruffle_dress.glb) | DQS khép chân 29cm→15cm (hết đi 2 hàng) + tách váy bèo |
| 21 | `HongDiepDaHoi` | **Hồng Điệp · Váy Đỏ Dạ Vũ** | `sketchfab/sf_sexy_dress_woman.glb` | [`asset_store/sketchfab_originals/sf_sexy_dress_woman.glb`](./asset_store/sketchfab_originals/sf_sexy_dress_woman.glb) | DQS mở chân bước chéo + chuẩn hóa tay & váy đỏ |
| 22 | `AerithHongY` | **Aerith · Hồng Y Thánh Nữ** | `sketchfab/sf_aerith_dress.glb` | [`asset_store/sketchfab_originals/sf_aerith_dress.glb`](./asset_store/sketchfab_originals/sf_aerith_dress.glb) | Giữ nguyên 9 primitive/material, sửa xương tay A-pose & khóa váy đỏ |
| 23 | `CyberpunkHongAnh` | **Hồng Ảnh · Sát Thủ Cyberpunk** | `sketchfab/sf_cyberpunk_women.glb` | [`asset_store/sketchfab_originals/sf_cyberpunk_women.glb`](./asset_store/sketchfab_originals/sf_cyberpunk_women.glb) | Free-arm rig chuẩn, 1.64 MiB |
| 24 | `HinataBikini` | **Hinata · Bạch Nhãn Nhu Quyền** | `sketchfab/sf_hinata_bikini.glb` | [`asset_store/sketchfab_originals/sf_hinata_bikini.glb`](./asset_store/sketchfab_originals/sf_hinata_bikini.glb) | Cân tỉ lệ chân 50.5% + sửa vai cầu tròn & DQS hạ tay A-pose |
| 25 | `NgocDaoTienCo` | **Ngọc Đào · Kim Quang Tiên Cơ** | `sketchfab/sf_stylized_tpose.glb` | [`asset_store/sketchfab_originals/sf_stylized_tpose.glb`](./asset_store/sketchfab_originals/sf_stylized_tpose.glb) | Re-weight giải phẫu 2 nách/vai mượt + khóa ngực bikini & tóc hồng sau lưng, 1.43 MiB |
| 26 | `ThanhNhaDuoiNgua` | **Thanh Nhã · Kiếm Vũ Thanh Lịch** | `sketchfab/sf_elegance_simplicity.glb` | [`asset_store/sketchfab_originals/sf_elegance_simplicity.glb`](./asset_store/sketchfab_originals/sf_elegance_simplicity.glb) | Topological arm flood-fill + DQS duỗi tay & khép chân trái |

### 1.4. 3 Nhân Vật VRM Nguyên Khối (Không có URL trong script → Lưu nguyên bản trong `asset_store/vrm_originals/`)

| # | Hero ID | Tên Nhân Vật | File Trong Game (`public/models/`) | Kho Lưu Trữ Bản Gốc | Metadata Nhúng (Title / Author) |
|---:|---|---|---|---|---|
| 27 | `ChienCoAnhDaoV2` | **Anh Đào (Nguyên Khối)** | `vrm/vrm_review_anhdao.vrm` | [`asset_store/vrm_originals/vrm_review_anhdao.vrm`](./asset_store/vrm_originals/vrm_review_anhdao.vrm) | `AvatarSample_B` · VRoid |
| 28 | `BongChuyenHaNhatV2` | **Hạ Vũ (Nguyên Khối)** | `vrm/vrm_review_havu.vrm` | [`asset_store/vrm_originals/vrm_review_havu.vrm`](./asset_store/vrm_originals/vrm_review_havu.vrm) | `AvatarSample_A` · VRoid |
| 29 | `TuyetMaiMielsieV2` | **Tuyết Mai (Nguyên Khối)** | `vrm/vrm_review_tuyetmai.vrm` | [`asset_store/vrm_originals/vrm_review_tuyetmai.vrm`](./asset_store/vrm_originals/vrm_review_tuyetmai.vrm) | `alice` · ailm32442 |

### 1.5. 24 Nhân Vật VRM Gốc Thanh Vân Bí Cảnh (Có đầy đủ link tải trực tiếp từ HuggingFace)

| # | Hero ID | Tên Nhân Vật | File Trong Game (`public/models/`) | Link Tải Trực Tiếp | Tác Giả (VRM Meta) |
|---:|---|---|---|---|---|
| 30 | `KiemTu` | **Bạch Tuyết Nhi** | `vrm/jk_black_long.vrm` | https://huggingface.co/datasets/ayyappanallamothu4/vrm-premium-models/resolve/main/22.vrm | 水銀メイド |
| 31 | `AnhTu` | **Tô Mộc Tuyết** | `vrm/jk_black_bob.vrm` | https://huggingface.co/datasets/ayyappanallamothu4/vrm-premium-models/resolve/main/8.vrm | 水銀メイド |
| 32 | `PhapTu` | **Lâm Thanh Nguyệt** | `vrm/vrm_flame_girl.vrm` | https://huggingface.co/datasets/ayyappanallamothu4/vrm-premium-models/resolve/main/18.vrm | 水銀メイド |
| 33 | `LoiCo` | **Lôi Thanh Dao** | `vrm/vrm_thunder_girl.vrm` | https://huggingface.co/datasets/ayyappanallamothu4/vrm-premium-models/resolve/main/33.vrm | AnimeFreak |
| 34 | `ThuyTien` | **Thẩm Thủy Liên** | `vrm/vrm_water_girl.vrm` | https://huggingface.co/datasets/shuaishuaicdp/VRM/resolve/main/6231013805233726257.vrm | とまこ |
| 35 | `HuyetAnh` | **Sở Hồng Loan** | `vrm/vrm_blood_girl.vrm` | https://huggingface.co/datasets/ayyappanallamothu4/vrm-premium-models/resolve/main/27.vrm | animefreak |
| 36 | `NhamSu` | **Mộ Dung Cẩm** | `vrm/vrm_hanfu_red.vrm` | https://huggingface.co/datasets/ayyappanallamothu4/vrm-premium-models/resolve/main/32.vrm | VRoid Hub |
| 37 | `TinhHa` | **Hạ Tinh Hà** | `vrm/vrm_starlight.vrm` | https://huggingface.co/datasets/ayyappanallamothu4/vrm-premium-models/resolve/main/6.vrm | Anime freak |
| 38 | `MieuTien` | **Bạch Linh Miêu** | `vrm/vrm_cat_qipao.vrm` | https://huggingface.co/datasets/ayyappanallamothu4/vrm-premium-models/resolve/main/21.vrm | Rurune |
| 39 | `HaNhatDao` | **Hạ Nhật Dao** | `vrm/vrm_summer_mini.vrm` | https://huggingface.co/datasets/ayyappanallamothu4/vrm-premium-models/resolve/main/12.vrm | animefreak |
| 40 | `LinhSanNhi` | **Linh San Nhi** | `vrm/vrm_summer_short.vrm` | https://huggingface.co/datasets/ayyappanallamothu4/vrm-premium-models/resolve/main/13.vrm | AnimeFreak |
| 41 | `CuuViHo` | **Tô Cửu Vĩ** | `vrm/vrm_fox_fairy.vrm` | https://huggingface.co/datasets/ayyappanallamothu4/vrm-premium-models/resolve/main/20.vrm | AnimeFreak |
| 42 | `MongDiep` | **Hoa Mộng Điệp** | `vrm/vrm_odango_girl.vrm` | https://huggingface.co/datasets/shuaishuaicdp/VRM/resolve/main/7759704671414503471.vrm | とまこ |
| 43 | `DaoNguyetLy` | **Đào Nguyệt Ly** | `vrm/vrm_flower_girl.vrm` | https://huggingface.co/datasets/shuaishuaicdp/VRM/resolve/main/7059432225102797152.vrm | とまこ |
| 44 | `MacDiepYen` | **Mặc Điệp Yến** | `vrm/vrm_midriff_shorts.vrm` | https://huggingface.co/datasets/chienngoc2/immergo-vrm-assets/resolve/main/Erika_Outfit2.vrm | pixiv VRoid Project |
| 45 | `MieuHaSan` | **Miêu Hạ San** | `vrm/vrm_beach_bikini.vrm` | https://huggingface.co/datasets/chienngoc2/immergo-vrm-assets/resolve/main/YumiOurfit2.vrm | pixiv VRoid Project |
| 46 | `DaMieuLinh` | **Dạ Miêu Linh** | `vrm/vrm_goth_cat_mini.vrm` | https://huggingface.co/camenduru/vrm/resolve/main/1523055959633311930.vrm | Lucky |
| 47 | `LamDaoTien` | **Lâm Đào Tiên** | `vrm/vrm_pink_strapless.vrm` | https://huggingface.co/camenduru/vrm/resolve/main/394038051522433296.vrm | Dahlia // Reira |
| 48 | `TuViNhi` | **Tử Vi Nhi** | `vrm/vrm_violet_fantasy.vrm` | https://huggingface.co/datasets/sp2772/VIVIAN_VRM/resolve/main/vivian.vrm | moHoYo (fan VRM) |
| 49 | `PhuongKimHoang` | **Phượng Kim Hoàng** | `vrm/vrm_phoenix_goddess.vrm` | https://huggingface.co/datasets/chienngoc2/immergo-vrm-assets/resolve/main/phuongkimhoang.vrm | SP |
| 50 | `BachNgungBang` | **Bạch Ngưng Băng** | `vrm/vrm_abyss_empress.vrm` | https://huggingface.co/datasets/chienngoc2/immergo-vrm-assets/resolve/main/bainingning.vrm | 魔白ごしっく |
| 51 | `KimonoKiem` | **Lý Thanh Phong** *(Nam)* | `vrm/savi_xianyi.vrm` | https://huggingface.co/datasets/ayyappanallamothu4/vrm-premium-models/resolve/main/29.vrm | siroihakumai |
| 52 | `HanPhucDao` | **Triệu Vô Cực** *(Nam)* | `vrm/savi_china.vrm` | https://huggingface.co/datasets/ayyappanallamothu4/vrm-premium-models/resolve/main/10.vrm | siroihakumai |
| 53 | `ChienGiapMa` | **Lục Hắc Uyên** *(Nam)* | `vrm/savi_battle.vrm` | https://huggingface.co/datasets/ayyappanallamothu4/vrm-premium-models/resolve/main/25.vrm | siroihakumai |

### 1.6. 3 Asset Lưu Trữ Tạm Gỡ Khỏi Roster (Giữ nguyên file trong `asset_store/` để chỉnh sau)

| Tên Nhân Vật (Tạm Gỡ) | Kho Lưu Trữ (`asset_store/`) | Lý Do Tạm Gỡ / Migration Save |
|---|---|---|
| **Ravenyth · Nữ Hoàng Đêm** | [`asset_store/sketchfab_originals/sf_ravenyth_empress.glb`](./asset_store/sketchfab_originals/sf_ravenyth_empress.glb) | Áo choàng & tay dính liền nguyên khối (save cũ tự chuyển sang `HacNgocDaHoi`) |
| **Tiểu Lộc · Linh Lộc Rừng Xanh** | [`asset_store/sketchfab_originals/sf_bikini_deer.glb`](./asset_store/sketchfab_originals/sf_bikini_deer.glb) | Tay phải chống sát hông + tóc phủ vai (save cũ tự chuyển sang `HaiYenHaNhat`) |
| **Mỹ Nhân · Nữ Thần Đảo Ngọc** | [`asset_store/sketchfab_originals/sf_stylized_women.glb`](./asset_store/sketchfab_originals/sf_stylized_women.glb) | 2 bàn tay dính liền đùi/hông trên tượng Tripo 1 khối (save cũ tự chuyển sang `AnhKimHaiDao`) |

*(Ghi chú: `vrm/vrm_elder_female.vrm` dùng cho NPC Trưởng Lão — tải từ `https://huggingface.co/datasets/ayyappanallamothu4/vrm-premium-models/resolve/main/30.vrm`.)*

---

## 2. Quái Vật, Boss & Avatar Phụ (`public/models/realistic/`)

- **Nguồn Mixamo Refined GLB** (18 file): `https://huggingface.co/datasets/Linzhan/Mixamo-Animations-Characters/resolve/main/character_refined_glb/<tên_file>`
  - `Akai_E_Espiritu.glb`, `Arissa.glb`, `Brute.glb`, `Demon_T_Wiezzorek.glb`, `Dreyar_By_M.Aure.glb`, `Erika_Archer.glb`, `Goblin_D_Shareyko.glb`, `Maw_J_Laygo.glb`, `Mutant.glb`, `Nightshade_J_Friedrich.glb`, `Ninja.glb`, `Paladin_J_Nordstrom.glb`, `Parasite_L_Starkie.glb`, `Pumpkinhulk_L_Shaw.glb`, `Skeletonzombie_T_Avelange.glb`, `Vampire_A_Lusth.glb`, `Warrok_W_Kurniawan.glb`, `Wizard.glb`.
- **Nguồn TalkingHead Avatars** (2 file fallback):
  - `vroid.glb` — https://raw.githubusercontent.com/met4citizen/TalkingHead/main/avatars/vroid.glb
  - `brunette.glb` — https://raw.githubusercontent.com/met4citizen/TalkingHead/main/avatars/brunette.glb

---

## 3. Bộ 22 Animation Dùng Chung (`public/models/anims/`)

- **Nguồn**: `https://huggingface.co/datasets/Linzhan/Mixamo-Animations-Characters/resolve/main/animation/<tên_file>`
- **Danh sách (22 `.fbx`)**: `Breathing_Idle.fbx`, `Falling_Back_Death.fbx`, `Falling_Idle.fbx`, `Female_Walk.fbx`, `Floating.fbx`, `Flying.fbx`, `Front_Twist_Flip.fbx`, `Great_Sword_Attack.fbx`, `Great_Sword_High_Spin_Attack.fbx`, `Great_Sword_Idle.fbx`, `Great_Sword_Jump_Attack.fbx`, `Great_Sword_Run.fbx`, `Great_Sword_Slash.fbx`, `Great_Sword_Slash_3.fbx`, `Great_Sword_Walk.fbx`, `Happy_Idle.fbx`, `Hit_Reaction_4.fbx`, `Jogging.fbx`, `Jump.fbx`, `Roar.fbx`, `Sprinting_Forward_Roll.fbx`, `Standing_2H_Magic_Area_Attack_02.fbx`.

---

## 4. Kiến Trúc, Thiên Nhiên, Hầm Ngục & Vũ Khí

| Nhóm Thư Mục | Số File | Nguồn Chính Thức | Bản Quyền |
|---|---:|---|---|
| `public/models/scenery/` (27 GLB: `ArchBanner`, `BellStructure`, `Dragon`, `MainAltar`, `Portal`, `Lamp01`, `OutterLamp`, `Sakura01_Art`, `Shrine_Art`, `Mountain01/02`, `ArtTree01–04`, `AbmTree01`, `AeroTree01`, `HoloTree01`, `BranchFlowers01`, `ArtBush01/02`, `ArtFlower01/02`, `ArtGrass01`, `ArtMushroom01`, `ArtRock01`, `CrystalCluster`) | 27 | https://github.com/ToxSam/cc0-models-Polygonal-Mind | CC0 |
| `public/models/nature/` (23 GLB: `Bamboo_1–3`, `PineTree_*`, `Willow_*`, `CommonTree_*`, `Rock_*`, `Bush_1`, `Flowers`, `Grass`, `Gazebo`, `Bonfire_Lit`) | 23 | https://github.com/trebeljahr/quaternius-showcase (Quaternius Packs) | CC0 |
| `public/models/dungeon/` (23 GLB: `floor_tile_*`, `wall_*`, `pillar*`, `torch_*`, `chest*`, `table_*`, `barrel_*`, `crates_*`, `banner_*`, `coin_*`, `bottle_*`, `key`) | 23 | https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0 | CC0 |
| `public/models/characters/` (4 GLB), `enemies/` (4 GLB), `weapons/` (3 GLTF + textures) | 17 | https://kaylousberg.itch.io/ (KayKit Character / Adventurers / Skeletons / Dungeon Packs) | CC0 |
| `public/models/weapons/katana_scifi.glb` (Vũ khí 3D Sci-Fi Katana dùng trong `hengdaoWeapon.ts`) | 1 | Local Archive: [`asset_store/weapons_originals/katana_scifi.glb`](./asset_store/weapons_originals/katana_scifi.glb) (bản lưu từ commit `e343d99` / `7883bb5`, không lưu URL gốc) | Custom Local |

---

## 5. Texture Địa Hình, HDRI Bầu Trời, VFX & Âm Thanh

| Nhóm Tài Nguyên | Nguồn Chính Thức | Script Tải | Bản Quyền |
|---|---|---|---|
| **PBR Terrain Textures (1K)** (`aerial_grass_rock`, `forrest_ground_01`, `snow_02`, `rock_wall_02`, `cobblestone_pavement`) | https://polyhaven.com/textures (`dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/`) | `scripts/download-assets.mjs` | CC0 |
| **360° HDRI Skyboxes (1K)** (`aristea_wreck_puresky`, `belfast_sunset`, `kloppenheim_02_puresky`) | https://polyhaven.com/hdris (`dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/`) | `scripts/download-assets.mjs` | CC0 |
| **VFX Particle Textures** (`public/textures/vfx/`) | https://github.com/Calinou/kenney-particle-pack | `scripts/download-vfx.mjs` | CC0 |
| **SFX RPG & Impact** (`public/audio/sfx/`) | https://github.com/Boyquotes/kenney-rpg-audio-for-godot & https://github.com/Boyquotes/kenney-impact-sounds-for-godot | `scripts/download-audio.mjs` | CC0 |
| **BGM & SFX Cổ Trang / Sấm Sét** (`guzheng_explore.mp3`, `boss_battle.ogg`, `nature_ambience.ogg`, `Sword_Clash`, `Nosferatu_thunderclap`) | Wikimedia Commons (Antti Luode, Gravity Sound, Richard Humphries — xem URL chi tiết trong `scripts/download-audio.mjs`) | `scripts/download-audio.mjs` | CC / Public Domain |


---

## 7. Bộ Model & Texture Photogrammetry Thật 100% CC0 (`Poly Haven`)

Tải & tối ưu tự động (simplify + nén Meshopt) bằng [`scripts/download-realistic-nature.mjs`](./web-3d-rpg/scripts/download-realistic-nature.mjs):

| Nhóm | File trong `public/` | Nguồn Poly Haven CC0 | Bản Quyền |
|---|---|---|---|
| **Đá Rêu & Tảng Đá Thật** | `models/realistic_nature/ph_rock_moss_01.glb`, `ph_rock_moss_02.glb`, `ph_boulder_01.glb`, `ph_rock_07.glb`, `ph_rock_09.glb` | `rock_moss_set_01`, `rock_moss_set_02`, `boulder_01`, `rock_07`, `rock_09` (https://polyhaven.com/models) | CC0 1.0 |
| **Vách Núi & Dãy Núi Chân Trời** | `models/realistic_nature/ph_rock_face_01.glb`, `ph_rock_face_02.glb`, `ph_cliff_01.glb`, `ph_mountainside.glb` | `rock_face_01`, `rock_face_02`, `namaqualand_cliff_01`, `mountainside` | CC0 1.0 |
| **Cây Thông, Cây Rừng & Thân Cây Rêu** | `models/realistic_nature/ph_fir_tree.glb`, `ph_forest_tree.glb`, `ph_quiver_tree.glb`, `ph_dead_trunk.glb`, `ph_stump.glb` | `fir_sapling`, `tree_small_02`, `quiver_tree_02`, `dead_tree_trunk_02`, `tree_stump_01` | CC0 1.0 |
| **Dương Xỉ, Bụi Rậm, Rêu & Bệ Lửa Đá** | `models/realistic_nature/ph_fern.glb`, `ph_shrub_02.glb`, `ph_shrub_03.glb`, `ph_shrub_04.glb`, `ph_shrub_sorrel.glb`, `ph_moss.glb`, `ph_fire_pit.glb` | `fern_02`, `shrub_02`, `shrub_03`, `shrub_04`, `shrub_sorrel_01`, `moss_01`, `stone_fire_pit` | CC0 1.0 |
| **6 Bộ Texture Địa Hình 2K PBR** | `textures/terrain/{forest_ground_04, brown_mud_leaves_01, rock_face_03, mossy_rock, stone_tiles_02, ganges_river_pebbles}_{diff,nor,rough}.jpg` | https://polyhaven.com/textures (Diffuse + Normal_GL + Roughness 2K) | CC0 1.0 |
