# Microsoft Well-Architected Framework (WAF) — 02 Hư Không Trận Pháp

1. **Reliability (Độ tin cậy):** `FormationGraphEngine` kiểm tra vòng lặp `CreatesCycle()` trước khi nối cạnh và giới hạn `MaxHopDepth = 16` để tránh đệ quy/năng lượng vô hạn.
2. **Security (Bảo mật):** Chạy cục bộ hoàn toàn, kiểm tra hợp lệ ID node và tài nguyên Linh Tinh trước khi giao dịch.
3. **Cost Optimization (Tối ưu chi phí):** Đồ họa vector hình học tối giản bằng WPF `Canvas` + `Shape`, không cần asset ảnh hay server.
4. **Operational Excellence (Vận hành xuất sắc):** Tách rời `HuKhongTranPhap.Core` (DAG propagation engine) và `HuKhongTranPhap.Wpf` (Neon renderer), kiểm chứng bằng `HuKhongTranPhap.Tests`.
5. **Performance Efficiency (Hiệu năng):** Lan truyền năng lượng bằng BFS theo cạnh xuất, tick combat 750ms mượt mà với lượng cấp phát bộ nhớ tối thiểu.
