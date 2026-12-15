# SSI-10: Restaurant Ordering and Service Management System

Bài tập lớn môn **Tích hợp Hệ thống Phần mềm (Software Systems Integration)** — Đề tài **SSI-10**.

## 1. Kiến Trúc & Công Nghệ
- **Backend (`backend/`):** ASP.NET Core 10 Web API, Entity Framework Core, PostgreSQL (`Npgsql`), JWT Authentication & Role-Based Authorization (6 Roles), Swagger/OpenAPI, `XmlSchemaSet` XSD Validation, Docker.
- **Frontend (`frontend/`):** React 19 + TypeScript + Vite + Tailwind CSS v4 + Axios + Recharts + Lucide Icons.
- **XML & XSD (`xml-samples/`):** `BillBatchExchange.xsd` kèm 1 mẫu XML hợp lệ (`sample_valid_bills.xml`) và 2 mẫu XML không hợp lệ (`sample_invalid_schema.xml`, `sample_invalid_business_rollback.xml`).
- **Hồ sơ AI (`AI-Usage/`):** Đầy đủ Register, Progress Timeline, Prompt Log, 3 Case chỉnh sửa/từ chối AI kèm kiểm chứng tay Hóa đơn & Quy tắc thời gian.
- **Tài liệu đặc tả & Chia việc (`docs/`):**
  - `docs/Requirements_Analysis_and_Work_Breakdown.md`
  - `docs/SSI10_Phan_Tich_Yeu_Cau_Va_Phan_Chia_Cong_Viec.docx`

## Quy Trình Nhận Việc, WIP=1 & Tự Động Ghi `AI-Usage`
- Đọc hướng dẫn chi tiết tại **[CONTRIBUTING.md](./CONTRIBUTING.md)** và Issue ghim **`[GUIDE]`** trên tab **GitHub Issues** trước khi bắt đầu code.
- **Nhận việc:** Chọn Issue có nhãn `ready`, comment `/claim` để Bot gán việc (mỗi người tối đa **1 issue `in-progress`**, khi mở PR có `Closes #N` nhãn chuyển `in-review` thì được nhận việc tiếp). Nếu kẹt > 4h, comment `/unclaim` để trả việc.
- **Ghi nhận AI tự động:** Khi mở PR, điền khối `AI-USAGE` trong PR Template (không sửa tay `AI-Usage/*.md` để tránh conflict). Sau khi CI xanh và PR được merge vào `main`, GitHub Actions tự động cập nhật `01_AI_Tool_Register.md`, `02_AI_Progress_Timeline.md` và `03_Prompt_Log_and_Evaluation.md`.

## 2. Hướng Dẫn Chạy Nhanh Ở Local

### Bước 1: Khởi chạy PostgreSQL bằng Docker
```powershell
docker compose up -d
```

### Bước 2: Chạy Backend API (Tự động chạy EF Core Migration & Seed dữ liệu Demo)
```powershell
cd backend/src/RestaurantService.Api
$env:AUTO_MIGRATE="true"
dotnet run --urls "http://localhost:5000"
```
- Swagger UI: `http://localhost:5000/swagger`
- Health Check: `http://localhost:5000/api/health`
- Khi `AUTO_MIGRATE=true`, API gọi `MigrateAsync()` (áp dụng các migration trong `backend/src/RestaurantService.Api/Migrations/`) rồi seed dữ liệu.
- **DB local cũ (tạo trước khi có migration bằng `EnsureCreated`)** sẽ báo lỗi `42P07: relation "..." already exists` vì chưa có bảng `__EFMigrationsHistory`. Xóa DB cũ rồi chạy lại: `docker compose down -v; docker compose up -d`.
- Khi đổi entity/`AppDbContext`, tạo migration mới (cần `dotnet tool install --global dotnet-ef`):
  ```powershell
  cd backend/src/RestaurantService.Api
  dotnet ef migrations add <TenMigration>
  ```

### Bước 3: Chạy Frontend React SPA
```powershell
cd frontend
Copy-Item .env.example .env -ErrorAction SilentlyContinue
npm install
npm run dev
```
- Truy cập Web App: `http://localhost:5173`

## 3. Tài Khoản Demo Cho Đủ 6 Vai Trò (Mật khẩu chung: `Demo@123`)

| Vai trò (Role) | Username | Password | Màn hình trọng tâm |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin` | `Demo@123` | Toàn quyền hệ thống, Quản trị User & Audit Log |
| **RestaurantManager** | `manager` | `Demo@123` | Dashboard Reports, Menu, Duyệt hủy món đang nấu, **Authorised Bill Reopen** |
| **Host** | `host` | `Demo@123` | Sơ đồ bàn, Tạo & Check-in Đặt bàn (kiểm tra trùng lịch 120 phút) |
| **Waiter** | `waiter` | `Demo@123` | Mở bàn (chặn walk-in 90 phút), Chọn món POS, Gửi Bếp, Bưng món (`Served`) |
| **KitchenStaff** | `kitchen` | `Demo@123` | Kitchen Display (KDS): `Queued -> Preparing -> Ready`, Báo hết món |
| **Cashier** | `cashier` | `Demo@123` | Tạo Bill, Áp mã giảm giá, Thu tiền đóng bàn (Bị khóa `403` khi Bill đã `Paid`), XML Export/Import |

## 3b. Triển Khai Cloud
Backend (Render + Neon) và Frontend (Vercel): xem [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Dùng 6 tài khoản demo ở mục 3 để đăng nhập. Gói Render miễn phí tự ngủ khi không có request, request đầu tiên có thể mất khoảng 50 giây.

| Thành phần | URL |
| :--- | :--- |
| Frontend (Vercel) | https://ssi10-restaurant-frontend.vercel.app |
| Backend API (Render) | https://ssi10-restaurant-api.onrender.com |
| Swagger | https://ssi10-restaurant-api.onrender.com/swagger |
| Health check | https://ssi10-restaurant-api.onrender.com/api/health |

## 4. Phân Công Nhóm 4 Thành Viên (7 Ngày)
- **BE1:** Hạ tầng DB/Docker/Deploy Render, Auth JWT 6 Roles, Khu vực & Bàn, Đặt bàn (Time Rule), Menu CRUD.
- **BE2:** Luồng Order -> KitchenTicket -> StatusHistory, Billing/Discount/Payment/Reopen, XML/XSD Import-Export, Dashboard Aggregation & Seed Data.
- **FE1:** Khung React/Auth Guard, Màn 1 (Sơ đồ Bàn & Đặt bàn), Màn 2 (POS Gọi món), Màn 3 (Màn hình Bếp KDS).
- **FE2:** Màn 4 (Thu ngân & Reopen Modal), Màn 5 (Menu & XML Center), Màn 6 (Dashboard KPIs, Biểu đồ, Drill-down, Export), Điều phối Hồ sơ `AI-Usage` & Báo cáo.
