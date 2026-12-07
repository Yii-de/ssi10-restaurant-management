# Three Modified / Rejected AI Suggestions & Manual Verification Record (SSI-10)

> Đáp ứng yêu cầu bắt buộc Mục III (*"at least three cases where an AI suggestion was modified or rejected"*) và yêu cầu riêng của **SSI-10** (*"verify one bill and time rule"*).

---

## Case 1 (Modified): Quy tắc biên thời gian Đặt bàn & Mở bàn Walk-in (*Manual Verification of Time Rule*)
- **Gợi ý ban đầu thường gặp của AI:** Kiểm tra trùng giờ bằng `newStart <= existingEnd && newEnd >= existingStart` trên toàn bộ danh sách `Reservations` của bàn.
- **Vấn đề nhóm phát hiện:**
  1. Dùng `<=` và `>=` làm 2 ca nối tiếp nhau (Ca 1: `18:00–20:00`, Ca 2: `20:00–22:00`) bị báo trùng tại đúng điểm `20:00`.
  2. Không lọc bỏ các đơn có trạng thái `Cancelled` hoặc `NoShow` khiến bàn bị khóa ảo dù khách cũ đã hủy.
- **Quyết định chỉnh sửa (`ReservationRuleValidator.cs`):** Chuyển sang khoảng nửa mở `[StartTime, EndTime)` với biểu thức `newStart < existing.EndTime && newEnd > existing.StartTime` và chỉ xét `Status IN (Pending, Confirmed, CheckedIn)`.
- **Bảng kiểm chứng tay (Manual Time Rule Verification):**
  - Giả sử Bàn `T-M02` đã có đơn `RES-01` (`Confirmed`) từ **18:00** đến **20:00**:
    - Thử đặt `17:00 – 18:00`: `17:00 < 20:00` (True) VÀ `18:00 > 18:00` (**False**) $\Rightarrow$ **Hợp lệ (Cho phép)**.
    - Thử đặt `20:00 – 22:00`: `20:00 < 20:00` (**False**) VÀ `22:00 > 18:00` (True) $\Rightarrow$ **Hợp lệ (Cho phép)**.
    - Thử đặt `19:30 – 21:30`: `19:30 < 20:00` (True) VÀ `21:30 > 18:00` (True) $\Rightarrow$ **Xung đột `409 Conflict` (Chặn đúng)**.
    - Khách Walk-in đến lúc `16:45` (cách giờ đặt 75 phút $\le 90$ phút): `16:45 < 20:00` VÀ `18:00 <= 18:15` $\Rightarrow$ **Chặn mở bàn Walk-in `409 Conflict` (Chặn đúng)**.

---

## Case 2 (Modified): Công thức tính Thuế/Phí sau Giảm giá & Độ chính xác `decimal` (*Manual Verification of Bill*)
- **Gợi ý ban đầu thường gặp của AI:** Tính `ServiceCharge = SubTotal * 0.05` trên tổng tiền gốc trước khi trừ khuyến mãi, hoặc dùng kiểu `double` ở tầng tính toán/báo cáo.
- **Vấn đề nhóm phát hiện:** Tính phí dịch vụ và thuế VAT trên cả phần tiền đã giảm giá gây thiệt cho khách và không nhất quán khi áp dụng mã giảm giá lớn; kiểu `double` dễ sinh sai số nhị phân (ví dụ `.000000001`) làm trượt bước đối chiếu tổng tiền khi Import XML.
- **Quyết định chỉnh sửa (`BillingCalculator.cs`):** Chuẩn hóa toàn bộ bằng `decimal` với `MidpointRounding.AwayFromZero` tới 2 chữ số thập phân theo trình tự `TaxableBase = SubTotal - DiscountAmount`.
- **Bảng kiểm chứng tay Hóa đơn `BILL-XML-0001`:**
  - Món 1: `DISH-001` $\times 2 \times 65,000.00 = 130,000.00$
  - Món 2: `DISH-003` $\times 1 \times 245,000.00 = 245,000.00$
  - Món 3: `DISH-006` $\times 2 \times 45,000.00 = 90,000.00$
  - **`SubTotal`** $= 130,000 + 245,000 + 90,000 = \mathbf{465,000.00}$
  - **`DiscountAmount`** (Mã `WELCOME10` giảm 10%) $= 465,000.00 \times 10\% = \mathbf{46,500.00}$
  - **`TaxableBase`** $= 465,000.00 - 46,500.00 = \mathbf{418,500.00}$
  - **`ServiceCharge` (5%)** $= 418,500.00 \times 5\% = \mathbf{20,925.00}$
  - **`TaxAmount` (VAT 8%)** $= (418,500.00 + 20,925.00) \times 8\% = 439,425.00 \times 8\% = \mathbf{35,154.00}$
  - **`GrandTotal`** $= 418,500.00 + 20,925.00 + 35,154.00 = \mathbf{474,579.00\text{ VND}}$ (Khớp 100% với Backend API & `sample_valid_bills.xml`).

---

## Case 3 (Rejected & Replaced): Bác bỏ cách lưu từng bản ghi khi Import XML không bọc Transaction
- **Gợi ý ban đầu thường gặp của AI:** Duyệt vòng lặp `foreach` qua từng thẻ `<Bill>` trong file XML và gọi `await db.SaveChangesAsync()` cho từng hóa đơn.
- **Vấn đề nhóm phát hiện:** Vi phạm trực tiếp yêu cầu Mục II (*"reject invalid XML without partial updates"*). Nếu hóa đơn 1 đúng và hóa đơn 2 sai tổng tiền, hóa đơn 1 vẫn bị ghi vĩnh viễn vào DB.
- **Quyết định bác bỏ & thay thế (`XmlExchangeController.cs`):**
  1. Bước 1: Chạy `XmlSchemaSet` kiểm tra toàn bộ tài liệu XML với `BillBatchExchange.xsd` trước khi mở kết nối ghi DB.
  2. Bước 2: Mở `await db.Database.BeginTransactionAsync()`, kiểm tra toàn bộ quy tắc nghiệp vụ (trùng mã Bill, tồn tại Bàn/Món, khớp công thức tiền). Nếu có bất kỳ lỗi nào ở Bill bất kỳ $\Rightarrow$ `RollbackAsync()` ngay lập tức và trả `400 Bad Request` kèm chi tiết lỗi.
