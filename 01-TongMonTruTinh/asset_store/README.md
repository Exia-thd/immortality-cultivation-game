# `asset_store/` — Kho Lưu Trữ Model Gốc Không Có Link Nguồn Online

Thư mục này lưu giữ các file 3D nguyên bản (chưa qua chỉnh xương/giảm đa giác hoặc chưa có URL tải trực tiếp online) đang được sử dụng trong **Thanh Vân Bí Cảnh 3D**, giúp dự án tự khép kín và tái tạo lại toàn bộ model game bất cứ lúc nào.

Danh mục đầy đủ toàn bộ model (cả link nguồn online lẫn các file lưu tại đây) xem tại [`../MODEL_ASSETS.md`](../MODEL_ASSETS.md).

## Cấu trúc thư mục

| Thư mục | Nội dung | Dung lượng | Script sử dụng |
|---|---|---:|---|
| [`woman_01/`](./woman_01/) | Bản gốc **Hạ Lam** (`Woman_01.fbx` 940K tris + `Woman_01.fbm.zip` chứa 4 texture PBR 8K gốc) | ~34.0 MB | `web-3d-rpg/scripts/build-woman01.mjs` |
| [`sketchfab_originals/`](./sketchfab_originals/) | 25 file `.glb` Sketchfab không lưu URL gốc (9 đời đầu + 13 đợt 2 đang dùng + **3 asset tạm gỡ chờ chỉnh sau**: `sf_ravenyth_empress.glb`, `sf_bikini_deer.glb`, `sf_stylized_women.glb`) | ~55.0 MB | `web-3d-rpg/scripts/fix-sketchfab-models.mjs` & `fix-new-sketchfab-models.mjs` |
| [`vrm_originals/`](./vrm_originals/) | 3 file VRM Nguyên Khối (`vrm_review_anhdao.vrm`, `vrm_review_havu.vrm`, `vrm_review_tuyetmai.vrm`) | ~44.8 MB | Sao lưu nguyên bản của `web-3d-rpg/public/models/vrm/` |
| [`weapons_originals/`](./weapons_originals/) | 1 file vũ khí 3D Sci-Fi Katana (`katana_scifi.glb`, lưu từ commit `e343d99` / `7883bb5`) | ~0.18 MB | Sao lưu của `web-3d-rpg/public/models/weapons/katana_scifi.glb` (`hengdaoWeapon.ts`) |
