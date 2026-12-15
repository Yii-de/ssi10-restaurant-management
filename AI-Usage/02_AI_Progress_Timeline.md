# AI Progress Timeline (Section VIII Template)

## Entry AI-001 — Requirements Disambiguation & Architecture Setup (2026-12-07)
- **Initial state:** Đề tài SSI-10 trong file yêu cầu chỉ dài 10 dòng, chưa quy định rõ khung thời gian giữ bàn, cách tách/gom món gửi bếp nhiều lượt, công thức tính thuế/phí sau giảm giá, và cách kết hợp XML Bill/Menu với điều kiện validate XSD trước khi ghi DB.
- **AI action:** Antigravity (`PROMPT-001`).
- **AI output:** Bản phân tích khoảng trống yêu cầu, sơ đồ ERD 15 bảng, ma trận phân quyền 6 Roles x 6 Màn hình, và khung project `.NET 10` + `React TypeScript`.
- **Human evaluation:** Nhóm rà soát lại khối lượng công việc thực tế cho 4 thành viên (2 BE + 2 FE) trong quỹ thời gian 7 ngày, kiểm tra xung đột NuGet `Microsoft.OpenApi` giữa template mặc định và `Swashbuckle`.
- **Decision:** **Modified** — Chốt phương án 1 Web App nội bộ phân quyền theo JWT Role (kèm 6 nút Demo Login), loại bỏ tách/gộp bàn phức tạp, gỡ gói `Microsoft.AspNetCore.OpenApi` dư thừa.
- **Implementation:** Khung `backend/`, `frontend/`, `Schemas/BillBatchExchange.xsd`, `docs/`.
- **Verification:** Chạy `dotnet build` (`0 Warning, 0 Error`) và `npm run build` (`0 Error`).
- **Reflection:** Khóa chặt hợp đồng JSON, công thức toán học và XSD ngay Ngày 1 giúp 2 bạn BE và 2 bạn FE làm song song không phải chờ nhau.

---

## Entry AI-002 — Reservation Overlap & Walk-in Lookahead Rule (2026-12-07)
- **Initial state:** Cần cài đặt quy tắc *"Prevent reservation conflicts"* vừa chặt chẽ vừa có thể chứng minh toán học khi bảo vệ.
- **AI action:** Antigravity (`PROMPT-002`).
- **AI output:** Hàm kiểm tra giao nhau giữa 2 khoảng thời gian đặt bàn và kiểm tra mở bàn khách vãng lai.
- **Human evaluation:** Phát hiện rủi ro điều kiện biên nếu dùng dấu bằng (`<=` / `>=`) sẽ chặn khách đặt ca 20:00 ngay khi ca trước là 18:00–20:00, và phải bỏ qua các đơn đã `Cancelled` hoặc `NoShow`.
- **Decision:** **Modified** — Dùng bất đẳng thức nghiêm ngặt `newStart < existing.EndTime && newEnd > existing.StartTime` trên tập trạng thái active (`Pending`, `Confirmed`, `CheckedIn`).
- **Implementation:** `backend/src/RestaurantService.Api/Services/ReservationRuleValidator.cs`.
- **Verification:** Kiểm chứng bảng chân trị 5 trường hợp biên thời gian (xem chi tiết tại `04_Modified_or_Rejected_Cases.md`).
- **Reflection:** Mọi quy tắc thời gian phải luôn định nghĩa rõ khoảng nửa mở `[Start, End)` để tránh lỗi off-by-one.

---

## Entry AI-004 — feat(frontend): role route guard, 401 interceptor & shared UI components (#24) (2026-12-10)
- **Initial state:** Triển khai role route guard, Axios 401 interceptor, helper lỗi API và các component UI dùng chung cho issue #24. (PR #34 by @trungdatrung).
- **AI action:** Claude Code (Claude Sonnet 5.5) (`PROMPT-004`).
- **AI output:** Code cho routeAccess, RoleRoute, ForbiddenPage, interceptor 401, getApiErrorMessage, Toast, ConfirmModal, LoadingSpinner, formatVnd; một subagent reviewer đọc diff và đưa ra 4 góp ý nhỏ.
- **Human evaluation:** Đã đối chiếu ma trận role mới với bản cũ trong Layout, kiểm thử trên trình duyệt (403, 401 thường, 401 của login, trích message lỗi). Reviewer chỉ ra thiếu focus cho modal, aria-live thừa trong Toast, chuỗi key lặp trong AuthContext và LoginPage chưa dùng helper lỗi; đã sửa cả 4. Phát hiện thêm trường hợp 401 của login không được redirect.
- **Decision:** **Modified**
- **Implementation:** `frontend/src/App.tsx`, `frontend/src/api/client.ts`, `frontend/src/components/ConfirmModal.tsx`, `frontend/src/components/Layout.tsx`, `frontend/src/components/LoadingSpinner.tsx`, `frontend/src/components/Toast.tsx`, `frontend/src/config/routeAccess.ts`, `frontend/src/context/AuthContext.tsx` (+3 files) (PR #34, commit `2233150`).
- **Verification:** npx tsc --noEmit và npm run build đều 0 lỗi; kiểm thử thủ công trên Vite dev server bằng session giả và axios adapter giả. Chưa chạy với backend thật.
- **Reflection:** Cần tách riêng 401 của endpoint đăng nhập khỏi 401 hết hạn phiên, và tập trung ma trận quyền vào một nơi để tránh lệch giữa sidebar và route guard.

---

## Entry AI-005 — feat(db): EF Core InitialCreate migration & switch to MigrateAsync (#14) (2026-12-10)
- **Initial state:** Tạo EF Core migration InitialCreate và chuyển Program.cs từ EnsureCreatedAsync sang MigrateAsync cho issue #14. (PR #35 by @trungdatrung).
- **AI action:** Claude Code (Claude Sonnet 5.5) (`PROMPT-005`).
- **AI output:** Lệnh dotnet ef sinh migration và snapshot, thay đổi một dòng trong Program.cs, ghi chú hướng dẫn trong README và CONTRIBUTING, các lệnh kiểm tra schema trong PostgreSQL.
- **Human evaluation:** Đối chiếu 15 bảng, 14 khóa ngoại và các index với model; chạy trên DB trống và chạy lại lần hai; kiểm tra has-pending-model-changes. Tái hiện lỗi 42P07 trên DB cũ tạo bằng EnsureCreated và ghi vào tài liệu. Một lần mô phỏng DB cũ ban đầu sai do thao tác dọn DB bị chồng lệnh, đã phát hiện qua log và làm lại đúng.
- **Decision:** **Accepted**
- **Implementation:** `CONTRIBUTING.md`, `README.md`, `backend/src/RestaurantService.Api/Migrations/20261210152351_InitialCreate.Designer.cs`, `backend/src/RestaurantService.Api/Migrations/20261210152351_InitialCreate.cs`, `backend/src/RestaurantService.Api/Migrations/AppDbContextModelSnapshot.cs`, `backend/src/RestaurantService.Api/Program.cs` (PR #35, commit `32b96f5`).
- **Verification:** dotnet build (Debug và Release) 0 lỗi; chạy API với AUTO_MIGRATE=true trên PostgreSQL 16 trống; truy vấn information_schema và pg_indexes; khởi động lần hai không tạo bảng; has-pending-model-changes không có thay đổi.
- **Reflection:** Phải mô phỏng cả trường hợp DB cũ tạo bằng EnsureCreated vì đây là điểm gây lỗi cho cả nhóm khi chuyển sang migration.

---

## Entry AI-006 — chore(ci,agents): harden ai-usage-sync workflow & add SSI-10 PR review skill (2026-12-10)
- **Initial state:** Khắc phục lỗi trùng mã AI-00X / kẹt skip-ci trong workflow ai-usage-sync và bổ sung Workspace Skill review PR cùng AGENTS.md cho nhóm SSI-10. (PR #38 by @Yii-de).
- **AI action:** Antigravity (Gemini) (`PROMPT-006`).
- **AI output:** Bản cập nhật ai-usage-sync.yml có concurrency và nhánh tích lũy docs/ai-usage-sync, chuẩn hóa MERGE_DATE trong ai-usage-sync.mjs, cùng file .agents/skills/ssi10-pr-review/SKILL.md và AGENTS.md.
- **Human evaluation:** Đối chiếu trực tiếp với cấu hình Ruleset Protect main (SSI-10), kiểm tra lại công thức thuế VAT trên (TaxableBase + ServiceCharge) trong BillingCalculator.cs và khung giờ nửa mở trong ReservationRuleValidator.cs, bổ sung thêm git rebase --abort để tránh kẹt trạng thái rebase khi fallback.
- **Decision:** **Modified**
- **Implementation:** `.agents/skills/ssi10-pr-review/SKILL.md`, `.github/scripts/ai-usage-sync.mjs`, `.github/workflows/ai-usage-sync.yml`, `AGENTS.md` (PR #38, commit `9d81646`).
- **Verification:** Kiểm tra cú pháp ai-usage-sync.mjs bằng node --check, kiểm tra khối AI-USAGE bằng ai-usage-check.mjs và theo dõi toàn bộ 6 GitHub Actions CI checks trên PR.
- **Reflection:** Các workflow tự động mở PR trên nhánh có Ruleset cần tránh gắn skip-ci lên nhánh PR và phải gom về một nhánh tích lũy kèm concurrency group để tránh cấp trùng ID tuần tự.

---

## Entry AI-007 — chore(agents): add Claude Code support (CLAUDE.md + PR review skill wrapper) (2026-12-10)
- **Initial state:** Bổ sung hỗ trợ Claude Code cho bộ quy tắc AGENTS.md và skill review PR SSI-10. (PR #41 by @Yii-de).
- **AI action:** Antigravity (Claude Opus 5.5) (`PROMPT-007`).
- **AI output:** File CLAUDE.md import AGENTS.md, wrapper .claude/skills/ssi10-pr-review/SKILL.md trỏ về skill gốc, và ghi chú trong AGENTS.md.
- **Human evaluation:** Chọn cách import và wrapper thay vì sao chép nội dung để tránh hai bản quy tắc lệch nhau theo thời gian.
- **Decision:** **Accepted**
- **Implementation:** `.claude/skills/ssi10-pr-review/SKILL.md`, `AGENTS.md`, `CLAUDE.md` (PR #41, commit `b599eb3`).
- **Verification:** Kiểm tra khối AI-USAGE bằng ai-usage-check.mjs và theo dõi đủ CI checks trên PR.
- **Reflection:** Với nhiều công cụ AI trong một nhóm, nên giữ một nguồn quy tắc duy nhất và chỉ dùng file trỏ cho từng công cụ.

---

## Entry AI-008 — feat(seed): rich historical seed data for dashboard (#16) (2026-12-11)
- **Initial state:** Viết seed dữ liệu lịch sử cho dashboard (đơn, hóa đơn, phiếu bếp, thanh toán, đặt bàn) trong DbSeeder cho issue #16. (PR #46 by @trungdatrung).
- **AI action:** Claude Code (Claude Sonnet 5.5) (`PROMPT-008`).
- **AI output:** Phương thức SeedHistoricalDataAsync cùng các hàm hỗ trợ trong DbSeeder.cs, các truy vấn SQL kiểm tra thời gian, công thức hóa đơn, trùng mã và đối chiếu KPI.
- **Human evaluation:** Đối chiếu API với SQL cho dashboard và drilldown, tính tay 3 hóa đơn, kiểm tra bằng SQL độc lập 40 hóa đơn, thứ tự thời gian, trùng mã, chồng lấn đặt bàn, chạy lại lần hai không thêm bản ghi. Một lệnh kiểm tra drilldown theo món ban đầu bị lỗi dấu nháy PowerShell làm dishId rỗng nên bị loại, đã chạy lại đúng. Ghi lại các phát hiện về múi giờ, cửa sổ 30 ngày và hiệu lực discount.
- **Decision:** **Modified**
- **Implementation:** `backend/src/RestaurantService.Api/Data/DbSeeder.cs` (PR #46, commit `8467d90`).
- **Verification:** dotnet build Release 0 lỗi; chạy API với AUTO_MIGRATE trên PostgreSQL 16 tạm; truy vấn SQL; gọi dashboard và drilldown; chạy lần hai kiểm tra idempotent; git diff chỉ có DbSeeder.cs.
- **Reflection:** Phải xây dựng mốc thời gian ngược từ lúc thanh toán thì mới đảm bảo thứ tự hợp lệ; và cần kiểm tra bằng truy vấn độc lập thay vì tin vào việc đã gọi BillingCalculator.

---

## Entry AI-009 — chore(agents): upgrade Claude Code PR review skill adapter and Bash runbook (2026-12-11)
- **Initial state:** Hoàn thiện skill ssi10-pr-review tương thích song song cho Claude Code (Git Bash, frontmatter allowed-tools, argument routing) và Antigravity (PowerShell) theo kiến trúc Single-Source. (PR #43 by @Yii-de).
- **AI action:** Antigravity (Gemini) (`PROMPT-009`).
- **AI output:** Bản nâng cấp adapter .claude/skills/ssi10-pr-review/SKILL.md (allowed-tools word-boundary, argument-hint, $ARGUMENTS, Bash heredoc rules) và bổ sung lệnh Bash song song vào .agents/skills/ssi10-pr-review/SKILL.md.
- **Human evaluation:** Kiểm tra thực tế cơ chế chạy Git Bash trên Windows của công cụ Bash trong Claude Code để tránh lỗi cú pháp PowerShell here-string, đồng thời giới hạn allowed-tools chỉ ở nhóm lệnh đọc để đảm bảo an toàn trước khi approve hoặc merge.
- **Decision:** **Accepted**
- **Implementation:** `.agents/skills/ssi10-pr-review/SKILL.md`, `.claude/skills/ssi10-pr-review/SKILL.md`, `AGENTS.md` (PR #43, commit `ec3396a`).
- **Verification:** Chạy thử node .github/scripts/ai-usage-check.mjs xác nhận hợp lệ 9 trường AI-USAGE và theo dõi 5 CI checks trên GitHub Actions.
- **Reflection:** Khi dùng chung một canonical skill giữa nhiều AI coding agent trên Windows, cần tách biệt rõ quy tắc nghiệp vụ dùng chung và cú pháp shell đặc thù (PowerShell vs Git Bash) ở tầng adapter.

---

## Entry AI-010 — feat(api): add GlobalExceptionMiddleware and Swagger Bearer auth (#15) (2026-12-11)
- **Initial state:** Xây dựng GlobalExceptionMiddleware chuẩn hóa JSON lỗi HTTP (400/401/403/404/409/500) và cấu hình Swagger Bearer SecurityRequirement trên .NET 10 / Swashbuckle 11. (PR #44 by @Yii-de).
- **AI action:** Antigravity (Gemini) (`PROMPT-010`).
- **AI output:** File GlobalExceptionMiddleware.cs xử lý exception + empty status codes (401/403/404), cấu hình InvalidModelStateResponseFactory và OpenApiSecuritySchemeReference trong Program.cs.
- **Human evaluation:** Khi chạy kiểm thử thực tế ở chế độ Production không bật DB, phát hiện bản nháp đầu tiên ánh xạ InvalidOperationException sang 409 khiến lỗi kết nối EF Core/Npgsql bị trả nhầm 409 thay vì 500; đã chỉnh lại để chỉ ánh xạ DbUpdateConcurrencyException và PostgresException nhóm 23xxx sang 409, còn lỗi kết nối/hệ thống trả đúng 500 với detail=null.
- **Decision:** **Modified**
- **Implementation:** `backend/src/RestaurantService.Api/Middleware/GlobalExceptionMiddleware.cs`, `backend/src/RestaurantService.Api/Program.cs` (PR #44, commit `6703f37`).
- **Verification:** Chạy dotnet build -c Release (0 warning, 0 error), kiểm tra /swagger/v1/swagger.json có global security Bearer, và gọi HTTP kiểm chứng đủ các mã 400, 401, 403 (Cashier), 404, 500 (Production detail=null).
- **Reflection:** Luôn phải chạy thử API ở chế độ Production với tình huống lỗi DB thật để kiểm chứng cách EF Core bọc exception trước khi chốt bảng ánh xạ mã lỗi HTTP.

---

## Entry AI-011 — feat(tables,reservations): complete areas/tables CRUD and reservation lifecycle (#17) (2026-12-11)
- **Initial state:** Hoàn thiện API CRUD DiningAreas/RestaurantTables và vòng đời Reservations (filter, pagination, update, check-in mở Order, cancel, no-show, StatusHistory) cho Issue #17. (PR #45 by @Yii-de).
- **AI action:** Antigravity (Gemini) (`PROMPT-011`).
- **AI output:** Các record DTO mới trong ApiDtos.cs (PagedResultDto, SaveDiningAreaRequest, SaveRestaurantTableRequest, UpdateTableStatusRequest, UpdateReservationRequest, ReservationActionRequest) và toàn bộ endpoint trong TablesController.cs cùng ReservationsController.cs.
- **Human evaluation:** Rà soát phát hiện 2 lỗi tiềm ẩn trước khi commit: (1) truy vấn ngày và StartTime kiểu Unspecified gửi vào cột timestamp with time zone của Npgsql 10 sẽ ném ArgumentException nên đã bổ sung NormalizeUtc; (2) gọi thủ công table.Reservations.Add sau db.Reservations.Add trên List<Reservation> gây nhân đôi phần tử do EF Core relationship fixup nên đã bỏ thao tác thêm trùng và dùng ChangeTracker.DetectChanges().
- **Decision:** **Modified**
- **Implementation:** `backend/src/RestaurantService.Api/Controllers/ReservationsController.cs`, `backend/src/RestaurantService.Api/Controllers/TablesController.cs`, `backend/src/RestaurantService.Api/DTOs/ApiDtos.cs` (PR #45, commit `a113e24`).
- **Verification:** Chạy dotnet build -c Release đạt 0 warning/0 error, khởi chạy API kiểm chứng schema OpenAPI cho toàn bộ route mới và gọi HTTP test xác nhận RBAC 403 (Host/Cashier) cùng validation 400 (Capacity, DurationMinutes).
- **Reflection:** Với Npgsql 10 và EF Core navigation kiểu List<T>, cần luôn chuẩn hóa DateTime sang UTC ở biên API và để ChangeTracker quản lý fixup quan hệ một-nhiều tránh trùng bản ghi trong JSON trả về.

---

## Entry AI-012 — Feat/i18 menu i18 hoan thien api menu crud sort fi (2026-12-11)
- **Initial state:** Hoàn thiện Menu CRUD, sort/filter/pagination và lịch sử giá món cho Issue #18 (PR #47 by @Syo2511).
- **AI action:** GitHub Copilot (`PROMPT-012`).
- **AI output:** Bổ sung endpoint CRUD và cập nhật availability theo role; thêm phân trang, sắp xếp, lịch sử giá; sửa Swagger Bearer security và lỗi lưu giá khi cập nhật món.
- **Human evaluation:** Đã rà soát thay đổi, build Release và kiểm tra Swagger. Kiểm thử local xác nhận giá cũ được đóng hiệu lực, giá mới được lưu và cập nhật CurrentPrice. Kiểm tra API role qua Swagger theo xác nhận của người dùng.
- **Decision:** **Modified**
- **Implementation:** `backend/src/RestaurantService.Api/Controllers/MenuController.cs`, `backend/src/RestaurantService.Api/DTOs/ApiDtos.cs` (PR #47, commit `1bab286`).
- **Verification:** dotnet build backend/RestaurantService.sln -c Release — thành công, 0 lỗi, 2 cảnh báo NU1903. dotnet test backend/RestaurantService.sln -c Release — exit code 0; repository chưa có test project. Kiểm thử API local và Swagger thủ công.
- **Reflection:** Ghi nhận giá mới tường minh trong DbContext giúp EF Core phân biệt đúng INSERT với UPDATE cho lịch sử giá.

---

## Entry AI-013 — feat(reports): filter by area and export report formats (#21) (2026-12-11)
- **Initial state:** Sửa bộ lọc báo cáo và bổ sung export CSV/JSON/XML cho Issue #21 (PR #49 by @Syo2511).
- **AI action:** GitHub Copilot (`PROMPT-013`).
- **AI output:** Bổ sung query lọc paid order lines và endpoint export báo cáo CSV, JSON, XML.
- **Human evaluation:** Rà soát diff, build Release và gọi API local để kiểm tra status, content type, content disposition, định dạng JSON/XML. DB local không có bill đã thanh toán trong khoảng ngày kiểm thử nên chưa đối chiếu dữ liệu có dòng.
- **Decision:** **Modified**
- **Implementation:** `backend/src/RestaurantService.Api/Controllers/ReportsController.cs` (PR #49, commit `26a463b`).
- **Verification:** dotnet build backend/RestaurantService.sln -c Release — thành công, 0 lỗi, 2 cảnh báo NU1903. API smoke test local: dashboard/drilldown và 3 định dạng export; format không hỗ trợ trả 400.
- **Reflection:** Dùng chung query giúp các bộ lọc ngày, khu vực và danh mục nhất quán giữa drilldown và export.

---

## Entry AI-014 — Feat/i20 hoan thien api bills get list de (2026-12-11)
- **Initial state:** Dùng ChatGPT hỗ trợ soạn và tinh chỉnh prompt. Dùng Codex triển khai Issue #20, tạo dữ liệu kiểm thử cô lập, kiểm tra diff và cập nhật bản nháp PR. (PR #50 by @huuhung05).
- **AI action:** ChatGPT / Codex (`PROMPT-014`).
- **AI output:** Codex tạo endpoint và DTO, bổ sung kiểm tra điều kiện mã, sửa refresh để gỡ mã mất điều kiện và tính lại tổng, bảo toàn biên ngày khi truy vấn PostgreSQL, chạy kiểm thử và cập nhật bản nháp PR.
- **Human evaluation:** Chủ nhánh xác nhận claim Issue #20 và chỉ định phạm vi công việc. Kết quả build, HTTP, SQL và kiểm tra diff trong bản nháp do agent thực hiện. Chưa ghi nhận kiểm thử thủ công hoặc phê duyệt kỹ thuật độc lập từ người.
- **Decision:** **Modified**
- **Implementation:** `backend/src/RestaurantService.Api/Controllers/BillsController.cs`, `backend/src/RestaurantService.Api/Controllers/DiscountsController.cs`, `backend/src/RestaurantService.Api/DTOs/ApiDtos.cs` (PR #50, commit `c5feb32`).
- **Verification:** Agent build Release bằng SDK 10.0.405 tại a122927 với 0 lỗi và 1 cảnh báo NU1903. P1 đạt 9/9, P2 đạt 24/24 gồm OpenAPI, luồng thu tiền và reopen đạt 20/20. SQL xác nhận ba mốc StatusHistory, khoản thu Voided và khoản thu Completed theo tổng chuẩn. Tái sử dụng bằng chứng frontend, XML/XSD và hồi quy endpoint từ review trước. GitHub CI và Docker image build còn chờ.
- **Reflection:** Cần kiểm tra điều kiện mã ở cả đường áp mã và đường refresh, đồng thời đối chiếu độ chính xác timestamp của API với độ chính xác lưu trữ của PostgreSQL.

---

## Entry AI-015 — feat(orders,audit): complete POS order workflow and status history API (#19) (2026-12-11)
- **Initial state:** Hoàn thiện API luồng Orders POS (GET list, sửa/xóa dòng Draft, vá OpenTable check-in Reservation và SendToKitchen) cùng API truy vấn StatusHistory cho Issue #19. (PR #48 by @Yii-de).
- **AI action:** Antigravity (Gemini) (`PROMPT-015`).
- **AI output:** Các record UpdateOrderLineRequest và StatusHistoryDto trong ApiDtos.cs, bản nâng cấp đầy đủ OrdersController.cs, và file mới StatusHistoryController.cs có LEFT JOIN Users kèm tùy chọn includeRelated cho Order.
- **Human evaluation:** Đối chiếu chặt chẽ với BillsController.cs (Issue #20 đang làm song song) để giữ phạm vi sửa đúng 3 file không gây xung đột nhánh; kiểm tra thêm các biên nghiệp vụ trên OpenTable (Reservation gán nhầm bàn khác trả 400, Reservation đã hủy hoặc đã gắn Order khác trả 409, bàn Inactive trả 409) và bổ sung ChangedByUserId còn thiếu ở SendToKitchen.
- **Decision:** **Modified**
- **Implementation:** `backend/src/RestaurantService.Api/Controllers/OrdersController.cs`, `backend/src/RestaurantService.Api/Controllers/StatusHistoryController.cs`, `backend/src/RestaurantService.Api/DTOs/ApiDtos.cs` (PR #48, commit `5495e31`).
- **Verification:** Chạy dotnet build -c Release đạt 0 warning/0 error, khởi chạy API kiểm tra schema OpenAPI cho 7 route của Orders và StatusHistory, gọi HTTP kiểm chứng các mã 401, 403 (Cashier/KitchenStaff) và 400 (Quantity <= 0, payload rỗng).
- **Reflection:** Khi thiết kế API truy vấn nhật ký kiểm toán StatusHistory không có khóa ngoại navigation sang Users, việc LEFT JOIN trả kèm tên và vai trò người thao tác ngay ở DTO giúp Frontend hiển thị audit log rõ ràng mà không phải gọi thêm API phụ.

---

## Entry AI-016 — feat(tables): add floor plan and reservations UI (#25) (2026-12-14)
- **Initial state:** Hoàn thiện và kiểm tra giao diện sơ đồ bàn, đặt bàn cho Issue #25. (PR #51 by @Syo2511).
- **AI action:** GitHub Copilot (`PROMPT-016`).
- **AI output:** Hỗ trợ triển khai TablesReservationsPage, các kiểu TypeScript liên quan, và xác minh các luồng đặt chỗ, xung đột và walk-in.
- **Human evaluation:** Đã đối chiếu API contract và role, chạy build, kiểm tra API thực tế và hoàn tất kiểm tra giao diện trên trình duyệt.
- **Decision:** **Modified**
- **Implementation:** `frontend/src/pages/TablesReservationsPage.tsx`, `frontend/src/types/index.ts` (PR #51, commit `9fccd0c`).
- **Verification:** "npm run build — thành công; API health — Healthy; tạo đặt bàn — HTTP 201; đặt chồng lấn — HTTP 409; đặt liền ca — HTTP 201; walk-in trong 90 phút — HTTP 409; các lượt đặt thử đã được hủy; UI đã được kiểm tra trên trình duyệt."
- **Reflection:** Kiểm tra cả API và UI giúp xác nhận luồng đặt bàn hoạt động xuyên suốt với quy tắc backend.

---

## Entry AI-017 — feat(dashboard): build Dashboard & Reports page (#30) (2026-12-14)
- **Initial state:** Xây dựng Màn 6 Dashboard & Reports (KPI, biểu đồ Recharts, bảng tổng hợp, drill-down, xuất báo cáo) cho issue #30. (PR #52 by @trungdatrung).
- **AI action:** Claude Code (Claude Sonnet 5.5) (`PROMPT-017`).
- **AI output:** DashboardReportsPage.tsx (bộ lọc, KPI, BarChart, PieChart, bảng món, DrilldownModal, xuất 3 định dạng) và các kiểu dữ liệu mới trong types/index.ts.
- **Human evaluation:** Đối chiếu từng số liệu hiển thị với SQL và với API (KPI, tổng theo danh mục và món, drilldown cả 8 món, lọc khu vực và danh mục, khoảng ngày sai và rỗng, 3 định dạng xuất). Phát hiện backend gom giờ cao điểm theo UTC nên bù ở frontend, và bộ lọc danh mục không áp dụng cho KPI nên ghi chú trên giao diện. Lần chạy kiểm thử đầu lỗi do script kiểm tra của tôi trả về phần tử DOM, đã sửa và chạy lại. Ảnh chụp lúc biểu đồ còn đang chuyển động bị nhầm là lỗi hiển thị, đã đo lại sau khi hiệu ứng kết thúc.
- **Decision:** **Modified**
- **Implementation:** `frontend/src/pages/DashboardReportsPage.tsx`, `frontend/src/types/index.ts` (PR #52, commit `433d9c9`).
- **Verification:** npx tsc --noEmit và npm run build thành công; chạy API và Vite với PostgreSQL 16 local; 32/32 kiểm tra tự động trên Edge và Brave headless; đối chiếu SQL và API cho KPI, tổng theo danh mục và món, drilldown từng món, lọc khu vực và danh mục, xuất 3 định dạng.
- **Reflection:** Số liệu dashboard chỉ đáng tin khi đối chiếu độc lập với SQL và kiểm tra cả ảnh chụp sau khi hiệu ứng biểu đồ kết thúc.

---

## Entry AI-018 — feat(pos): build Table Ordering (POS) screen (#26) (2026-12-14)
- **Initial state:** Xây dựng Màn 2 Gọi món tại bàn (OrderPosPage) cho issue #26. (PR #53 by @trungdatrung).
- **AI action:** Claude Code (Claude Sonnet 5.5) (`PROMPT-018`).
- **AI output:** OrderPosPage.tsx (chọn bàn, thực đơn có tìm kiếm và lọc, giỏ Draft với số lượng và ghi chú, nhóm đã gửi bếp, Send to Kitchen, Request Bill có xác nhận) và các kiểu dữ liệu mới trong types/index.ts.
- **Human evaluation:** Đọc logic backend và phát hiện hóa đơn tính cả dòng Draft nên chặn Request Bill khi còn Draft; phát hiện Cashier vào được màn hình nhưng API chặn sửa món nên làm chế độ chỉ xem. Kiểm tra 36 tình huống trên trình duyệt, đối chiếu trạng thái thật qua API sau mỗi thao tác. Lần chạy đầu có 8 kiểm tra trượt do script của tôi (trang headless không có focus nên blur không phát onBlur, và innerText bị viết hoa theo CSS), đã chẩn đoán bằng một phép thử riêng rồi sửa script và chạy lại toàn bộ trên DB tạm mới thay vì sửa trang.
- **Decision:** **Modified**
- **Implementation:** `frontend/src/pages/OrderPosPage.tsx`, `frontend/src/types/index.ts` (PR #53, commit `8a4a6dd`).
- **Verification:** npx tsc --noEmit và npm run build thành công; chạy API và Vite với PostgreSQL 16 tạm; 36/36 kiểm tra tự động trên Brave headless với vai trò Waiter và Cashier, đối chiếu qua GET /api/orders/{id}; DB tạm đã xóa, DB dev không bị ghi.
- **Reflection:** Khi kiểm thử giao diện tự động, phải chẩn đoán nguyên nhân thất bại (script hay trang) bằng phép thử riêng trước khi sửa mã của trang.

---

## Entry AI-019 — feat(kds): build Kitchen Display screen (#27) (2026-12-14)
- **Initial state:** Xây dựng Màn 3 Bếp KDS (Kanban 3 cột, tự làm mới 8 giây, phân quyền nút, hủy phiếu có lý do) cho issue #27. (PR #54 by @trungdatrung).
- **AI action:** Claude Code (Claude Sonnet 5.5) (`PROMPT-019`).
- **AI output:** KitchenKdsPage.tsx (polling 8 giây, bảng 3 cột, tab lịch sử, đồng hồ phút, nút theo Role, hộp thoại hủy bắt buộc lý do) và các kiểu dữ liệu Kds mới trong types/index.ts.
- **Human evaluation:** Đối chiếu máy trạng thái và phân quyền của backend với mô tả issue, phát hiện backend rộng hơn issue nên giao diện chọn chặt hơn. Kiểm tra 29 tình huống trên trình duyệt gồm polling tự hiện phiếu mới, thao tác trên dữ liệu đã cũ (409), mất mạng, hủy phiếu với lý do và đối chiếu StatusHistory qua API cho từng thao tác. Phát hiện mã phiếu bếp trùng ở backend khi kiểm thử. Lần chạy đầu lỗi do script kiểm tra của tôi (hàm chờ không bỏ qua lỗi khi phần tử chưa render), đã sửa script và chạy lại toàn bộ trên DB tạm mới thay vì sửa trang.
- **Decision:** **Modified**
- **Implementation:** `frontend/src/pages/KitchenKdsPage.tsx`, `frontend/src/types/index.ts` (PR #54, commit `64af4b4`).
- **Verification:** npx tsc --noEmit và npm run build thành công; chạy API và Vite với PostgreSQL 16 tạm; 29/29 kiểm tra tự động trên Brave headless với bốn vai trò, đối chiếu qua GET /api/kitchen-tickets và GET /api/status-history; DB tạm đã xóa, DB dev không bị ghi. Chưa kiểm chứng phần tạm dừng polling khi tab bị ẩn.
- **Reflection:** Khi giao diện phải khớp phân quyền của API, cần đọc mã phía API để biết chỗ nào rộng hơn đặc tả rồi ghi rõ quyết định thay vì mặc định theo một bên.

---

## Entry AI-020 — feat(billing): màn hình Billing và Cashier (#28) (2026-12-14)
- **Initial state:** Xây dựng Màn 4 Billing và Cashier (danh sách và chi tiết hóa đơn, giảm giá, thanh toán, khóa khi Paid, Authorised Reopen) cho issue #28. (PR #55 by @trungdatrung).
- **AI action:** Claude Code (Claude Sonnet 5.5) (`PROMPT-020`).
- **AI output:** BillingPage.tsx (danh sách bàn chưa có hóa đơn, danh sách hóa đơn có lọc, chi tiết và bảng tách số tiền, giảm giá, thanh toán, khóa khi Paid, hộp thoại Reopen có lý do, thông báo 403) và các kiểu dữ liệu Bill mới trong types/index.ts.
- **Human evaluation:** Đối chiếu phân quyền và hành vi của backend với mô tả issue; phát hiện Reopen không mở lại order và bàn, 403 không có body, nên quyết định không có nút tính lại cho hóa đơn Reopened và tự tạo thông báo 403. Kiểm tra 46 tình huống trên trình duyệt gồm tái hiện đúng BILL-XML-0001 (474.579,00), kiểm tra số tiền nhận, khóa khi Paid, Reopen theo Role, giả lập 403, và đối chiếu trạng thái bàn, order, StatusHistory bằng SQL. Các lần chạy đầu lỗi do script kiểm tra của tôi (chờ nhầm phần tử cũ, truy vấn nhầm bản ghi seed, thời gian chờ ngắn), đã sửa script và chạy lại toàn bộ thay vì sửa trang. Sau lần chạy cuối chỉ sửa một chi tiết hiển thị và chưa chạy lại bộ kiểm tra.
- **Decision:** **Modified**
- **Implementation:** `frontend/src/pages/BillingPage.tsx`, `frontend/src/types/index.ts` (PR #55, commit `4365187`).
- **Verification:** npx tsc --noEmit và npm run build thành công; chạy API và Vite với PostgreSQL 16 tạm; 46/46 kiểm tra tự động trên Brave headless với ba vai trò, đối chiếu bằng SQL; DB tạm đã xóa, DB dev không bị ghi. Chưa chạy lại bộ kiểm tra sau thay đổi hiển thị dấu trừ khi giảm giá bằng 0.
- **Reflection:** Khi backend có hành vi không như mô tả issue (Reopen không mở lại bàn, 403 không body), cần đọc mã phía API trước khi viết giao diện và ghi rõ quyết định trong PR thay vì đoán.

---

## Entry AI-021 — feat(menu,xml): màn hình Quản lý Thực đơn và XML/XSD Exchange (#29) (2026-12-14)
- **Initial state:** Xây dựng Màn 5 Quản lý Thực đơn (CRUD, phân trang, sắp xếp, đổi giá có lịch sử) và Trung tâm XML/XSD Exchange (export, import, bảng lỗi, chứng minh rollback) cho issue #29. (PR #56 by @trungdatrung).
- **AI action:** Claude Code (Claude Sonnet 5.5) (`PROMPT-021`).
- **AI output:** MenuXmlPage.tsx (tab Menu với bộ lọc, sắp xếp, phân trang, hộp thoại thêm/sửa/đổi giá, công tắc hết món; tab XML với export, upload, bảng lỗi Line/Column/Severity/Message, bảng đối chiếu DB trước và sau import) và các kiểu dữ liệu mới trong types/index.ts.
- **Human evaluation:** Đối chiếu phân quyền và hành vi backend với mô tả issue; phát hiện API không có bộ lọc món hết, header Content-Disposition không đọc được khi khác origin, axios biến FormData thành JSON nếu không ghi đè Content-Type, nên chọn giải pháp tương ứng. Tự thêm bảng database check trước và sau import để chứng minh 0 partial update đúng DoD. Kiểm tra 56 tình huống trên trình duyệt gồm ba file XML mẫu, import lặp, XML hỏng, khứ hồi export sang import, đổi giá giữ nguyên dòng order cũ, và phân quyền ba vai trò. Các lần chạy đầu lỗi do script kiểm tra của tôi (bàn không tồn tại, kỳ vọng tổng tiền sai, thời gian chờ ngắn), đã sửa script và chạy lại toàn bộ thay vì sửa trang.
- **Decision:** **Modified**
- **Implementation:** `frontend/src/pages/MenuXmlPage.tsx`, `frontend/src/types/index.ts` (PR #56, commit `e1ead3c`).
- **Verification:** npx tsc --noEmit và npm run build thành công; chạy API và Vite với PostgreSQL 16 tạm; 56/56 kiểm tra tự động trên Brave headless với ba vai trò, đối chiếu bằng API và SQL; DB tạm đã xóa, DB dev không bị ghi.
- **Reflection:** Khi DoD đòi chứng minh một tính chất của backend (rollback không ghi dở), nên cho giao diện tự đối chiếu dữ liệu trước và sau thay vì chỉ tin thông báo của API, và phải tính cả trường hợp dữ liệu đã tồn tại từ trước.

---

## Entry AI-022 — test(qa): add xUnit test suite and Postman/Newman API collection (#31) (2026-12-15)
- **Initial state:** Xây dựng bộ xUnit tests cho BillingCalculator, ReservationRuleValidator, XmlExchange và bộ Postman/Newman E2E API test suite cho Issue #31. (PR #59 by @Yii-de).
- **AI action:** Antigravity (`PROMPT-022`).
- **AI output:** Sinh project RestaurantService.Tests với 35 test cases (BillingCalculatorTests, ReservationRuleValidatorTests, XmlExchangeTests), file SSI10_API_Tests.postman_collection.json gồm 58 requests/82 assertions và báo cáo Postman_Newman_Test_Report.md.
- **Human evaluation:** Kiểm tra target framework phải là net10.0 khớp CI thay vì net11.0 mặc định trên máy local, dùng SQLite in-memory relational connection để test thật BeginTransactionAsync/RollbackAsync của XmlExchangeController, và lọc bỏ hoàn toàn JWT token khỏi báo cáo Newman trước khi commit.
- **Decision:** **Modified**
- **Implementation:** `backend/RestaurantService.sln`, `backend/tests/RestaurantService.Tests/BillingCalculatorTests.cs`, `backend/tests/RestaurantService.Tests/ReservationRuleValidatorTests.cs`, `backend/tests/RestaurantService.Tests/RestaurantService.Tests.csproj`, `backend/tests/RestaurantService.Tests/XmlExchangeTests.cs`, `docs/postman/Postman_Newman_Test_Report.md`, `docs/postman/SSI10_API_Tests.postman_collection.json` (PR #59, commit `d2d3b25`).
- **Verification:** Chạy dotnet build/test Release pass 35/35 tests và chạy npx newman run trên Docker PostgreSQL 16 pass 58/58 requests (82/82 assertions, 0 failed).
- **Reflection:** Dùng SQLite in-memory cho phép kiểm chứng chính xác hành vi rollback transaction của EF Core trong unit test mà không phụ thuộc PostgreSQL bên ngoài khi chạy CI.

---

## Entry AI-023 — chore(deploy): chuẩn bị triển khai Neon + Render + Vercel (#22) (2026-12-15)
- **Initial state:** Chuẩn bị cấu hình và tài liệu triển khai cloud (Neon, Render, Vercel/Cloudflare) cho backend và frontend. (PR #60 by @trungdatrung).
- **AI action:** Claude Code (`PROMPT-023`).
- **AI output:** DeploymentConfig.cs (chuyển URI Postgres, chặn JWT secret mặc định ở production), render.yaml, vercel.json, cập nhật .env.example, docs/DEPLOYMENT.md và mục README.
- **Human evaluation:** Đã build Release, chạy API ở môi trường Production để xác nhận (a) crash với thông báo rõ khi thiếu secret riêng, (b) health 200, đăng nhập 200 và CORS đúng origin khi dùng secret riêng cùng connection string dạng URI trỏ vào DB dev local, (c) origin lạ không nhận header CORS; build frontend với VITE_API_BASE_URL giả và thấy URL trong bundle. Giữ cách chặn khởi động thay vì chỉ cảnh báo vì secret dev là công khai.
- **Decision:** **Modified**
- **Implementation:** `README.md`, `backend/src/RestaurantService.Api/Program.cs`, `backend/src/RestaurantService.Api/Services/DeploymentConfig.cs`, `docs/DEPLOYMENT.md`, `frontend/.env.example`, `frontend/vercel.json`, `render.yaml` (PR #60, commit `860567a`).
- **Verification:** dotnet build Release không lỗi; chạy thử API Production như trên; npm run build qua; vercel.json parse được; DbSeeder idempotent nên AUTO_MIGRATE an toàn khi khởi động lại.
- **Reflection:** Với cấu hình deploy không thể chạy thử trên nhà cung cấp, cần ghi rõ phần nào đã kiểm chứng cục bộ và phần nào chỉ rõ khi deploy thật, thay vì khẳng định chạy được.

---

## Entry AI-024 — feat(ui): thiết kế lại giao diện Warm Soft UI cho frontend (#57) (2026-12-15)
- **Initial state:** Thiết kế lại giao diện frontend theo phong cách Warm Soft UI (design tokens, component dùng chung, 8 màn hình) mà không đổi hành vi. (PR #58 by @trungdatrung).
- **AI action:** Claude Code (`PROMPT-024`).
- **AI output:** Bộ token trong index.css, thư mục components/ui với các primitive, Layout mới, restyle 8 trang, chartColors.ts cho Recharts và các bản sửa nhỏ sau khi test thủ công.
- **Human evaluation:** Đã chạy lại các script UI cũ trên DB scratch (Billing 46/46, Menu & XML 56/56, POS 36/36, KDS 29/29), kiểm tra Dashboard bằng script riêng, kiểm tra menu theo từng role, hamburger, không tràn ngang ở 1440/768/390 px và thao tác thủ công trên Chrome. Phát hiện tương phản muted chưa đạt AA nên chỉnh màu, và sửa dialog Reopen ngắt dòng, toast che header.
- **Decision:** **Modified**
- **Implementation:** `.devcontainer/devcontainer.json`, `.devcontainer/start.sh`, `.gitattributes`, `frontend/index.html`, `frontend/package-lock.json`, `frontend/package.json`, `frontend/src/chartColors.ts`, `frontend/src/components/ConfirmModal.tsx` (+24 files) (PR #58, commit `0164c2a`).
- **Verification:** npx tsc --noEmit và npm run build đều qua; grep không còn slate/amber hay mã hex ngoài index.css và chartColors.ts; các script regression và kiểm thử thủ công nêu trên.
- **Reflection:** Với thay đổi chỉ về giao diện, chạy lại bộ test hành vi cũ sau khi cập nhật selector theo class là cách nhanh nhất để chắc chắn không đổi logic.

---

## Entry AI-025 — docs(deploy): thêm URL triển khai thật vào README (#22) (2026-12-15)
- **Initial state:** Bổ sung URL triển khai thật (frontend, backend, Swagger, health) vào README sau khi deploy lên Vercel và Render. (PR #61 by @trungdatrung).
- **AI action:** Claude Code (`PROMPT-025`).
- **AI output:** Cập nhật mục Triển Khai Cloud trong README với bảng URL và ghi chú về gói Render miễn phí.
- **Human evaluation:** Đối chiếu từng URL với kết quả kiểm tra thật (health, swagger, login, CORS) và phát hiện commit README trước đó bị mất do được đẩy sau khi PR #60 merge nên phải mở PR mới.
- **Decision:** **Accepted**
- **Implementation:** `README.md` (PR #61, commit `3a7eeb4`).
- **Verification:** Gọi trực tiếp /api/health và /swagger trên URL Render, đăng nhập thử trên URL Vercel bằng Chrome; diff chỉ chạm README.md.
- **Reflection:** Nên kiểm tra trạng thái merge của PR trước khi đẩy thêm commit lên nhánh đã mở PR để tránh mất thay đổi.
