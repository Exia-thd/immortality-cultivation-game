# Giấy phép tài nguyên: còn thiếu gì để phát hành

> Dành cho: chủ dự án, khi quyết định thay mô hình nào trước khi bán hoặc phát hành công khai.
> Kiểm tra ngày 2026-12-28. Đây là kết quả đọc dữ liệu, không phải tư vấn pháp lý.

## Kết luận

**Chưa phát hành thương mại được.** Trong 53 nhân vật, 19 người có giấy phép rõ ràng cho phép dùng thương mại. 34 người còn lại cần thay mô hình, xin phép hoặc tìm lại nguồn. Tử Vi Nhi, nhân vật mặc định khi mở game, nằm trong nhóm phải thay.

Ngày 2026-12-28 đã đổi tên và mô tả các nhân vật mượn tên từ game, phim khác. Việc đó không giải quyết được phần hình dáng.

Cách kiểm tra: đọc giấy phép ghi sẵn trong từng file `.vrm`; hỏi API công khai của Sketchfab cho ba mô hình còn link nguồn; đối chiếu `01-TongMonTruTinh/MODEL_ASSETS.md`.

## Phải thay trước tiên

### Giấy phép cấm dùng thương mại (7)

| Nhân vật | File | Thông tin ghi trong file |
|---|---|---|
| Tử Vi Nhi | `vrm_violet_fantasy.vrm` | "Vivian" của moHoYo. Cấm thương mại, cấm sửa, cấm phân phối lại |
| Phượng Kim Hoàng | `vrm_phoenix_goddess.vrm` | "Cinderella" của SP. Cấm thương mại, cấm sửa, cấm phân phối lại |
| Bạch Hàn Sương | `vrm_abyss_empress.vrm` | "空母棲姫" (nhân vật của Kantai Collection). Cấm thương mại, cấm sửa, cấm phân phối lại |
| Miêu Hạ San | `vrm_beach_bikini.vrm` | "YumiOurfit2" của pixiv. Chỉ tác giả được dùng |
| Mặc Điệp Yến | `vrm_midriff_shorts.vrm` | "Erika_Outfit2" của pixiv. Chỉ tác giả được dùng |
| Mặc Trúc Ảnh | `vrm_review_tuyetmai.vrm` | "alice" của ailm32442. Chỉ tác giả được dùng |
| Dạ Miêu Linh | `vrm_goth_cat_mini.vrm` | "Mia" của Lucky. Cá nhân chỉ được dùng phi lợi nhuận, phải ghi tên tác giả |

### Hình dáng là nhân vật của hãng khác (7)

Người đăng mô hình không có quyền cấp phép cho nhân vật, kể cả khi họ ghi CC BY.

| Nhân vật | File | Nhân vật gốc |
|---|---|---|
| Phượng Tiểu Vân | `sf_ling_xiaoyu.glb` | Ling Xiaoyu, Tekken (Bandai Namco) |
| Hỏa Vũ Kỳ Bào | `sf_mai_qipao.glb` | Mai Shiranui, Fatal Fury (SNK) |
| Hồng Y | `sf_aerith_dress.glb` | Aerith, Final Fantasy VII (Square Enix) |
| Lục Toàn | `sf_cammy_bikini.glb` | Cammy, Street Fighter (Capcom) |
| Phong Vũ | `sf_jett_valorant.glb` | Jett, Valorant (Riot Games) |
| Dạ Lan | `sf_hinata_bikini.glb` | Hinata, Naruto |
| Đào Luyến | `sf_mitsuri_bikini.glb` | Mitsuri, Kimetsu no Yaiba |

## Phải tìm lại nguồn (18)

- **17 mô hình Sketchfab không còn link gốc**, nên không biết tác giả và giấy phép: Khả Nhi, Hải Yến, Hắc Sa, Ánh Kim, Hồng Ảnh, Thanh Nhã, Mộng Vi, Tử Hồng, Tuyết Mai, Lam Yên, Hồng Sa, Hắc Ngọc, Bạch Linh, Hồng Điệp, Hồng Diệp, Ngọc Đào, Huyết Cơ.
- **Hạ Lam** (`sf_woman_01.glb`) có tên tác giả là Syerulizzat 3D nhưng không có giấy phép.

## Dùng được nhưng có điều kiện (2 nhân vật, 1 NPC)

Chỉ **cá nhân** được kiếm tiền, công ty thì không:

- Mộ Dung Cẩm (`vrm_hanfu_red.vrm`) và trưởng lão nữ (`vrm_elder_female.vrm`): file không ghi tên tác giả.
- Lâm Đào Tiên (`vrm_pink_strapless.vrm`, Dahlia // Reira): phải ghi tên tác giả, cấm phân phối lại.

## Dùng thương mại được (19)

- **13 người, được sửa và phân phối lại:** Triệu Vô Cực, Lý Thanh Phong, Lục Hắc Uyên, Lâm Thanh Nguyệt, Sở Hồng Loan, Đào Nguyệt Ly, Tô Cửu Vĩ, Hoa Mộng Điệp, Hạ Tinh Hà, Hạ Nhật Dao, Linh San Nhi, Lôi Thanh Dao, Thẩm Thủy Liên.
- **3 người, cấm phân phối lại file:** Bạch Tuyết Nhi và Tô Mộc Tuyết (phải ghi tên 水銀メイド), Bạch Linh Miêu. Không nên để file gốc trong kho code công khai.
- **2 mẫu của VRoid:** Anh Đào, Hạ Vũ. File cho phép thương mại nhưng không ghi điều kiện chi tiết, nên đọc lại trang của VRoid.
- **1 người theo CC BY, phải ghi tên tác giả:** Bạch Y Tiên Nữ.

## Tài nguyên khác

| Nhóm | Tình trạng |
|---|---|
| Quái, trùm và động tác Mixamo | Tải lại từ Hugging Face, nơi đăng ghi "Free Research / Prototype Dataset". Nên tải trực tiếp từ Mixamo bằng tài khoản Adobe và đọc điều khoản ở đó. Lần kiểm tra này chưa mở được trang của Adobe |
| `brunette.glb` | Tạo bằng Ready Player Me. Cần đọc điều khoản của họ |
| Nhạc và tiếng CC BY | Được dùng, phải ghi tên. Game đã có mục **Cài đặt → Ghi công** |
| KayKit, Quaternius, Kenney, Polygonal Mind | CC0 theo ghi chép trong `ASSETS_CREDITS.md`, chưa kiểm tra lại |

## Thứ tự nên làm

1. Đổi nhân vật mặc định sang một người trong nhóm 19, ví dụ Lâm Thanh Nguyệt hoặc Thẩm Thủy Liên.
2. Thay 14 mô hình ở mục "Phải thay trước tiên". Mã nhân vật giữ nguyên thì file lưu cũ vẫn chạy.
3. Tìm lại nguồn 18 mô hình. Mô hình nào không tìm ra thì thay.
4. Kho code trên GitHub đang để **công khai** và chứa cả file gốc của các mô hình cấm phân phối lại, nên ai cũng tải được. Nên chuyển kho sang riêng tư trước, rồi mới tính việc gỡ file. Việc này nên làm sớm, không cần chờ ba bước trên.
