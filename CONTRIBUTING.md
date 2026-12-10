# Hướng Dẫn Nhận Việc & Quy Trình Phối Hợp Nhóm (SSI-10)

Tài liệu này quy định quy trình làm việc chuẩn trên GitHub cho nhóm 4 thành viên (`BE1`, `BE2`, `FE1`, `FE2`) để đảm bảo **không giẫm chân nhau**, **mỗi người chỉ giữ tối đa 1 việc `in-progress` tại một thời điểm (WIP Limit = 1)**, và **tự động ghi nhận hồ sơ `AI-Usage` qua Pull Request**.

---

## 1. Nguyên Tắc Cốt Lõi

1. **1 Issue = 1 Người nhận = 1 Pull Request:** Mỗi Issue chỉ giải quyết một đầu việc độc lập (1–6 giờ) và được đóng bằng đúng 1 PR (`Closes #<số-issue>`).
2. **WIP Limit = 1 (Chế độ Practical):**
   - Mỗi thành viên chỉ được phép giữ tối đa **1 Issue ở trạng thái `in-progress`** tại một thời điểm.
   - Bot GitHub Actions (`wip-limit.yml`) sẽ **tự động từ chối lệnh `/claim` hoặc gỡ Assignee** nếu bạn cố nhận việc thứ 2 khi chưa xong việc cũ.
   - Khi bạn đã code xong và mở Pull Request có ghi `Closes #<số-issue>`, Bot tự chuyển Issue đó sang nhãn `in-review` — lúc này bạn **được phép `/claim` 1 việc mới** trong khi chờ đồng đội review PR.
3. **Không sửa tay `AI-Usage/*.md` trên nhánh code:** Để tránh xung đột Git Merge, khi mở PR bạn chỉ cần điền khối `AI-USAGE` có sẵn trong PR Template; hệ thống sẽ tự kiểm tra secret và tự động cập nhật `01_AI_Tool_Register.md`, `02_AI_Progress_Timeline.md`, `03_Prompt_Log_and_Evaluation.md` ngay khi PR được merge vào `main`.

---

## 2. Quy Trình 6 Bước Chuẩn

### Bước 0 — Setup môi trường local (Làm 1 lần duy nhất)
1. Clone repo và khởi chạy PostgreSQL bằng Docker:
   ```powershell
   docker compose up -d
   ```
2. Chạy Backend API (tự chạy EF Core Migration & seed tài khoản Demo; nếu DB local cũ báo lỗi `relation already exists`, xem hướng dẫn xóa DB trong README):
   ```powershell
   cd backend/src/RestaurantService.Api
   $env:AUTO_MIGRATE="true"
   dotnet run --urls "http://localhost:5000"
   ```
3. Chạy Frontend React SPA (terminal khác):
   ```powershell
   cd frontend
   Copy-Item .env.example .env -ErrorAction SilentlyContinue
   npm install
   npm run dev
   ```
4. Mở `http://localhost:5173`, kiểm tra đăng nhập thử với tài khoản `admin / Demo@123`.

### Bước 1 — Chọn việc hợp lệ
- Vào tab **Issues** trên GitHub, xem tổng quan lộ trình ở Issue ghim **`[GUIDE]`**.
- Lọc theo nhãn **`ready`** + mảng bạn phụ trách (`area:backend`, `area:frontend`, `area:devops`, `area:testing`, `area:docs`).
- Ưu tiên nhận theo thứ tự **`priority:P0`** → **`priority:P1`** → **`priority:P2`**.
- Đọc kỹ mục **Phụ thuộc (`Depends on`)**, **File sẽ chạm tới** và **Checklist kỹ thuật** trước khi nhận. Không nhận các issue đang có nhãn `blocked` hoặc đã có người giữ (`in-progress`).

### Bước 2 — Nhận việc bằng lệnh `/claim`
- Mở Issue muốn nhận và comment duy nhất dòng:
  ```text
  /claim
  ```
- Đợi ~10 giây để Bot xác nhận:
  - Tự động gán bạn vào `Assignees`.
  - Đổi nhãn `ready` → `in-progress`.
  - Trả lời kèm lệnh tạo nhánh Git chuẩn để bạn copy.
- **Không bắt đầu code khi chưa `/claim` thành công** để tránh 2 người làm trùng 1 việc.

### Bước 3 — Tạo nhánh mới từ `main` mới nhất
```powershell
git checkout main
git pull origin main
git checkout -b feat/i14-ef-migrations
```
- **Quy ước tên nhánh:** `<type>/i<số-issue>-<mô-tả-ngắn>` (ví dụ: `feat/i18-menu-crud`, `fix/i21-report-area-filter`, `docs/i32-final-report`).
- **Quy ước commit message:** `<type>(<scope>): <nội dung> (#<số-issue>)`
  - Ví dụ: `feat(menu): add dish CRUD, price history, and pagination (#18)`

### Bước 4 — Code & Tự kiểm tra trước khi Push
- **Nếu sửa Backend:**
  ```powershell
  dotnet build backend/RestaurantService.sln
  ```
  Nếu có test project thì chạy `dotnet test backend/RestaurantService.sln`, và test thực tế các endpoint vừa viết trên Swagger (`http://localhost:5000/swagger`).
- **Nếu sửa Frontend:**
  ```powershell
  cd frontend
  npx tsc --noEmit
  npm run build
  ```
  Đảm bảo 0 lỗi TypeScript và 0 lỗi Vite build.
- **Nếu sửa XML/XSD:** Đảm bảo `xml-samples/BillBatchExchange.xsd` và `backend/src/RestaurantService.Api/Schemas/BillBatchExchange.xsd` giống hệt nhau.

### Bước 5 — Mở Pull Request về `main`
1. Push nhánh lên GitHub:
   ```powershell
   git push -u origin <tên-nhánh>
   ```
2. Mở Pull Request về `main` bằng PR Template có sẵn:
   - **Bắt buộc** điền `Closes #<số-issue>` ở đầu PR (để Bot chuyển issue sang `in-review` và tự đóng issue khi merge).
   - Điền đầy đủ khối `<!-- AI-USAGE-START ... AI-USAGE-END -->` ở cuối PR (nếu không dùng AI trong PR này, đổi `used_ai: false`).
   - **TUYỆT ĐỐI KHÔNG** dán password thật, chuỗi kết nối DB chứa mật khẩu, JWT secret thật hoặc API key vào khối `AI-USAGE` (CI sẽ chặn PR ngay lập tức nếu phát hiện).
3. Đợi các check CI tự động xanh hết (`backend-build-test`, `frontend-typecheck-build`, `xml-xsd-validation`, `docker-build-check`, `ai-usage-check`) và tag ít nhất 1 thành viên khác review.

### Bước 6 — Merge & Nhận việc tiếp theo
- Khi có **1 Approve** + **toàn bộ CI xanh**, bấm **Squash and merge** (hoặc Merge pull request) và xóa nhánh vừa làm.
- Ngay sau khi merge:
  - Issue tự động đóng (`Closed`).
  - Workflow `ai-usage-sync` tự động cập nhật `AI-00X` / `PROMPT-00X` vào thư mục `AI-Usage/`.
- Quay lại **Bước 1** để `/claim` issue tiếp theo.

---

## 3. Quy Tắc Xử Lý Khi Bị Kẹt (Chống "Ôm Việc Chết")

- Nếu bạn bận đột xuất hoặc bị kẹt quá **4 giờ** mà chưa thể hoàn thành:
  1. Push code làm dở (nếu có) hoặc để lại comment tóm tắt đã làm đến đâu.
  2. Comment `/unclaim` dưới Issue đó:
     ```text
     /unclaim
     ```
  3. Bot sẽ tự động gỡ Assignee và trả Issue về nhãn `ready` để thành viên khác nhận làm tiếp.
- Cuối mỗi ngày, Team Lead kiểm tra các issue `in-progress` quá 24 giờ không có cập nhật để hỗ trợ hoặc thu hồi về `ready`.

---

## 4. Bảng Tham Chiếu Nhanh Lệnh Bot & CI/CD

| Lệnh / Sự kiện | Tác dụng tự động |
| :--- | :--- |
| Comment `/claim` trên Issue `ready` | Gán bạn làm Assignee, đổi nhãn `ready` → `in-progress` (chặn nếu bạn đã có 1 issue `in-progress`). |
| Comment `/unclaim` trên Issue | Gỡ Assignee, trả nhãn `in-progress` / `in-review` → `ready`. |
| Mở PR có `Closes #N` | Chuyển nhãn Issue `#N` từ `in-progress` → `in-review` (bạn được phép `/claim` việc mới). |
| Mở/cập nhật PR | Chạy CI (build BE, build FE, validate XSD/XML, Docker build) + kiểm tra form & secret `AI-USAGE`. |
| Merge PR vào `main` | Đóng Issue `#N`, tự động ghi log `AI-Usage`, và trigger CD (Render Deploy Hook nếu `backend/**` thay đổi). |
