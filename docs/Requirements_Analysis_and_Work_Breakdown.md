# Tài Liệu Phân Tích Yêu Cầu Chi Tiết & Phân Chia Công Việc (SSI-10)

**Môn học:** Tích hợp Hệ thống Phần mềm (*Software Systems Integration*)  
**Đề tài:** SSI-10 — *Restaurant Ordering and Service Management System*  
**Nhóm thực hiện:** 4 thành viên (`BE1`, `BE2`, `FE1`, `FE2`) — **Kế hoạch triển khai 7 ngày**

---

## PHẦN I. PHÂN TÍCH YÊU CẦU & LÀM RÕ CÁC ĐIỂM MƠ HỒ CỦA ĐỀ BÀI

### 1.1. Tóm tắt khung yêu cầu bắt buộc & Trọng số chấm điểm (10.0 điểm)
1. **Requirements, business rules, architecture, database (1.00đ):** Tối thiểu 6 thực thể liên kết, chuẩn hóa quan hệ, sơ đồ Use Case, Architecture, ERD.
2. **ASP.NET Core RESTful API backend (1.75đ):** Tối thiểu 12 endpoints có ý nghĩa, EF Core + PostgreSQL, CRUD, tìm kiếm, lọc, sắp xếp, phân trang, Swagger/OpenAPI, 1 workflow nhiều bước có lưu `StatusHistory`.
3. **Frontend completeness & usability (1.25đ):** React + TypeScript SPA, tối thiểu 5 màn hình nghiệp vụ, validate phía client.
4. **Frontend–Backend integration & JSON contracts (1.00đ):** Giao tiếp REST JSON chuẩn, gọi trực tiếp API đã deploy trên môi trường Cloud.
5. **XML & XSD validation (0.75đ):** Import/Export XML validate bằng XSD trước khi tác động DB, trả lỗi cụ thể, lỗi không cập nhật dở dang (atomic rollback), nộp 1 XML hợp lệ + 2 XML lỗi.
6. **Data aggregation, dashboard & reports (1.25đ):** Tối thiểu 3 KPIs, 1 bảng gom nhóm, 2 loại biểu đồ, lọc theo ngày + chiều nghiệp vụ, drill-down xuống bản ghi gốc, xuất báo cáo (CSV/JSON/XML).
7. **Security, validation, error handling & tests (0.75đ):** JWT Auth + RBAC theo Role, mã lỗi HTTP chuẩn (`400, 401, 403, 404, 409`), bộ API Test Collection.
8. **AI disclosure, prompts, progress & verification (1.00đ):** Thư mục `AI-Usage` đầy đủ; ít nhất 3 trường hợp sửa/bác bỏ gợi ý AI; kiểm chứng tay 1 Hóa đơn & 1 Quy tắc thời gian.
9. **Deployment of backend & frontend (0.75đ):** Deploy thật cả 2 tầng (Render/Koyeb + Neon PostgreSQL + Vercel/Cloudflare Pages). Không chấp nhận demo chỉ chạy localhost.
10. **Repository, documentation, demo video & defence (0.50đ):** Git commits/issues rõ đóng góp cá nhân, báo cáo 20–30 trang, video demo 7–10 phút, slide và bảo vệ vấn đáp (**lưu ý: không hiểu bài sẽ bị 0 điểm**).

### 1.2. Phân tích & Chốt đặc tả cho 7 vùng xám (chung chung) trong đề SSI-10

| STT | Yêu cầu gốc trong đề SSI-10 | Vấn đề chung chung / Rủi ro khi code | Đặc tả chi tiết đã chốt cho dự án |
| :-: | :--- | :--- | :--- |
| 1 | **6 User Roles:** *Manager, Host, Waiter, Kitchen Staff, Cashier, Admin* | Nếu tách 6 ứng dụng/giao diện riêng sẽ không kịp trong 1 tuần. | Dùng **1 Web App nội bộ duy nhất**, phân quyền bằng JWT Role (ẩn/hiện menu Sidebar + khóa `[Authorize(Roles=...)]` trên từng API). Có **6 nút chọn nhanh tài khoản Demo** ở màn hình Login. |
| 2 | **Prevent reservation conflicts** | Chưa định nghĩa độ dài 1 ca ăn, xử lý ca nối tiếp nhau, và khách vãng lai (walk-in). | Mỗi `Reservation` gắn **1 bàn cố định** (`PartySize <= Table.Capacity`), thời lượng mặc định **120 phút** (`[StartTime, EndTime)`). Chặn đặt trùng bằng `NewStart < ExistingEnd && NewEnd > ExistingStart` trên đơn `Pending/Confirmed/CheckedIn`. Chặn mở bàn Walk-in nếu có lịch đặt trong **90 phút tới**. |
| 3 | **Core entities tách `Dish` và `Price`** | Nếu chỉ lưu 1 cột giá trên `Dish` thì mất thực thể `Price`; nếu đổi giá trực tiếp sẽ làm sai hóa đơn cũ. | Có cả `Dish.CurrentPrice` (truy xuất nhanh) và bảng `DishPrice` (`Price, EffectiveFrom, EffectiveTo`) lưu lịch sử biến động giá. Khi gọi món, snapshot giá tại thời điểm gọi vào `OrderLine.UnitPrice`. |
| 4 | **Luồng `Order` -> `OrderLine` -> `KitchenTicket`** | Khách ăn nhà hàng thường gọi thêm món nhiều lượt; nếu tạo nhiều `Order` sẽ phải code gộp hóa đơn phức tạp. | **1 phiên bàn = 1 `Order` = 1 `Bill`**. Các món mới chọn ở trạng thái `Draft`; mỗi lần bấm *"Gửi Bếp"* sẽ gom các dòng `Draft` thành **1 `KitchenTicket`** mới (`1 Order -> N KitchenTickets`). |
| 5 | **Enforce kitchen statuses & Preparation time** | Chưa rõ các bước chuyển trạng thái hợp lệ và mốc đo thời gian nấu. | Máy trạng thái `KitchenTicket`: `Queued -> Preparing -> Ready -> Served` (chỉ hủy tự do ở `Queued`; đã `Preparing` muốn hủy phải có quyền `Manager/Admin` kèm lý do). Lưu vết vào `StatusHistory`. **`PrepTime = ReadyAt - SentAt` (phút)**. |
| 6 | **Paid bills require authorised correction** | Chưa rõ công thức thuế/phí và cơ chế sửa hóa đơn đã thu tiền. | Công thức `decimal`: `TaxableBase = SubTotal - DiscountAmount`; `ServiceCharge = ROUND(TaxableBase * 5%, 2)`; `TaxAmount = ROUND((TaxableBase + ServiceCharge) * 8%, 2)`; `GrandTotal = TaxableBase + ServiceCharge + TaxAmount`. Bill đã `Paid` bị khóa cứng với `Cashier` (`403`); chỉ `Manager/Admin` gọi được `POST /api/bills/{id}/reopen` kèm `Reason >= 10 ký tự` (ghi `StatusHistory`, void payment cũ). |
| 7 | **XML menu/bill import/export + XSD validate trước khi ghi DB** | Nếu chỉ Export Bill thì không có thao tác ghi DB để rollback; nếu chỉ Import Menu thì thiếu trường `quantities, discounts, charges, tax, totals`. | Xây dựng `BillBatchExchange.xsd` kiểm tra đủ `BatchId, BillCode, TableCode, DishCode, Quantity, UnitPrice, SubTotal, DiscountAmount, ServiceCharge, TaxAmount, GrandTotal, PaymentMethod`. Hỗ trợ cả **Export Paid Bills ra XML** lẫn **Import lô Hóa đơn POS ngoại tuyến từ XML** (validate XSD trước, bọc `BeginTransactionAsync` để rollback 100% nếu có bất kỳ lỗi nào). |

---

## PHẦN II. DANH SÁCH 15 THỰC THỂ CƠ SỞ DỮ LIỆU & 6 MÀN HÌNH NGHIỆP VỤ

### 2.1. Danh sách 15 Bảng trong PostgreSQL (`AppDbContext`)
1. `Users` — Tài khoản nhân viên & vai trò (`Administrator, RestaurantManager, Host, Waiter, KitchenStaff, Cashier`).
2. `DiningAreas` — Khu vực bàn ăn (Main Hall, Garden Terrace, VIP Rooms).
3. `RestaurantTables` — Bàn ăn, sức chứa (`Capacity`), trạng thái (`Available, Reserved, Occupied, Billing, Inactive`).
4. `Customers` — Thông tin khách đặt bàn (`FullName, Phone, Email`).
5. `Reservations` — Phiếu đặt bàn (`StartTime, EndTime, PartySize, Status`).
6. `MenuCategories` — Danh mục thực đơn.
7. `Dishes` — Món ăn (`Code, Name, CurrentPrice, IsAvailable`).
8. `DishPrices` — Lịch sử giá món ăn (`Price, EffectiveFrom, EffectiveTo`).
9. `Orders` — Phiên phục vụ tại bàn (`OrderNumber, OpenedAt, ClosedAt, Status`).
10. `KitchenTickets` — Phiếu chế biến gửi xuống bếp theo từng lượt gọi (`SentAt, PreparingAt, ReadyAt, ServedAt, Status`).
11. `OrderLines` — Chi tiết từng dòng món (`Quantity, UnitPrice, Note, Status`).
12. `Discounts` — Mã giảm giá/khuyến mãi (`Percentage / FixedAmount, Value, MinOrderAmount, MaxDiscountAmount`).
13. `Bills` — Hóa đơn thanh toán (`SubTotal, DiscountAmount, ServiceCharge, TaxAmount, GrandTotal, Status`).
14. `Payments` — Giao dịch thu tiền (`Amount, Method, Status, ReferenceCode, PaidAt`).
15. `StatusHistories` — Nhật ký chuyển trạng thái đa thực thể phục vụ kiểm toán (`EntityType, EntityId, OldStatus, NewStatus, Reason, ChangedByUserId, ChangedAt`).

### 2.2. Danh sách 6 Màn hình Frontend (`React + TypeScript`)
- **Màn 0 (Auth):** `/login` — Đăng nhập JWT + 6 nút điền nhanh tài khoản Demo.
- **Màn 1:** `/tables-reservations` — Sơ đồ bàn trực quan theo khu vực, tạo đặt bàn mới (báo lỗi trùng lịch 120p), check-in / mở bàn walk-in (chặn trước 90p).
- **Màn 2:** `/pos-orders` — Giao diện gọi món tại bàn, thêm/xóa món nháp, gửi phiếu xuống bếp nhiều lượt.
- **Màn 3:** `/kitchen-kds` — Màn hình Bếp tự động làm mới mỗi 8 giây, chuyển trạng thái `Queued -> Preparing -> Ready -> Served`.
- **Màn 4:** `/billing` — Tạm tính hóa đơn, áp mã giảm giá, thanh toán đóng bàn, và hộp thoại **Authorised Reopen** dành riêng cho Manager/Admin.
- **Màn 5:** `/menu-xml` — Quản lý Danh mục/Món ăn/Cập nhật giá (CRUD + Search/Filter/Sort/Pagination) và Trung tâm Import/Export XML hiển thị chi tiết dòng/cột lỗi XSD.
- **Màn 6:** `/dashboard` — 5 thẻ KPI, Biểu đồ cột Giờ cao điểm (*Peak Hours*), Biểu đồ tròn Doanh thu theo Danh mục, Bảng tổng hợp có **Drill-down** xuống từng hóa đơn gốc và nút xuất file CSV/JSON/XML.

---

## PHẦN III. PHÂN CHIA CÔNG VIỆC CHI TIẾT CHO 4 THÀNH VIÊN TRONG 7 NGÀY

### 3.1. Phân vai chuyên trách (2 Backend + 2 Frontend)

| Mã vai | Phụ trách chính | File / Module sở hữu chính (Tránh xung đột Git Merge) |
| :---: | :--- | :--- |
| **BE1** | Hạ tầng DB, Cloud Deploy, Auth/RBAC, Bàn/Đặt bàn & Menu API | `Program.cs`, `Dockerfile`, `AppDbContext.cs`, `AuthController.cs`, `TablesController.cs`, `ReservationsController.cs`, `MenuController.cs`, `ReservationRuleValidator.cs`, Render + Neon Deploy |
| **BE2** | Workflow Order-Bếp, Billing/Reopen, XML/XSD, Dashboard API & Seed Data | `OrdersController.cs`, `KitchenTicketsController.cs`, `BillsController.cs`, `XmlExchangeController.cs`, `ReportsController.cs`, `BillingCalculator.cs`, `XmlExchangeService.cs`, `DbSeeder.cs`, `Schemas/BillBatchExchange.xsd` |
| **FE1** | Khung App/Auth Guard, Sơ đồ Bàn/Đặt bàn, POS Gọi món & Màn hình Bếp KDS | `App.tsx`, `Layout.tsx`, `AuthContext.tsx`, `LoginPage.tsx`, `TablesReservationsPage.tsx`, `OrderPosPage.tsx`, `KitchenKdsPage.tsx`, Deploy Vercel/Cloudflare Pages |
| **FE2** | Thu ngân/Reopen UI, Menu CRUD + XML UI, Dashboard Charts/Drill-down & Hồ sơ AI/Report | `BillingPage.tsx`, `MenuXmlPage.tsx`, `DashboardReportsPage.tsx`, Thư mục `AI-Usage/`, Báo cáo Word 20–30 trang & Postman Test Collection |

### 3.2. Lịch trình phối hợp 7 ngày (Sprint Backlog)
- **Ngày 1 (Khởi tạo & Chốt hợp đồng API):** Hoàn thành khung repo, 15 Entities, Migration đầu tiên, Seed 6 tài khoản Demo, dựng khung 6 trang React và deploy thử bản nháp lên Cloud.
- **Ngày 2 (Luồng Đầu — Menu, Bàn & Đặt bàn):**
  - `BE1`: Hoàn chỉnh CRUD Khu vực/Bàn/Menu (có phân trang, tìm kiếm, sắp xếp, lưu `DishPrice`) + API Đặt bàn/Check-in/Hủy đặt bàn.
  - `BE2`: Hoàn chỉnh API Mở bàn, sửa/xóa dòng món nháp, gửi bếp và seed thêm dữ liệu mẫu.
  - `FE1`: Hoàn chỉnh UI Sơ đồ Bàn & Đặt bàn kết nối API thật.
  - `FE2`: Hoàn chỉnh UI Quản lý Thực đơn & Mã giảm giá (CRUD, search, filter, sort, pagination).
- **Ngày 3 (Luồng Giữa & Cuối — Bếp & Thu ngân):**
  - `BE1`: Bổ sung Global Exception Handler, API quản lý Users & truy vấn `StatusHistory`.
  - `BE2`: Hoàn chỉnh State Machine `KitchenTicket` và toàn bộ luồng `Bill` -> `Discount` -> `Pay` -> `Authorised Reopen`.
  - `FE1`: Hoàn chỉnh UI POS Gọi món & Màn hình Bếp KDS (auto-polling 8 giây).
  - `FE2`: Hoàn chỉnh UI Thu ngân, thanh toán và Modal Manager Reopen (test rõ `403` với Cashier vs `200` với Manager).
- **Ngày 4 (XML/XSD & Báo cáo Dashboard):**
  - `BE1`: Viết bộ Seed Data lịch sử (~50 đơn hàng đã thanh toán trải đều nhiều khung giờ + đơn hủy) để lên biểu đồ thực tế.
  - `BE2`: Kiểm thử kỹ API XML Import/Export với 3 mẫu XML và tối ưu API Aggregation + Drill-down + Export.
  - `FE1`: Bổ sung khu vực xem Lịch sử trạng thái (`StatusHistory`) trên Order/Bill và rà soát UX/Validation các form.
  - `FE2`: Hoàn thiện UI Upload/Export XML (hiển thị bảng lỗi dòng/cột XSD) và trang Dashboard (5 KPIs, 2 biểu đồ Recharts, bảng tổng hợp có Modal Drill-down & tải CSV/JSON/XML).
- **Ngày 5 (Deploy Live hoàn chỉnh & Kiểm thử End-to-End):**
  - Cả nhóm ghép nối Frontend trên Vercel/Cloudflare Pages gọi trực tiếp Backend trên Render + Neon PostgreSQL.
  - Viết Unit Test cho `ReservationRuleValidator` và `BillingCalculator`, chạy Postman Collection chụp ảnh minh chứng.
- **Ngày 6 (Viết Báo cáo 20–30 trang, Sơ đồ & Hoàn tất Hồ sơ `AI-Usage`):**
  - Tổng hợp Use Case, Architecture, ERD, chụp màn hình 6 vai trò, hoàn thiện log prompt và 3 case kiểm chứng AI.
- **Ngày 7 (Quay Video Demo 7–10 phút & Họp ôn chéo Bảo vệ):**
  - Sáng: Quay video demo mượt mà trên URL thật.
  - Chiều: **Bắt buộc ôn chéo 2 tiếng** để cả 4 thành viên đều giải thích được mọi bảng DB, trace được API, hiểu file `.xsd`, và tính nhẩm lại được số liệu Dashboard từ bảng Drill-down.

---

## PHẦN IV. QUY TRÌNH LÀM VIỆC TRÊN GITHUB (ĐÁP ỨNG MỤC IV RUBRIC)

1. **Nhánh làm việc:** Tạo nhánh theo từng Issue, ví dụ `feat/be1-tables-reservations`, `feat/be2-billing-xml`, `feat/fe1-pos-kds`, `feat/fe2-dashboard-reports`.
2. **Commit message rõ ràng:** Tham chiếu mã Issue (ví dụ: `feat(reservations): enforce 120m overlap rule and capacity check (#3)`), mỗi thành viên đều phải có lịch sử commit đều đặn bằng đúng tài khoản GitHub cá nhân của mình.
3. **Pull Request & Review ngắn:** Tạo PR vào nhánh `main` để lưu dấu ấn peer-review trên GitHub theo đúng yêu cầu Mục IV đề bài.
