# Microsoft Well-Architected Framework (WAF) — 01 Tông Môn Trù Tính

1. **Reliability (Độ tin cậy):** Logic state machine (`SectGameEngine`) tách rời hoàn toàn khỏi WPF UI (`TongMonTruTinh.Core`), dùng `Random` inject được để unit test deterministic; mọi chỉ số được `ClampMeters()` chống tràn/âm.
2. **Security (Bảo mật):** 100% offline local state, không kết nối mạng ngoài; Save JSON chỉ serialize DTO tường minh.
3. **Cost Optimization (Tối ưu chi phí):** Zero cloud/backend dependency, dùng .NET 9 & WPF tích hợp sẵn trên Windows.
4. **Operational Excellence (Vận hành xuất sắc):** Kiến trúc MVVM (`MainViewModel`, `RelayCommand`), tách tầng `Models` / `Engine` / `Wpf` / `Tests` kèm xUnit regression suite.
5. **Performance Efficiency (Hiệu năng):** Xử lý turn-based O(N) theo số đệ tử, không tạo timer chạy ngầm tốn CPU khi chờ quyết định của người chơi.
