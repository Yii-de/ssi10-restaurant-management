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
