# Microsoft Well-Architected Framework (WAF) — 03 Repo-to-Prompt & AST Context Packer

1. **Reliability (Độ tin cậy):** Bỏ qua thư mục build/nhị phân (`.git`, `bin`, `obj`, `node_modules`) và file > 512KB để tránh OOM; parser xử lý string literal an toàn khi strip comment.
2. **Security (Bảo mật):** Xử lý 100% offline trên máy người dùng — mã nguồn không bao giờ rời khỏi máy hay gửi lên cloud trung gian.
3. **Cost Optimization (Tối ưu chi phí):** Nén AST/chữ ký hàm giúp người dùng giảm mạnh lượng token tiêu thụ khi dán vào AI model.
4. **Operational Excellence (Vận hành xuất sắc):** Chia sẻ cùng một `RepoToPrompt.Core` cho cả `RepoToPrompt.Wpf` (Desktop UI) và `RepoToPrompt.Cli` (Automation CLI), lưu Preset JSON cục bộ.
5. **Performance Efficiency (Hiệu năng):** Dùng `[GeneratedRegex]` biên dịch sẵn của .NET 9 và ước lượng token O(N) một lượt duyệt.
