# Team Contribution Map & AI Reflection

## 1. Bảng Phân Công & Xác Nhận Đóng Góp (4 Thành Viên)

| Vai trò | Họ và tên | Hạng mục phụ trách chính | Tỷ lệ đóng góp | Ký xác nhận |
| :--- | :--- | :--- | :---: | :---: |
| **BE1** | Tô Tuấn Huy | Kiến trúc Backend, DB Entities/Migrations, Auth/RBAC JWT 6 Roles, API Khu vực/Bàn/Đặt bàn (Time Rule) & Thực đơn, Docker & Cloud Deploy | 25% | |
| **BE2** | Phạm Quang Trung | Workflow Order -> KitchenTicket -> StatusHistory, Billing/Discount/Payment & Authorised Reopen, Module XML/XSD + 3 mẫu XML, API Aggregation Reports & Seed Data | 25% | |
| **FE1** | Đào Hữu Hưng | Kiến trúc React/Vite/Tailwind, Auth Guard & Demo Role Switcher, Màn 1 (Sơ đồ bàn & Đặt bàn), Màn 2 (POS Gọi món), Màn 3 (Kitchen Display KDS) | 25% | |
| **FE2** | Đỗ Thành Đạt | Màn 4 (Thu ngân & Manager Reopen Modal), Màn 5 (CRUD Menu & XML Import/Export UI), Màn 6 (Dashboard KPIs, Recharts, Drill-down, CSV Export), Hồ sơ AI-Usage & Báo cáo | 25% | |

## 2. Bài Học Rút Ra Khi Sử Dụng AI (Team Reflection)

1. **AI tăng tốc dựng khung, con người chịu trách nhiệm tuyệt đối về bất biến nghiệp vụ:**
   AI hỗ trợ rất tốt trong việc khởi tạo boilerplate `.NET 10`, React/TypeScript, DTO và cấu trúc CRUD, giúp rút ngắn thời gian dựng hệ thống. Tuy nhiên, ở các quy tắc biên quan trọng của SSI-10, gợi ý ban đầu của AI thường mắc lỗi tinh vi và bắt buộc phải được nhóm kiểm chứng toán học và sửa/bác bỏ:
   - **Biên thời gian (`ReservationRuleValidator.cs`):** AI dùng bất đẳng thức đóng (`<=`, `>=`) và không lọc trạng thái `Cancelled`/`NoShow`, gây xung đột giả giữa 2 ca nối tiếp (`18:00–20:00` và `20:00–22:00`). Nhóm đã sửa sang khoảng nửa mở `[StartTime, EndTime)` (`<`, `>`) kết hợp khóa mở bàn walk-in trong vòng 90 phút.
   - **Tính toán tài chính (`BillingCalculator.cs`):** AI tính phí dịch vụ trước giảm giá và dễ dùng kiểu số thực dấu phẩy động (`double`). Nhóm bắt buộc chuẩn hóa `decimal(18, 2)` với `MidpointRounding.AwayFromZero` trên `TaxableBase = SubTotal - DiscountAmount`, đối chiếu khớp tuyệt đối `474,579.00 VND` trên mẫu `BILL-XML-0001`.
   - **Tính nguyên tử khi Import XML (`XmlExchangeService.cs`):** Nhóm bác bỏ phương án gọi `SaveChangesAsync()` bên trong vòng lặp từng hóa đơn, thay bằng quy trình 2 pha: validate toàn bộ bằng `XmlSchemaSet` + `BillBatchExchange.xsd` trước, sau đó bọc toàn bộ batch trong `BeginTransactionAsync()` / `RollbackAsync()` để đảm bảo không ghi dở dang (`0-row rollback`).

2. **Mọi đầu ra từ AI phải đi qua tầng kiểm chứng tự động và đối chiếu chéo:**
   Thay vì tin tưởng kết quả AI ngay khi chạy được một trường hợp đơn lẻ, nhóm thiết lập lưới kiểm thử hai lớp gồm **35 bài test xUnit** (kiểm tra biên thời gian, công thức hóa đơn, rollback XML) và **58 request Postman/Newman** (kiểm tra đủ 6 vai trò RBAC, mã lỗi HTTP `400`/`401`/`403`/`409` và luồng end-to-end). Việc kiểm thử trên môi trường triển khai thực tế (Vercel + Render + Neon PostgreSQL) giúp phát hiện sớm các sai lệch về CORS, múi giờ và đồng bộ schema XSD giữa thư mục `xml-samples/` và API.

3. **Quản trị minh bạch và nguyên tắc Zero-Secrets khi làm việc với AI:**
   Việc áp dụng quy trình khai báo khối `AI-USAGE` trên từng Pull Request kết hợp GitHub Actions tự động đồng bộ nhật ký và quét lộ bí mật (`ai-usage-sync.yml`) giúp hồ sơ AI phản ánh trung thực tiến trình phát triển theo từng commit, đồng thời ngăn chặn rò rỉ mật khẩu, chuỗi kết nối database, JWT secret hay API key vào công cụ AI và mã nguồn.

4. **Rút kinh nghiệm theo từng vai trò thành viên & tinh thần làm chủ để bảo vệ:**
   - **BE1 (Tô Tuấn Huy):** Luôn đọc kỹ SQL migration và kiểm tra quy tắc phân quyền `[Authorize(Roles = "...")]` thay vì chấp nhận mặc định từ AI; kiểm soát chặt cấu hình bảo mật khi triển khai Docker/Render/Neon.
   - **BE2 (Phạm Quang Trung):** Với các nghiệp vụ tài chính và trao đổi XML/XSD, cần viết test biên trước khi tối ưu code để bắt ngay lỗi làm tròn và lỗi giao dịch không nguyên tử.
   - **FE1 (Đào Hữu Hưng):** Cần đối chiếu trực tiếp contract JSON thực tế từ Swagger và đồng bộ `routeAccess.ts` với backend để tránh lệch trạng thái giữa sơ đồ bàn, POS và màn hình bếp KDS.
   - **FE2 (Đỗ Thành Đạt):** Khi xây dựng báo cáo tổng hợp và biểu đồ Dashboard, phải đối chiếu lại công thức KPI, bộ lọc ngày và cách loại trừ đơn hủy (`Cancelled`) trực tiếp từ dữ liệu gốc thay vì chỉ kiểm tra giao diện hiển thị.
   - **Cam kết chung:** Mọi thành viên đều tự truy vết được một yêu cầu đầy đủ từ giao diện React qua REST API xuống PostgreSQL, tự kiểm chứng được kết quả XML/XSD và số liệu báo cáo để làm chủ toàn bộ hệ thống khi bảo vệ.
