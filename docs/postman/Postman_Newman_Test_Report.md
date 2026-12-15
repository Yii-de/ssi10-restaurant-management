# Báo Cáo Kết Quả Kiểm Thử Tự Động xUnit & Postman / Newman (Issue #31)

Tài liệu minh chứng kết quả chạy thực tế bộ kiểm thử tự động cho tiêu chí **Rubric 7 — Security, Validation, Error Handling & Tests (0.75đ)**.

---

## 1. Tổng Quan Kết Quả Thực Thi

| Hạng mục kiểm thử | Công cụ / Lệnh chạy | Tổng số Test / Request | Kết quả | Thời gian chạy |
| :--- | :--- | :---: | :---: | :---: |
| **Backend Unit & Integration Tests** | `dotnet test backend/RestaurantService.sln -c Release` (xUnit `.NET 10`) | **35 Tests** | **35 Passed / 0 Failed (100%)** | `3.49s` |
| **REST API & RBAC E2E Suite** | `npx newman run docs/postman/SSI10_API_Tests.postman_collection.json` | **58 Requests (82 Assertions)** | **82 Passed / 0 Failed (100%)** | `9.42s` (TB `79 ms`/req) |

---

## 2. Minh Chứng Bộ Unit Test xUnit (`backend/tests/RestaurantService.Tests`)

- **`BillingCalculatorTests.cs` (7 tests):**
  - Kiểm chứng ca chuẩn đối chiếu tay **`BILL-XML-0001`**: `SubTotal = 465,000.00`, `WELCOME10 (10%) = 46,500.00`, `ServiceCharge (5%) = 20,925.00`, `TaxAmount (8%) = 35,154.00`, **`GrandTotal = 474,579.00 VND`**.
  - Kiểm chứng `BILL-XML-0002` với mã giảm cố định `VIP50K` (**`GrandTotal = 816,480.00 VND`**).
  - Loại bỏ dòng món `Cancelled` khỏi `SubTotal`; chặn trần `MaxDiscountAmount = 150,000.00`; từ chối mã chưa đạt `MinOrderAmount` hoặc `IsActive = false`; chặn giảm giá vượt quá `SubTotal` (không âm tiền); làm tròn `MidpointRounding.AwayFromZero`.
- **`ReservationRuleValidatorTests.cs` (19 test cases qua 9 methods):**
  - Đủ **5 nhóm ca biên khoảng nửa mở 120 phút `[StartTime, EndTime)`**: ca liền trước `16:00–18:00` (hợp lệ), ca liền sau `20:00–22:00` (hợp lệ), ca chồng lấn một phần (`17:00–18:01`, `19:30–21:30`, `19:59–21:59` -> chặn), ca trùng khít/bao hàm trên `Pending/Confirmed/CheckedIn` (-> chặn), và bỏ qua đơn `Cancelled/NoShow/Completed` hoặc chính đơn đang sửa (`excludeReservationId`).
  - Quy tắc **chặn mở bàn Walk-in trong 90 phút**: cho phép trước 91 phút (`16:29`), chặn đúng mốc biên 90 phút (`16:30`), chặn trước 75 phút (`16:45`), mở khóa ngay tại mốc `EndTime` (`20:00`), và bỏ qua đơn đã hủy.
- **`XmlExchangeTests.cs` (9 tests):**
  - Đối chiếu đồng bộ tuyệt đối giữa `xml-samples/BillBatchExchange.xsd` và `backend/src/RestaurantService.Api/Schemas/BillBatchExchange.xsd`.
  - Kiểm chứng `XmlExchangeService.ValidateAgainstXsd` và `XmlExchangeController` (với SQLite Relational Transaction thật) trên cả **3 file XML mẫu**:
    1. `sample_valid_bills.xml` -> Pass XSD, commit đủ 2 hóa đơn (`474,579.00` & `816,480.00`) và xuất ngược XML hợp lệ XSD.
    2. `sample_invalid_schema.xml` -> Chặn ngay ở tầng XSD (>= 3 lỗi dòng/cột: `batchId`, `Quantity = -2`, `PaymentMethod = Crypto`), **0 bản ghi DB**.
    3. `sample_invalid_business_rollback.xml` -> Pass cú pháp XSD, phát hiện sai lệch `GrandTotal = 999999.00` ở `BILL-RBK-9002`, **Rollback 100% Transaction** (`BILL-RBK-9001` hợp lệ ở đầu lô cũng không bị ghi dở dang).

---

## 3. Minh Chứng Kết Quả Chạy Thực Tế Postman / Newman (58 Requests — 82 Assertions)

### 3.1. Bảng Tóm Tắt Newman CLI

```text
┌─────────────────────────┬───────────────────┬──────────────────┐
│                         │          executed │           failed │
├─────────────────────────┼───────────────────┼──────────────────┤
│              iterations │                 1 │                0 │
├─────────────────────────┼───────────────────┼──────────────────┤
│                requests │                58 │                0 │
├─────────────────────────┼───────────────────┼──────────────────┤
│            test-scripts │                58 │                0 │
├─────────────────────────┼───────────────────┼──────────────────┤
│      prerequest-scripts │                 2 │                0 │
├─────────────────────────┼───────────────────┼──────────────────┤
│              assertions │                82 │                0 │
├─────────────────────────┴───────────────────┴──────────────────┤
│ total run duration: 9.42s                                      │
│ average response time: 79ms                                    │
└────────────────────────────────────────────────────────────────┘
```

### 3.2. Chi Tiết Từng Request Đã Kiểm Chứng

| # | Tên Test Request | Endpoint | HTTP Status | Thời gian | Assertions Đạt (100%) |
| :-: | :--- | :--- | :---: | :---: | :--- |
| 1 | Health Check — GET /api/health | `GET /api/health` | `200 OK` | 97 ms | HTTP 200 OK; Status is Healthy |
| 2 | Auth Guard — GET /api/auth/me without JWT (-> 401) | `GET /api/auth/me` | `401 Unauthorized` | 19 ms | HTTP 401 Unauthorized when token is missing |
| 3 | Auth Guard — POST /api/auth/login wrong password (-> 401) | `POST /api/auth/login` | `401 Unauthorized` | 521 ms | HTTP 401 Unauthorized on invalid credentials; Error message returned |
| 4 | Login — Administrator (admin) | `POST /api/auth/login` | `200 OK` | 451 ms | HTTP 200 OK for admin; Returns JWT token and role Administrator |
| 5 | Login — RestaurantManager (manager) | `POST /api/auth/login` | `200 OK` | 246 ms | HTTP 200 OK for manager; Returns JWT token and role RestaurantManager |
| 6 | Login — Host (host) | `POST /api/auth/login` | `200 OK` | 159 ms | HTTP 200 OK for host; Returns JWT token and role Host |
| 7 | Login — Waiter (waiter) | `POST /api/auth/login` | `200 OK` | 159 ms | HTTP 200 OK for waiter; Returns JWT token and role Waiter |
| 8 | Login — KitchenStaff (kitchen) | `POST /api/auth/login` | `200 OK` | 159 ms | HTTP 200 OK for kitchen; Returns JWT token and role KitchenStaff |
| 9 | Login — Cashier (cashier) | `POST /api/auth/login` | `200 OK` | 181 ms | HTTP 200 OK for cashier; Returns JWT token and role Cashier |
| 10 | Verify Claims — GET /api/auth/me as Administrator | `GET /api/auth/me` | `200 OK` | 60 ms | HTTP 200 OK; JWT claims match admin user |
| 11 | RBAC — Waiter cannot create Menu Category (-> 403) | `POST /api/menu/categories` | `403 Forbidden` | 6 ms | HTTP 403 Forbidden for Waiter on Manager/Admin endpoint |
| 12 | RBAC — KitchenStaff cannot view Dashboard Reports (-> 403) | `GET /api/reports/dashboard` | `403 Forbidden` | 3 ms | HTTP 403 Forbidden for KitchenStaff on Reports endpoint |
| 13 | RBAC — Host cannot export XML Bills (-> 403) | `GET /api/xml/bills/export` | `403 Forbidden` | 3 ms | HTTP 403 Forbidden for Host on XML Exchange endpoint |
| 14 | Validation — Invalid Pagination & Sort on Dishes (-> 400) | `GET /api/menu/dishes?page=0&pageSize=200` | `400 Bad Request` | 17 ms | HTTP 400 Bad Request on invalid page parameter |
| 15 | Not Found — GET non-existent Table GUID (-> 404) | `GET /api/tables/00000000-0000-0000-0000-000000000099` | `404 Not Found` | 70 ms | HTTP 404 Not Found for unknown table ID |
| 16 | Conflict — Duplicate Dining Area Code AREA-MAIN (-> 409) | `POST /api/areas` | `409 Conflict` | 33 ms | HTTP 409 Conflict on duplicate area code |
| 17 | List Dining Areas — Capture AREA-MAIN | `GET /api/areas` | `200 OK` | 132 ms | HTTP 200 OK |
| 18 | Create Dedicated QA Table — POST /api/tables | `POST /api/tables` | `201 Created` | 128 ms | HTTP 201 Created |
| 19 | Create Reservation #1 (+45m, 120m slot — inside 90m walk-in window) | `POST /api/reservations` | `201 Created` | 150 ms | HTTP 201 Created |
| 20 | Reject Overlapping Reservation (+105m -> 409 Conflict) | `POST /api/reservations` | `409 Conflict` | 7 ms | HTTP 409 Conflict on overlapping 120-minute interval; Conflict message mentions time slot |
| 21 | Allow Adjacent Back-to-Back Reservation (starts at exact EndTime -> 201) | `POST /api/reservations` | `201 Created` | 50 ms | HTTP 201 Created for back-to-back [Start, End) slot |
| 22 | Block Walk-in Table Opening Within 90 Minutes (-> 409 Conflict) | `POST /api/orders/open-table` | `409 Conflict` | 53 ms | HTTP 409 Conflict when active reservation starts within 90m; Message mentions 90 minutes |
| 23 | Cancel Reservation #1 & #2 to Release Walk-in Lock | `PATCH /api/reservations/39fb493c-57a1-420d-8a62-5e39c673d2bd/cancel` | `200 OK` | 105 ms | HTTP 200 OK |
| 24 | Cancel Adjacent Reservation #2 | `PATCH /api/reservations/14fc5ad1-7f29-450b-a14a-dceef2bb03c7/cancel` | `200 OK` | 20 ms | HTTP 200 OK |
| 25 | Fetch Seeded Dishes (DISH-001, DISH-003, DISH-006) | `GET /api/menu/dishes?page=1&pageSize=50&sortBy=code&sortDir=asc` | `200 OK` | 46 ms | HTTP 200 OK |
| 26 | Open Walk-in Table After Cancellation — POST /api/orders/open-table | `POST /api/orders/open-table` | `201 Created` | 101 ms | HTTP 201 Created |
| 27 | Add Draft Line 1 — DISH-001 x2 (2 x 65,000) | `POST /api/orders/431ce05e-6e13-4553-ac93-02ed3cf6bcfd/lines` | `200 OK` | 48 ms | HTTP 200 OK |
| 28 | Add Draft Line 2 — DISH-003 x1 (1 x 245,000) | `POST /api/orders/431ce05e-6e13-4553-ac93-02ed3cf6bcfd/lines` | `200 OK` | 21 ms | HTTP 200 OK |
| 29 | Add Draft Line 3 — DISH-006 x2 (2 x 45,000) | `POST /api/orders/431ce05e-6e13-4553-ac93-02ed3cf6bcfd/lines` | `200 OK` | 22 ms | HTTP 200 OK |
| 30 | Dispatch Draft Lines to Kitchen — POST /api/orders/{id}/send-to-kitchen | `POST /api/orders/431ce05e-6e13-4553-ac93-02ed3cf6bcfd/send-to-kitchen` | `200 OK` | 65 ms | HTTP 200 OK |
| 31 | Reject Deleting Sent-to-Kitchen Line (-> 409 Conflict) | `DELETE /api/orders/431ce05e-6e13-4553-ac93-02ed3cf6bcfd/lines/57c0fc52-565a-479e-99f7-7221e4f4c9e6` | `409 Conflict` | 24 ms | HTTP 409 Conflict when deleting non-Draft line |
| 32 | Reject Invalid Kitchen Jump Queued -> Served (-> 409 Conflict) | `PATCH /api/kitchen-tickets/1ac6f5ef-94bc-4fa3-8394-e844041a7913/status` | `409 Conflict` | 38 ms | HTTP 409 Conflict on invalid state transition |
| 33 | Kitchen Transition: Queued -> Preparing | `PATCH /api/kitchen-tickets/1ac6f5ef-94bc-4fa3-8394-e844041a7913/status` | `200 OK` | 73 ms | HTTP 200 OK |
| 34 | Reject Waiter Cancelling Preparing Ticket (-> 409 Unauthorized Transition) | `PATCH /api/kitchen-tickets/1ac6f5ef-94bc-4fa3-8394-e844041a7913/status` | `409 Conflict` | 6 ms | HTTP 409 Conflict when non-Manager cancels Preparing ticket |
| 35 | Kitchen Transition: Preparing -> Ready | `PATCH /api/kitchen-tickets/1ac6f5ef-94bc-4fa3-8394-e844041a7913/status` | `200 OK` | 83 ms | HTTP 200 OK |
| 36 | Waiter Transition: Ready -> Served | `PATCH /api/kitchen-tickets/1ac6f5ef-94bc-4fa3-8394-e844041a7913/status` | `200 OK` | 13 ms | HTTP 200 OK |
| 37 | Generate Draft Bill — POST /api/bills/generate/{orderId} | `POST /api/bills/generate/431ce05e-6e13-4553-ac93-02ed3cf6bcfd` | `200 OK` | 167 ms | HTTP 200 OK |
| 38 | Apply WELCOME10 Discount — Verify Canonical 474,579.00 Math | `PUT /api/bills/7ea8d419-54ba-4a43-a705-7bf509839158/apply-discount` | `200 OK` | 153 ms | HTTP 200 OK; Exact SSI-10 decimal formula matches 474,579.00 |
| 39 | Reject Underpayment (< GrandTotal -> 400 Bad Request) | `POST /api/bills/7ea8d419-54ba-4a43-a705-7bf509839158/pay` | `400 Bad Request` | 46 ms | HTTP 400 Bad Request when amount < GrandTotal |
| 40 | Pay Bill in Full (Cash 474,579) — POST /api/bills/{billId}/pay | `POST /api/bills/7ea8d419-54ba-4a43-a705-7bf509839158/pay` | `200 OK` | 106 ms | HTTP 200 OK |
| 41 | Lock Check — Cashier Cannot Modify Paid Bill Discount (-> 403) | `PUT /api/bills/7ea8d419-54ba-4a43-a705-7bf509839158/apply-discount` | `403 Forbidden` | 6 ms | HTTP 403 Forbidden when modifying Paid bill |
| 42 | Lock Check — Cashier Cannot Reopen Paid Bill (-> 403) | `POST /api/bills/7ea8d419-54ba-4a43-a705-7bf509839158/reopen` | `403 Forbidden` | 2 ms | HTTP 403 Forbidden for Cashier on reopen endpoint |
| 43 | Validation — Manager Reopen Reason < 10 Characters (-> 400) | `POST /api/bills/7ea8d419-54ba-4a43-a705-7bf509839158/reopen` | `400 Bad Request` | 10 ms | HTTP 400 Bad Request when reopen reason < 10 chars |
| 44 | Authorised Manager Reopen — POST /api/bills/{billId}/reopen | `POST /api/bills/7ea8d419-54ba-4a43-a705-7bf509839158/reopen` | `200 OK` | 115 ms | HTTP 200 OK |
| 45 | Re-settle Reopened Bill via Card — POST /api/bills/{billId}/pay | `POST /api/bills/7ea8d419-54ba-4a43-a705-7bf509839158/pay` | `200 OK` | 21 ms | HTTP 200 OK |
| 46 | Verify Full Audit Trail — GET /api/status-history (includeRelated=true) | `GET /api/status-history?entityType=Order&entityId=431ce05e-6e13-4553-ac93-02ed3cf6bcfd&includeRelated=true` | `200 OK` | 141 ms | HTTP 200 OK; Audit log records Order, KitchenTicket, and Bill Reopened/Paid transitions |
| 47 | Import Invalid Schema XML (-> 400 XSD Errors) | `POST /api/xml/bills/import` | `400 Bad Request` | 46 ms | HTTP 400 Bad Request on XSD schema violation; Reports detailed XSD line/position errors with 0 imported bills |
| 48 | Import Business Mismatch XML (-> 400 Atomic Rollback) | `POST /api/xml/bills/import` | `400 Bad Request` | 38 ms | HTTP 400 Bad Request on tampered GrandTotal in Bill #2; Reports BusinessRule error on BILL-RBK-9002 and imports 0 bills |
| 49 | Verify Atomic Rollback — BILL-RBK-9001 Was NOT Persisted | `GET /api/bills?search=BILL-RBK-9001` | `200 OK` | 33 ms | HTTP 200 OK; Zero partial writes: valid Bill #1 in failed batch was rolled back |
| 50 | Import Valid Bills XML Batch (sample_valid_bills.xml -> 200 OK) | `POST /api/xml/bills/import` | `200 OK` | 59 ms | HTTP 200 OK on valid XML batch; Imports 2 bills with 0 errors |
| 51 | Verify Imported BILL-XML-0001 Equals 474,579.00 | `GET /api/bills?search=BILL-XML-0001` | `200 OK` | 10 ms | HTTP 200 OK; BILL-XML-0001 persisted with GrandTotal = 474579 |
| 52 | Export Paid Bills XML — GET /api/xml/bills/export | `GET /api/xml/bills/export` | `200 OK` | 80 ms | HTTP 200 OK; Content-Type is application/xml and contains RestaurantBillBatch root |
| 53 | Dashboard KPIs & Aggregations — GET /api/reports/dashboard | `GET /api/reports/dashboard` | `200 OK` | 129 ms | HTTP 200 OK; Returns KPIs, categoryRevenue, peakHours, and dishSummary |
| 54 | Dish Drill-down — GET /api/reports/drilldown?dishId={dish001Id} | `GET /api/reports/drilldown?dishId=b8fda352-7acd-4868-80a3-7fcbc556fc64` | `200 OK` | 27 ms | HTTP 200 OK; Returns underlying paid order lines for DISH-001 |
| 55 | Export Report CSV — GET /api/reports/export?format=csv | `GET /api/reports/export?format=csv` | `200 OK` | 23 ms | HTTP 200 OK; CSV header matches expected columns |
| 56 | Export Report JSON — GET /api/reports/export?format=json | `GET /api/reports/export?format=json` | `200 OK` | 9 ms | HTTP 200 OK; Valid non-empty JSON report array |
| 57 | Export Report XML — GET /api/reports/export?format=xml | `GET /api/reports/export?format=xml` | `200 OK` | 10 ms | HTTP 200 OK; XML report contains <Report> root |
| 58 | Reject Unsupported Export Format (-> 400 Bad Request) | `GET /api/reports/export?format=pdf` | `400 Bad Request` | 2 ms | HTTP 400 Bad Request on unsupported export format |

---

## 4. Hướng Dẫn Chạy Lại Bộ Kiểm Thử

### Chạy bằng Postman GUI
1. Mở Postman -> **Import** file `docs/postman/SSI10_API_Tests.postman_collection.json`.
2. Kiểm tra biến Collection `baseUrl` (mặc định `http://localhost:5000`, có thể đổi sang Cloud URL trên Render).
3. Với 3 request upload XML ở thư mục `05`, trỏ đường dẫn Working Directory của Postman về thư mục gốc repo để nạp tự động `xml-samples/*.xml`.
4. Nhấn **Run Collection** để chạy tuần tự từ thư mục `01` đến `06`.

### Chạy tự động bằng Newman CLI
```powershell
docker compose up -d
# Khởi động API ở một terminal với AUTO_MIGRATE=true trên cổng 5000, sau đó chạy tại thư mục gốc repo:
npx newman run docs/postman/SSI10_API_Tests.postman_collection.json --working-dir .
```
