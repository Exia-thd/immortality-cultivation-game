# TestGame — 4 MVP Solutions (.NET 9 WPF + Microsoft WAF)

> 📋 Review & roadmap 4 phase cho game 3D "Thanh Vân Bí Cảnh": xem [`docs/`](docs/README.md).

Workspace chứa 4 thư mục tương ứng với 4 sản phẩm MVP độc lập, xây dựng trên **.NET 9 (C# + WPF MVVM)** và tuân thủ 5 trụ cột của **Microsoft Well-Architected Framework (WAF)**:

1. [`01-TongMonTruTinh`](01-TongMonTruTinh/WELL_ARCHITECTED_WAF.md) — **Game "Tông Môn Trù Tính" & Bản Nâng Cấp 3D Action-RPG "Thanh Vân Bí Cảnh 3D"**
   - **Bản 3D Nhập Vai Hoàn Chỉnh (`01-TongMonTruTinh/web-3d-rpg`)** — Three.js + TypeScript + Vite + 40 model 3D `.glb` CC0 từ KayKit (có animation xương đầy đủ): chọn 3 Class (**Kiếm Tu**, **Pháp Tu**, **Ảnh Tu**), chạy tự do `WASD` góc nhìn thứ 3, đánh combo + 3 chiêu Ngũ Hành 3D, lướt né `Space`, nói chuyện Trưởng Lão (`E`), mở Rương 3D, Đột Phá Cảnh Giới, Minimap Radar và đánh Boss đa pha **Huyết Sát Yêu Tôn**.
     - Tải model 3D (nếu chưa có): `cd 01-TongMonTruTinh/web-3d-rpg && npm install && npm run download-assets`
     - Chạy game 3D (port `4100`): `cd 01-TongMonTruTinh/web-3d-rpg && npm run dev -- --port 4100` → mở `http://localhost:4100`
     - Test lõi RPG: `cd 01-TongMonTruTinh/web-3d-rpg && npm test`
   - **Bản WPF Text-Sim gốc**:
     - Chạy thử: `dotnet run --project 01-TongMonTruTinh/src/TongMonTruTinh.Wpf`
     - Test: `dotnet test 01-TongMonTruTinh/TongMonTruTinh.sln`

2. [`02-HuKhongTranPhap`](02-HuKhongTranPhap/WELL_ARCHITECTED_WAF.md) — **Game "Hư Không Trận Pháp"** (Node-Based Auto-Battler / Incremental)
   - Bảng mạch Node Graph phát sáng (Nguồn Linh Lực, Khuếch Đại, Phân Tách, Hỏa Cầu, Hút Máu, Hư Không Cộng Hưởng), lan truyền năng lượng DAG chống vòng lặp, chiến đấu theo đợt quái.
   - Chạy thử: `dotnet run --project 02-HuKhongTranPhap/src/HuKhongTranPhap.Wpf`
   - Test: `dotnet test 02-HuKhongTranPhap/HuKhongTranPhap.sln`

3. [`03-RepoToPromptAstPacker`](03-RepoToPromptAstPacker/WELL_ARCHITECTED_WAF.md) — **Tool "Repo-to-Prompt & AST Context Packer"** (Desktop WPF + CLI)
   - Kéo-thả thư mục dự án, trích xuất cấu trúc AST/chữ ký hàm (C#, JS/TS, Python), lọc comment/file rác, chấm điểm theo Focus Symbol, nén vừa Token Budget & 1-Click Copy Clipboard, lưu Preset.
   - Chạy Desktop: `dotnet run --project 03-RepoToPromptAstPacker/src/RepoToPrompt.Wpf`
   - Chạy CLI: `dotnet run --project 03-RepoToPromptAstPacker/src/RepoToPrompt.Cli -- --path . --budget 8000`
   - Test: `dotnet test 03-RepoToPromptAstPacker/RepoToPromptAstPacker.sln`

4. [`04-EventGraphDialogueEngine`](04-EventGraphDialogueEngine/WELL_ARCHITECTED_WAF.md) — **Gói Asset "Event Graph & Dialogue Engine"** cho Godot / Unity
   - Thư viện C# Clean Architecture thuần không phụ thuộc engine ngoài, Adapter mẫu cho Unity & Godot, hỗ trợ điều kiện nhánh, Quest State Machine, Localization (`vi`/`en`), Save/Load JSON, kèm WPF Visual Node Editor & Live Playtest.
   - Chạy Editor: `dotnet run --project 04-EventGraphDialogueEngine/src/EventGraph.Editor.Wpf`
   - Test: `dotnet test 04-EventGraphDialogueEngine/EventGraphDialogueEngine.sln`
