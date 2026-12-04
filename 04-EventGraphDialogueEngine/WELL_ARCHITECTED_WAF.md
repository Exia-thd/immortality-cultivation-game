# Microsoft Well-Architected Framework (WAF) — 04 Event Graph & Dialogue Engine

1. **Reliability (Độ tin cậy):** `DialogueRunner` giới hạn `MaxAutoAdvanceHops = 32` chống treo vòng lặp vô hạn khi nối nhiều node `ConditionBranch`/`EventAction`; hỗ trợ Save/Load JSON snapshot toàn vẹn.
2. **Security (Bảo mật):** Không dùng `BinaryFormatter` hay reflection động không an toàn; toàn bộ serialization dùng `System.Text.Json` kiểu tĩnh.
3. **Cost Optimization (Tối ưu chi phí):** `EventGraph.Engine` thuần C# không phụ thuộc thư viện trả phí bên thứ ba, tái sử dụng trực tiếp cho cả Godot và Unity qua `EventGraph.Adapters`.
4. **Operational Excellence (Vận hành xuất sắc):** Clean Architecture (`Models`, `Runtime`, `Adapters`, `Editor.Wpf`, `Tests`) kèm Localization fallback (`vi` -> `en` -> key).
5. **Performance Efficiency (Hiệu năng):** Lookup node qua `Dictionary<string, DialogueNode>` O(1) khi chạy hội thoại thời gian thực trong game loop.
