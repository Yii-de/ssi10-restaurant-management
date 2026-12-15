# Hướng dẫn triển khai Cloud (Backend + Database + Frontend)

Đề bài yêu cầu cả hai tầng chạy trên dịch vụ cloud và frontend phải gọi API đã deploy (demo `localhost` không được tính).

```
Trình duyệt ──HTTPS──> Frontend tĩnh (Vercel hoặc Cloudflare Pages)
                           │  VITE_API_BASE_URL
                           ▼
                      Backend ASP.NET Core (Render, Docker) ──TLS──> PostgreSQL (Neon)
```

Các file cấu hình đã có sẵn trong repo, không chứa secret:

| File | Vai trò |
|---|---|
| `render.yaml` | Render Blueprint: Web Service Docker, health check `/api/health`, danh sách biến môi trường |
| `backend/Dockerfile` | Build image, lắng nghe cổng 8080 |
| `frontend/vercel.json` | Rewrite SPA về `index.html` (Vercel) |
| `frontend/public/_redirects` | Rewrite SPA (Cloudflare Pages) |
| `frontend/.env.example` | Mẫu `VITE_API_BASE_URL` |
| `.github/workflows/cd.yml` | Gọi Render Deploy Hook sau khi push `main` và smoke test `/api/health` |

## 1. Database — Neon

1. Tạo project PostgreSQL 16 trên Neon, chọn region gần Render (ví dụ Singapore).
2. Lấy connection string ở mục **Connection Details**. Chọn kết nối **direct** (không có `-pooler` trong host), vì migration chạy khi API khởi động.
3. Có thể dán nguyên dạng URI `postgresql://user:pass@host/db?sslmode=require`. API tự chuyển sang dạng Npgsql và bật TLS với host không phải localhost.

## 2. Backend — Render

1. Render → **New → Blueprint** → chọn repo này. Render đọc `render.yaml` và tạo service `ssi10-restaurant-api`.
2. Điền các biến được đánh dấu `sync: false`:

| Biến | Giá trị |
|---|---|
| `ConnectionStrings__DefaultConnection` | Connection string Neon ở bước 1 |
| `Cors__AllowedOrigins__0` | Origin của frontend, ví dụ `https://ssi10.vercel.app` (không có dấu `/` ở cuối) |
| `Jwt__Secret` | Render tự sinh ngẫu nhiên. Không dùng secret mặc định trong repo |

   Các biến còn lại đã có trong `render.yaml`: `PORT=8080`, `ASPNETCORE_ENVIRONMENT=Production`, `AUTO_MIGRATE=true`.
3. Lần khởi động đầu, API chạy `MigrateAsync()` rồi seed dữ liệu demo (idempotent). Xem log để chắc chắn không có lỗi.
4. Kiểm tra `https://<backend>.onrender.com/api/health` trả `200` và `https://<backend>.onrender.com/swagger` mở được.
5. Bật CD tự động: Render → service → **Settings → Deploy Hook**, copy URL. Trong GitHub: **Settings → Secrets and variables → Actions** thêm:
   - `RENDER_DEPLOY_HOOK_URL` = Deploy Hook vừa copy
   - `BACKEND_HEALTH_URL` = `https://<backend>.onrender.com/api/health`

   Khi chưa có secret, `cd.yml` tự bỏ qua và vẫn xanh.

Lưu ý:
- Từ khi có thay đổi này, API từ chối khởi động ngoài môi trường Development nếu `Jwt__Secret` thiếu, ngắn hơn 32 ký tự hoặc trùng secret dev đã public trong repo. Khi thấy service crash ngay lúc boot, hãy xem log để biết thông báo này.
- Gói Render miễn phí tự ngủ sau khoảng 15 phút không có request. Request đầu tiên có thể mất 30–60 giây. Hãy mở `/api/health` trước khi demo hoặc quay video.

## 3. Frontend — Vercel hoặc Cloudflare Pages (chọn một)

Cấu hình chung cho cả hai: **Root Directory** `frontend`, **Build Command** `npm run build`, **Output** `dist`.

- **Biến môi trường bắt buộc:** `VITE_API_BASE_URL=https://<backend>.onrender.com/api`. Biến này được nhúng lúc build. Nếu quên, bản build sẽ gọi `http://localhost:5000/api`. Sau khi đổi giá trị phải deploy lại frontend.
- **Vercel:** Import repo, framework tự nhận Vite, `vercel.json` lo phần rewrite SPA.
- **Cloudflare Pages:** Thêm biến `NODE_VERSION=22`. `_redirects` lo phần rewrite SPA.

Sau khi có URL frontend, quay lại Render và đặt `Cors__AllowedOrigins__0` bằng đúng origin này. Muốn cho thêm origin khác (ví dụ domain tùy chỉnh) thì thêm `Cors__AllowedOrigins__1`. CORS khớp chính xác từng origin, nên URL Preview của từng PR sẽ không gọi được API trừ khi được thêm vào danh sách.

## 4. Kiểm tra sau triển khai

```bash
curl -s https://<backend>.onrender.com/api/health          # 200
curl -s -o /dev/null -w "%{http_code}" https://<backend>.onrender.com/swagger/index.html   # 200
```

1. Mở frontend, F5 trên `/billing` và `/dashboard` không bị 404.
2. Đăng nhập lần lượt 6 tài khoản demo (xem README), mỗi vai trò chỉ thấy đúng màn hình của mình.
3. Trong DevTools → Network, request đi tới `https://<backend>.onrender.com/api/...` và không có lỗi CORS.
4. Chạy luồng end-to-end mà đề yêu cầu làm bằng chứng: thao tác trên frontend → API cloud → DB Neon cập nhật → Dashboard tổng hợp thay đổi → import XML được validate bằng XSD (file mẫu ở `xml-samples/`). Chụp màn hình hoặc quay lại cho báo cáo (Issue #33).

## 5. Khắc phục sự cố

| Triệu chứng | Nguyên nhân thường gặp |
|---|---|
| Service Render crash khi boot với thông báo `Jwt:Secret must be set...` | Thiếu hoặc quá ngắn `Jwt__Secret` |
| `28000`/`SSL` hoặc không kết nối được DB | Thiếu `sslmode=require`, hoặc dán nhầm connection string đã hết hạn |
| Frontend báo `Network Error`, Console có lỗi CORS | `Cors__AllowedOrigins__0` sai, có dấu `/` ở cuối, hoặc dùng `http` thay vì `https` |
| Frontend vẫn gọi `localhost` | Chưa đặt `VITE_API_BASE_URL` lúc build, cần deploy lại |
| Health check của Render thất bại | `PORT` khác 8080, hoặc service đang cold start |
| Seed không chạy | Thiếu `AUTO_MIGRATE=true` |

Bảo mật: không commit connection string hay secret. Chỉ đặt chúng trong dashboard của Render, Vercel hoặc GitHub Secrets. Mật khẩu tài khoản demo là giá trị công khai trong README, nên chỉ phù hợp cho môi trường demo.
