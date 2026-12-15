# Prompt Log & Output Evaluation

> Ghi chép đầy đủ các Prompt trọng tâm theo từng giai đoạn phát triển (Analysis, Database, Backend API, XML/XSD, Frontend, Reports, Testing, Deployment).

## PROMPT-001 (Phase: Requirements Analysis & Work Breakdown)
- **Prompt Summary:** Yêu cầu phân tích kỹ đề tài *SSI-10 Restaurant Ordering and Service Management System* dựa trên file yêu cầu môn học, chỉ ra các điểm còn chung chung và lập kế hoạch chia việc 7 ngày cho nhóm 4 người (2 BE, 2 FE).
- **Output Summary:** Phân tách rõ khung kỹ thuật bắt buộc (10 điểm rubric) và 6 vùng xám nghiệp vụ của SSI-10; thiết kế kiến trúc 3 tầng (React SPA + ASP.NET Core Web API + PostgreSQL) và chia backlog chi tiết từng ngày.
- **Human Evaluation:** Hợp lý, sát thực tế 1 tuần; nhóm chủ động chốt các phương án tối giản rủi ro (polling 8s cho màn Bếp thay vì WebSocket phức tạp khi deploy free cloud).

## PROMPT-002 (Phase: Table & Reservation Time Rules)
- **Prompt Summary:** Thiết kế logic kiểm tra trùng lịch đặt bàn 120 phút và quy tắc chặn mở bàn walk-in trước giờ khách đặt 90 phút.
- **Output Summary:** Sinh lớp `ReservationRuleValidator` và `ReservationsController.CreateReservation`.
- **Human Evaluation:** Đã kiểm tra kỹ điều kiện biên `[Start, End)` và kiểm tra sức chứa bàn `PartySize <= Table.Capacity`.

## PROMPT-003 (Phase: Billing Formula & XSD Atomic Import)
- **Prompt Summary:** Viết schema XSD kiểm tra hóa đơn (`identifiers, quantities, prices, discounts, charges, tax, totals`) và API Import/Export XML không cho phép cập nhật DB một phần khi lỗi.
- **Output Summary:** Sinh `BillBatchExchange.xsd`, `XmlExchangeService.cs`, `BillingCalculator.cs`, và `XmlExchangeController.cs`.
- **Human Evaluation:** Đã kiểm tra tay từng con số trên `sample_valid_bills.xml` và xác nhận cơ chế `BeginTransactionAsync` + `RollbackAsync` khi hóa đơn thứ 2 trong lô bị sai lệch tổng tiền.

## PROMPT-004 (Phase: Frontend — PR #34)
- **Prompt Summary:** Yêu cầu khảo sát repo theo CONTRIBUTING, chọn issue ready phù hợp, lập kế hoạch rồi triển khai #24 và dùng subagent review code.
- **Output Summary:** Code cho routeAccess, RoleRoute, ForbiddenPage, interceptor 401, getApiErrorMessage, Toast, ConfirmModal, LoadingSpinner, formatVnd; một subagent reviewer đọc diff và đưa ra 4 góp ý nhỏ.
- **Human Evaluation:** Đã đối chiếu ma trận role mới với bản cũ trong Layout, kiểm thử trên trình duyệt (403, 401 thường, 401 của login, trích message lỗi). Reviewer chỉ ra thiếu focus cho modal, aria-live thừa trong Toast, chuỗi key lặp trong AuthContext và LoginPage chưa dùng helper lỗi; đã sửa cả 4. Phát hiện thêm trường hợp 401 của login không được redirect. (*Decision: Modified*)

## PROMPT-005 (Phase: Database — PR #35)
- **Prompt Summary:** Yêu cầu nhận issue 14, phân tích code, sinh migration, đổi sang MigrateAsync, kiểm thử trên PostgreSQL local và mở PR theo quy trình CONTRIBUTING.
- **Output Summary:** Lệnh dotnet ef sinh migration và snapshot, thay đổi một dòng trong Program.cs, ghi chú hướng dẫn trong README và CONTRIBUTING, các lệnh kiểm tra schema trong PostgreSQL.
- **Human Evaluation:** Đối chiếu 15 bảng, 14 khóa ngoại và các index với model; chạy trên DB trống và chạy lại lần hai; kiểm tra has-pending-model-changes. Tái hiện lỗi 42P07 trên DB cũ tạo bằng EnsureCreated và ghi vào tài liệu. Một lần mô phỏng DB cũ ban đầu sai do thao tác dọn DB bị chồng lệnh, đã phát hiện qua log và làm lại đúng. (*Decision: Accepted*)

## PROMPT-006 (Phase: DevOps & Tooling — PR #38)
- **Prompt Summary:** Phân tích nguyên nhân xung đột giữa PR 36 và PR 37 khi merge song song, đề xuất cải tiến CI workflow ai-usage-sync và tạo bộ AI skill hỗ trợ review PR theo chuẩn SSI-10.
- **Output Summary:** Bản cập nhật ai-usage-sync.yml có concurrency và nhánh tích lũy docs/ai-usage-sync, chuẩn hóa MERGE_DATE trong ai-usage-sync.mjs, cùng file .agents/skills/ssi10-pr-review/SKILL.md và AGENTS.md.
- **Human Evaluation:** Đối chiếu trực tiếp với cấu hình Ruleset Protect main (SSI-10), kiểm tra lại công thức thuế VAT trên (TaxableBase + ServiceCharge) trong BillingCalculator.cs và khung giờ nửa mở trong ReservationRuleValidator.cs, bổ sung thêm git rebase --abort để tránh kẹt trạng thái rebase khi fallback. (*Decision: Modified*)

## PROMPT-007 (Phase: DevOps & Tooling — PR #41)
- **Prompt Summary:** Yêu cầu làm cho Claude Code cũng nhận được AGENTS.md và skill review PR như Antigravity.
- **Output Summary:** File CLAUDE.md import AGENTS.md, wrapper .claude/skills/ssi10-pr-review/SKILL.md trỏ về skill gốc, và ghi chú trong AGENTS.md.
- **Human Evaluation:** Chọn cách import và wrapper thay vì sao chép nội dung để tránh hai bản quy tắc lệch nhau theo thời gian. (*Decision: Accepted*)

## PROMPT-008 (Phase: Database — PR #46)
- **Prompt Summary:** Yêu cầu đọc controller và công thức hóa đơn, thiết kế cơ cấu dữ liệu, viết seeder idempotent dùng BillingCalculator, rồi kiểm chứng bằng DB tạm, API và SQL.
- **Output Summary:** Phương thức SeedHistoricalDataAsync cùng các hàm hỗ trợ trong DbSeeder.cs, các truy vấn SQL kiểm tra thời gian, công thức hóa đơn, trùng mã và đối chiếu KPI.
- **Human Evaluation:** Đối chiếu API với SQL cho dashboard và drilldown, tính tay 3 hóa đơn, kiểm tra bằng SQL độc lập 40 hóa đơn, thứ tự thời gian, trùng mã, chồng lấn đặt bàn, chạy lại lần hai không thêm bản ghi. Một lệnh kiểm tra drilldown theo món ban đầu bị lỗi dấu nháy PowerShell làm dishId rỗng nên bị loại, đã chạy lại đúng. Ghi lại các phát hiện về múi giờ, cửa sổ 30 ngày và hiệu lực discount. (*Decision: Modified*)

## PROMPT-009 (Phase: DevOps & Tooling — PR #43)
- **Prompt Summary:** Yêu cầu rà soát và hoàn thiện skill trong .claude/skills dựa trên .agents/skills để chạy chuẩn trên Claude Code mà không nhân bản logic nghiệp vụ SSI-10.
- **Output Summary:** Bản nâng cấp adapter .claude/skills/ssi10-pr-review/SKILL.md (allowed-tools word-boundary, argument-hint, $ARGUMENTS, Bash heredoc rules) và bổ sung lệnh Bash song song vào .agents/skills/ssi10-pr-review/SKILL.md.
- **Human Evaluation:** Kiểm tra thực tế cơ chế chạy Git Bash trên Windows của công cụ Bash trong Claude Code để tránh lỗi cú pháp PowerShell here-string, đồng thời giới hạn allowed-tools chỉ ở nhóm lệnh đọc để đảm bảo an toàn trước khi approve hoặc merge. (*Decision: Accepted*)

## PROMPT-010 (Phase: Backend API — PR #44)
- **Prompt Summary:** Yêu cầu hoàn thành Issue #15 gồm tạo GlobalExceptionMiddleware trả { statusCode, message, detail, traceId } không lộ stack trace ở Production, bổ sung AddSecurityRequirement cho Swagger JWT và kiểm thử với vai trò Cashier và RestaurantManager.
- **Output Summary:** File GlobalExceptionMiddleware.cs xử lý exception + empty status codes (401/403/404), cấu hình InvalidModelStateResponseFactory và OpenApiSecuritySchemeReference trong Program.cs.
- **Human Evaluation:** Khi chạy kiểm thử thực tế ở chế độ Production không bật DB, phát hiện bản nháp đầu tiên ánh xạ InvalidOperationException sang 409 khiến lỗi kết nối EF Core/Npgsql bị trả nhầm 409 thay vì 500; đã chỉnh lại để chỉ ánh xạ DbUpdateConcurrencyException và PostgresException nhóm 23xxx sang 409, còn lỗi kết nối/hệ thống trả đúng 500 với detail=null. (*Decision: Modified*)

## PROMPT-011 (Phase: Backend API — PR #45)
- **Prompt Summary:** Yêu cầu nhận và hoàn thành Issue #17 theo đúng đặc tả SSI-10 gồm CRUD khu vực/bàn ăn (kiểm tra trùng Code 409, RBAC Manager/Admin), lọc & phân trang đặt bàn, và các endpoint check-in/cancel/no-show có ghi StatusHistory.
- **Output Summary:** Các record DTO mới trong ApiDtos.cs (PagedResultDto, SaveDiningAreaRequest, SaveRestaurantTableRequest, UpdateTableStatusRequest, UpdateReservationRequest, ReservationActionRequest) và toàn bộ endpoint trong TablesController.cs cùng ReservationsController.cs.
- **Human Evaluation:** Rà soát phát hiện 2 lỗi tiềm ẩn trước khi commit: (1) truy vấn ngày và StartTime kiểu Unspecified gửi vào cột timestamp with time zone của Npgsql 10 sẽ ném ArgumentException nên đã bổ sung NormalizeUtc; (2) gọi thủ công table.Reservations.Add sau db.Reservations.Add trên List<Reservation> gây nhân đôi phần tử do EF Core relationship fixup nên đã bỏ thao tác thêm trùng và dùng ChangeTracker.DetectChanges(). (*Decision: Modified*)

## PROMPT-012 (Phase: Backend API — PR #47)
- **Prompt Summary:** Triển khai và kiểm tra API quản lý danh mục, món ăn, phân trang, sắp xếp, lịch sử giá và xác thực Bearer trên Swagger.
- **Output Summary:** Bổ sung endpoint CRUD và cập nhật availability theo role; thêm phân trang, sắp xếp, lịch sử giá; sửa Swagger Bearer security và lỗi lưu giá khi cập nhật món.
- **Human Evaluation:** Đã rà soát thay đổi, build Release và kiểm tra Swagger. Kiểm thử local xác nhận giá cũ được đóng hiệu lực, giá mới được lưu và cập nhật CurrentPrice. Kiểm tra API role qua Swagger theo xác nhận của người dùng. (*Decision: Modified*)

## PROMPT-013 (Phase: Backend API — PR #49)
- **Prompt Summary:** Dùng chung bộ lọc khu vực/danh mục cho báo cáo dashboard và drilldown; thêm endpoint export các định dạng.
- **Output Summary:** Bổ sung query lọc paid order lines và endpoint export báo cáo CSV, JSON, XML.
- **Human Evaluation:** Rà soát diff, build Release và gọi API local để kiểm tra status, content type, content disposition, định dạng JSON/XML. DB local không có bill đã thanh toán trong khoảng ngày kiểm thử nên chưa đối chiếu dữ liệu có dòng. (*Decision: Modified*)

## PROMPT-014 (Phase: Backend API / Testing / PR review preparation — PR #50)
- **Prompt Summary:** Chia công việc theo endpoint, kiểm chứng luồng thu tiền và reopen, tái hiện và sửa P1 kiểm tra mã khi refresh cùng P2 độ chính xác lọc ngày, rồi rà lại Definition of Done trên HEAD.
- **Output Summary:** Codex tạo endpoint và DTO, bổ sung kiểm tra điều kiện mã, sửa refresh để gỡ mã mất điều kiện và tính lại tổng, bảo toàn biên ngày khi truy vấn PostgreSQL, chạy kiểm thử và cập nhật bản nháp PR.
- **Human Evaluation:** Chủ nhánh xác nhận claim Issue #20 và chỉ định phạm vi công việc. Kết quả build, HTTP, SQL và kiểm tra diff trong bản nháp do agent thực hiện. Chưa ghi nhận kiểm thử thủ công hoặc phê duyệt kỹ thuật độc lập từ người. (*Decision: Modified*)

## PROMPT-015 (Phase: Backend API — PR #48)
- **Prompt Summary:** Yêu cầu nhận và triển khai Issue #19 gồm GET /api/orders lọc theo status/tableId, PATCH/DELETE dòng món Draft, vá OpenTable kiểm tra ReservationId + chuyển CheckedIn, vá SendToKitchen kiểm tra Order.Status == Open, và tạo GET /api/status-history.
- **Output Summary:** Các record UpdateOrderLineRequest và StatusHistoryDto trong ApiDtos.cs, bản nâng cấp đầy đủ OrdersController.cs, và file mới StatusHistoryController.cs có LEFT JOIN Users kèm tùy chọn includeRelated cho Order.
- **Human Evaluation:** Đối chiếu chặt chẽ với BillsController.cs (Issue #20 đang làm song song) để giữ phạm vi sửa đúng 3 file không gây xung đột nhánh; kiểm tra thêm các biên nghiệp vụ trên OpenTable (Reservation gán nhầm bàn khác trả 400, Reservation đã hủy hoặc đã gắn Order khác trả 409, bàn Inactive trả 409) và bổ sung ChangedByUserId còn thiếu ở SendToKitchen. (*Decision: Modified*)

## PROMPT-016 (Phase: Frontend / Testing — PR #51)
- **Prompt Summary:** Triển khai màn hình bàn và đặt chỗ, bao gồm form đặt 120 phút, danh sách và thao tác đặt chỗ, walk-in, phân quyền UI và kiểu TypeScript dùng chung.
- **Output Summary:** Hỗ trợ triển khai TablesReservationsPage, các kiểu TypeScript liên quan, và xác minh các luồng đặt chỗ, xung đột và walk-in.
- **Human Evaluation:** Đã đối chiếu API contract và role, chạy build, kiểm tra API thực tế và hoàn tất kiểm tra giao diện trên trình duyệt. (*Decision: Modified*)

## PROMPT-017 (Phase: Frontend — PR #52)
- **Prompt Summary:** Yêu cầu đọc ReportsController và các kiểu dữ liệu, viết trang React dùng apiClient, Recharts và các component dùng chung có sẵn, rồi kiểm chứng trên trình duyệt thật với dữ liệu seed.
- **Output Summary:** DashboardReportsPage.tsx (bộ lọc, KPI, BarChart, PieChart, bảng món, DrilldownModal, xuất 3 định dạng) và các kiểu dữ liệu mới trong types/index.ts.
- **Human Evaluation:** Đối chiếu từng số liệu hiển thị với SQL và với API (KPI, tổng theo danh mục và món, drilldown cả 8 món, lọc khu vực và danh mục, khoảng ngày sai và rỗng, 3 định dạng xuất). Phát hiện backend gom giờ cao điểm theo UTC nên bù ở frontend, và bộ lọc danh mục không áp dụng cho KPI nên ghi chú trên giao diện. Lần chạy kiểm thử đầu lỗi do script kiểm tra của tôi trả về phần tử DOM, đã sửa và chạy lại. Ảnh chụp lúc biểu đồ còn đang chuyển động bị nhầm là lỗi hiển thị, đã đo lại sau khi hiệu ứng kết thúc. (*Decision: Modified*)

## PROMPT-018 (Phase: Frontend — PR #53)
- **Prompt Summary:** Yêu cầu đọc OrdersController, BillsController và các kiểu dữ liệu, viết trang React dùng apiClient và các component dùng chung có sẵn, rồi kiểm chứng trên trình duyệt thật với API và PostgreSQL tạm.
- **Output Summary:** OrderPosPage.tsx (chọn bàn, thực đơn có tìm kiếm và lọc, giỏ Draft với số lượng và ghi chú, nhóm đã gửi bếp, Send to Kitchen, Request Bill có xác nhận) và các kiểu dữ liệu mới trong types/index.ts.
- **Human Evaluation:** Đọc logic backend và phát hiện hóa đơn tính cả dòng Draft nên chặn Request Bill khi còn Draft; phát hiện Cashier vào được màn hình nhưng API chặn sửa món nên làm chế độ chỉ xem. Kiểm tra 36 tình huống trên trình duyệt, đối chiếu trạng thái thật qua API sau mỗi thao tác. Lần chạy đầu có 8 kiểm tra trượt do script của tôi (trang headless không có focus nên blur không phát onBlur, và innerText bị viết hoa theo CSS), đã chẩn đoán bằng một phép thử riêng rồi sửa script và chạy lại toàn bộ trên DB tạm mới thay vì sửa trang. (*Decision: Modified*)

## PROMPT-019 (Phase: Frontend — PR #54)
- **Prompt Summary:** Yêu cầu đọc KitchenTicketsController và máy trạng thái, viết trang React dùng apiClient và các component dùng chung có sẵn, rồi kiểm chứng trên trình duyệt thật với API và PostgreSQL tạm.
- **Output Summary:** KitchenKdsPage.tsx (polling 8 giây, bảng 3 cột, tab lịch sử, đồng hồ phút, nút theo Role, hộp thoại hủy bắt buộc lý do) và các kiểu dữ liệu Kds mới trong types/index.ts.
- **Human Evaluation:** Đối chiếu máy trạng thái và phân quyền của backend với mô tả issue, phát hiện backend rộng hơn issue nên giao diện chọn chặt hơn. Kiểm tra 29 tình huống trên trình duyệt gồm polling tự hiện phiếu mới, thao tác trên dữ liệu đã cũ (409), mất mạng, hủy phiếu với lý do và đối chiếu StatusHistory qua API cho từng thao tác. Phát hiện mã phiếu bếp trùng ở backend khi kiểm thử. Lần chạy đầu lỗi do script kiểm tra của tôi (hàm chờ không bỏ qua lỗi khi phần tử chưa render), đã sửa script và chạy lại toàn bộ trên DB tạm mới thay vì sửa trang. (*Decision: Modified*)

## PROMPT-020 (Phase: Frontend — PR #55)
- **Prompt Summary:** Yêu cầu đọc BillsController, DiscountsController, BillingCalculator và mẫu BILL-XML-0001, viết trang React dùng apiClient và các component dùng chung có sẵn, rồi kiểm chứng trên trình duyệt thật với API và PostgreSQL tạm.
- **Output Summary:** BillingPage.tsx (danh sách bàn chưa có hóa đơn, danh sách hóa đơn có lọc, chi tiết và bảng tách số tiền, giảm giá, thanh toán, khóa khi Paid, hộp thoại Reopen có lý do, thông báo 403) và các kiểu dữ liệu Bill mới trong types/index.ts.
- **Human Evaluation:** Đối chiếu phân quyền và hành vi của backend với mô tả issue; phát hiện Reopen không mở lại order và bàn, 403 không có body, nên quyết định không có nút tính lại cho hóa đơn Reopened và tự tạo thông báo 403. Kiểm tra 46 tình huống trên trình duyệt gồm tái hiện đúng BILL-XML-0001 (474.579,00), kiểm tra số tiền nhận, khóa khi Paid, Reopen theo Role, giả lập 403, và đối chiếu trạng thái bàn, order, StatusHistory bằng SQL. Các lần chạy đầu lỗi do script kiểm tra của tôi (chờ nhầm phần tử cũ, truy vấn nhầm bản ghi seed, thời gian chờ ngắn), đã sửa script và chạy lại toàn bộ thay vì sửa trang. Sau lần chạy cuối chỉ sửa một chi tiết hiển thị và chưa chạy lại bộ kiểm tra. (*Decision: Modified*)

## PROMPT-021 (Phase: Frontend — PR #56)
- **Prompt Summary:** Yêu cầu đọc MenuController, XmlExchangeController, XmlExchangeService, XSD và ba file XML mẫu, viết trang React dùng apiClient và các component dùng chung có sẵn, rồi kiểm chứng trên trình duyệt thật với API và PostgreSQL tạm.
- **Output Summary:** MenuXmlPage.tsx (tab Menu với bộ lọc, sắp xếp, phân trang, hộp thoại thêm/sửa/đổi giá, công tắc hết món; tab XML với export, upload, bảng lỗi Line/Column/Severity/Message, bảng đối chiếu DB trước và sau import) và các kiểu dữ liệu mới trong types/index.ts.
- **Human Evaluation:** Đối chiếu phân quyền và hành vi backend với mô tả issue; phát hiện API không có bộ lọc món hết, header Content-Disposition không đọc được khi khác origin, axios biến FormData thành JSON nếu không ghi đè Content-Type, nên chọn giải pháp tương ứng. Tự thêm bảng database check trước và sau import để chứng minh 0 partial update đúng DoD. Kiểm tra 56 tình huống trên trình duyệt gồm ba file XML mẫu, import lặp, XML hỏng, khứ hồi export sang import, đổi giá giữ nguyên dòng order cũ, và phân quyền ba vai trò. Các lần chạy đầu lỗi do script kiểm tra của tôi (bàn không tồn tại, kỳ vọng tổng tiền sai, thời gian chờ ngắn), đã sửa script và chạy lại toàn bộ thay vì sửa trang. (*Decision: Modified*)

## PROMPT-022 (Phase: Testing — PR #59)
- **Prompt Summary:** Yêu cầu đọc codebase Backend/XML hiện có để viết unit test xUnit (.NET 10) kiểm chứng công thức hóa đơn BILL-XML-0001, 5 ca biên thời gian đặt bàn 120p + walk-in 90p, XSD validation + rollback 3 mẫu XML, và xuất Postman Collection kèm báo cáo chạy Newman thực tế.
- **Output Summary:** Sinh project RestaurantService.Tests với 35 test cases (BillingCalculatorTests, ReservationRuleValidatorTests, XmlExchangeTests), file SSI10_API_Tests.postman_collection.json gồm 58 requests/82 assertions và báo cáo Postman_Newman_Test_Report.md.
- **Human Evaluation:** Kiểm tra target framework phải là net10.0 khớp CI thay vì net11.0 mặc định trên máy local, dùng SQLite in-memory relational connection để test thật BeginTransactionAsync/RollbackAsync của XmlExchangeController, và lọc bỏ hoàn toàn JWT token khỏi báo cáo Newman trước khi commit. (*Decision: Modified*)

## PROMPT-023 (Phase: DevOps — PR #60)
- **Prompt Summary:** Yêu cầu làm phần chuẩn bị deploy sau khi kiểm tra repo theo đề bài lớn: cấu hình Render, SPA fallback, CORS, biến môi trường và hướng dẫn, không tạo tài khoản hay secret.
- **Output Summary:** DeploymentConfig.cs (chuyển URI Postgres, chặn JWT secret mặc định ở production), render.yaml, vercel.json, cập nhật .env.example, docs/DEPLOYMENT.md và mục README.
- **Human Evaluation:** Đã build Release, chạy API ở môi trường Production để xác nhận (a) crash với thông báo rõ khi thiếu secret riêng, (b) health 200, đăng nhập 200 và CORS đúng origin khi dùng secret riêng cùng connection string dạng URI trỏ vào DB dev local, (c) origin lạ không nhận header CORS; build frontend với VITE_API_BASE_URL giả và thấy URL trong bundle. Giữ cách chặn khởi động thay vì chỉ cảnh báo vì secret dev là công khai. (*Decision: Modified*)

## PROMPT-024 (Phase: Frontend — PR #58)
- **Prompt Summary:** Yêu cầu restyle toàn bộ frontend sang Warm Soft UI theo đặc tả (token màu/bóng/bo góc, font Plus Jakarta Sans, header sticky, hamburger, từng màn hình), giữ nguyên API, RBAC, backend và xsd; không thêm tính năng khách hàng hay branding khác.
- **Output Summary:** Bộ token trong index.css, thư mục components/ui với các primitive, Layout mới, restyle 8 trang, chartColors.ts cho Recharts và các bản sửa nhỏ sau khi test thủ công.
- **Human Evaluation:** Đã chạy lại các script UI cũ trên DB scratch (Billing 46/46, Menu & XML 56/56, POS 36/36, KDS 29/29), kiểm tra Dashboard bằng script riêng, kiểm tra menu theo từng role, hamburger, không tràn ngang ở 1440/768/390 px và thao tác thủ công trên Chrome. Phát hiện tương phản muted chưa đạt AA nên chỉnh màu, và sửa dialog Reopen ngắt dòng, toast che header. (*Decision: Modified*)

## PROMPT-025 (Phase: Docs — PR #61)
- **Prompt Summary:** Yêu cầu mở PR thêm URL triển khai vào README sau khi deploy xong và kiểm tra CORS, đăng nhập từ giao diện.
- **Output Summary:** Cập nhật mục Triển Khai Cloud trong README với bảng URL và ghi chú về gói Render miễn phí.
- **Human Evaluation:** Đối chiếu từng URL với kết quả kiểm tra thật (health, swagger, login, CORS) và phát hiện commit README trước đó bị mất do được đẩy sau khi PR #60 merge nên phải mở PR mới. (*Decision: Accepted*)
