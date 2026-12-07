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
