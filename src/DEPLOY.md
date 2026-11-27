# ASA Grand Hotel PMS — Hướng dẫn Triển khai Production (Phase 4)

## 1. Kiến trúc triển khai Docker

File [`docker-compose.prod.yml`](docker-compose.prod.yml) khởi tạo toàn bộ 6 thành phần trong mạng nội bộ `asa-net`:

1. **`sqlserver`** (`mcr.microsoft.com/mssql/server:2022-latest`) — lưu trữ bền vững tại volume `asa_sqlserver_data`.
2. **`rabbitmq`** (`rabbitmq:3.13-management-alpine`) — message broker giữa FoodOrder POS và Hotel Service, hỗ trợ Dead-Letter Queue (`asa_pms.pos.dlx` → `pos_room_charges_dlq`).
3. **`hotel-api`** — tự động chạy EF Core Migration và khởi tạo Admin Production khi khởi động, expose `/health` kiểm tra kết nối SQL Server.
4. **`foodorder-api`** — tự động chạy Migration POS và seed thực đơn mẫu nếu trống, expose `/health` kiểm tra SQL Server.
5. **`api-gateway`** — YARP Reverse Proxy, Rate Limiting, Forwarded Headers và CORS cấu hình động qua `Cors__AllowedOriginsCsv`.
6. **`webclient`** — Nginx phục vụ bản build Vite SPA (`/index.html` fallback) và proxy `/api/` trực tiếp vào `http://api-gateway:8080/api/`.

---

## 2. Các bước chạy lần đầu

```bash
# Bước 1: Tạo file biến môi trường thực tế từ template
cp .env.example .env

# Bước 2: Chỉnh sửa mật khẩu SA, RabbitMQ, JWT_SECRET_KEY (>= 32 ký tự), SEED_ADMIN_PASSWORD (>= 8 ký tự)
# và CORS_ALLOWED_ORIGINS_CSV (VD: https://asagrand.vn,http://localhost)

# Bước 3: Build image và khởi chạy toàn bộ cụm container
docker compose -f docker-compose.prod.yml up -d --build
```

---

## 3. Kiểm tra tình trạng cụm dịch vụ

```bash
# Xem trạng thái container & healthcheck
docker compose -f docker-compose.prod.yml ps

# Kiểm tra Health Endpoint trực tiếp
curl http://localhost:${GATEWAY_PORT:-5000}/health
curl http://localhost:${WEB_PORT:-80}/api/rooms/public
```

- Giao diện khách hàng & nhân viên: `http://localhost` (hoặc domain đã cấu hình Reverse Proxy HTTPS phía trước Nginx).
- Trang quản trị RabbitMQ Management: `http://localhost:15672` (kiểm tra queue `pos_room_charges_queue` và `pos_room_charges_dlq`).

---

## 4. Lưu ý bảo mật Production

1. Trong môi trường `ASPNETCORE_ENVIRONMENT=Production`, hệ thống **không tạo** các tài khoản demo với mật khẩu yếu `123456`.
2. Chỉ khi bảng `Users` chưa có bản ghi nào và `SeedSettings__AdminPassword` đạt từ 8 ký tự trở lên, hệ thống mới khởi tạo 1 tài khoản `Admin` ban đầu. Sau lần đăng nhập đầu tiên, nên đổi mật khẩu hoặc tạo tài khoản nhân viên riêng.
3. Không dùng `JWT_SECRET_KEY` mặc định; đảm bảo cả `hotel-api` và `foodorder-api` dùng chung một khóa ký dài tối thiểu 32 ký tự.
4. Frontend (`WebClient`) chạy ở chế độ `PROD` sẽ **tắt dữ liệu phòng/thực đơn fallback**, hiển thị thông báo bảo trì + nút tải lại nếu API mất kết nối.
