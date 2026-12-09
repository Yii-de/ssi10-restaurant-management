## Liên kết Issue
Closes #<số-issue>

## Tóm tắt thay đổi
- 

## Checklist tự kiểm tra trước khi Review
- [ ] Đã kéo `main` mới nhất và chạy `dotnet build` / `npm run build` thành công (0 error).
- [ ] Đã kiểm thử thực tế qua Swagger / UI trình duyệt / Unit Test.
- [ ] Không chứa mật khẩu thật, connection string thật, JWT secret hay API key.
- [ ] Nếu thay đổi `BillBatchExchange.xsd`, đã đồng bộ cả `xml-samples/` và `backend/src/RestaurantService.Api/Schemas/`.

---

## Khai báo AI-Usage (Bắt buộc — Không sửa tay thư mục `AI-Usage/`)
> Nếu PR này **không dùng AI**, đổi `used_ai: true` thành `used_ai: false`.
> Nếu **có dùng AI**, điền đầy đủ thông tin bên dưới. Hệ thống sẽ tự kiểm tra hợp lệ và tự động ghi vào `AI-Usage/` khi PR được merge.

<!-- AI-USAGE-START
used_ai: true
ai_tool: <Ví dụ: ChatGPT / Claude / Antigravity / GitHub Copilot>
phase: <Backend API / Frontend / Database / Testing / DevOps / Docs>
purpose: <Mục đích dùng AI trong PR này>
prompt_summary: <Tóm tắt prompt đã hỏi — TUYỆT ĐỐI KHÔNG dán password/API key/connection string>
ai_output: <Tóm tắt kết quả AI sinh ra>
human_evaluation: <Bạn đã kiểm tra gì, phát hiện sai sót/rủi ro gì?>
decision: <Accepted | Modified | Rejected | Learning only>
verification: <Cách kiểm chứng: dotnet build, npm run build, test case...>
reflection: <1 câu bài học rút ra>
AI-USAGE-END -->
