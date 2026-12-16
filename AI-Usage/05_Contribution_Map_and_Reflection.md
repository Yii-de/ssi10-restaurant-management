# Team Contribution Map & AI Reflection

## 1. Bảng Phân Công & Xác Nhận Đóng Góp (4 Thành Viên)

| Vai trò | Họ và tên | Hạng mục phụ trách chính | Tỷ lệ đóng góp | Ký xác nhận |
| :--- | :--- | :--- | :---: | :---: |
| **BE1** | Tô Tuấn Huy | Kiến trúc Backend, DB Entities/Migrations, Auth/RBAC JWT 6 Roles, API Khu vực/Bàn/Đặt bàn (Time Rule) & Thực đơn, Docker & Cloud Deploy | 25% | |
| **BE2** | Phạm Quang Trung | Workflow Order -> KitchenTicket -> StatusHistory, Billing/Discount/Payment & Authorised Reopen, Module XML/XSD + 3 mẫu XML, API Aggregation Reports & Seed Data | 25% | |
| **FE1** | Đào Hữu Hưng | Kiến trúc React/Vite/Tailwind, Auth Guard & Demo Role Switcher, Màn 1 (Sơ đồ bàn & Đặt bàn), Màn 2 (POS Gọi món), Màn 3 (Kitchen Display KDS) | 25% | |
| **FE2** | Đỗ Thành Đạt | Màn 4 (Thu ngân & Manager Reopen Modal), Màn 5 (CRUD Menu & XML Import/Export UI), Màn 6 (Dashboard KPIs, Recharts, Drill-down, CSV Export), Hồ sơ AI-Usage & Báo cáo | 25% | |

## 2. Bài Học Rút Ra Khi Sử Dụng AI (Team Reflection)
1. **AI tăng tốc khung sườn, con người quyết định biên nghiệp vụ:** AI dựng boilerplate `.NET` và `React` rất nhanh, nhưng các quy tắc biên như khoảng thời gian đặt bàn `[Start, End)`, làm tròn tiền tệ `decimal`, và tính toàn vẹn Transaction khi import XML bắt buộc phải do thành viên tự kiểm chứng toán học.
2. **Hiểu sâu để bảo vệ:** Mọi thành viên trong nhóm đều tự chạy luồng debug từ giao diện React qua REST API xuống PostgreSQL và tự tính lại số liệu Dashboard để đảm bảo làm chủ hoàn toàn hệ thống.
