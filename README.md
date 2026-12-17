# ASA Grand Hotel PMS — Property Management System & POS Microservices

Hệ thống quản lý khách sạn & nghỉ dưỡng **ASA Grand Forest Sanctuary** xây dựng theo kiến trúc **Microservices + Clean Architecture + CQRS (MediatR)** trên **.NET 8** và **React 19 + TypeScript**, tích hợp cổng đặt phòng khách hàng (`GuestPortal`), bàn làm việc lễ tân realtime, sổ cái hóa đơn Folio, nhà hàng POS đồng bộ bất đồng bộ qua RabbitMQ / Transactional Outbox, và đối soát thanh toán VietQR tự động.

![.NET 8](https://img.shields.io/badge/.NET-8.0-512BD4?logo=dotnet)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript)
![SQL Server](https://img.shields.io/badge/SQL%20Server-2022%20%2F%20LocalDB-CC2927?logo=microsoftsqlserver)
![RabbitMQ](https://img.shields.io/badge/RabbitMQ-3.13-FF6600?logo=rabbitmq)
![Docker](https://img.shields.io/badge/Docker-Compose%20Ready-2496ED?logo=docker)

---

## Kiến trúc hệ thống

```mermaid
flowchart TB
    Guest["Khách hàng (Website Đặt phòng)"] -->|"HTTP / WebSocket"| Nginx["WebClient (React 19 + Vite + Nginx :80 / :5173)"]
    Staff["Lễ tân / Quản lý / Admin / Thu ngân (?portal=staff)"] -->|"HTTP / WebSocket"| Nginx
    Bank["Webhook VietQR (SePay / Casso / PayOS)"] -->|"POST /api/webhooks/vietqr"| Gateway

    Nginx -->|"/api/* & /hubs/*"| Gateway["ApiGateway (.NET 8 YARP :5000)"]

    Gateway -->|"/api/auth, /rooms, /bookings, /guests, /users, /reports, /promos, /audit-logs, /webhooks, /hubs"| HotelAPI["HotelService — Hotel.API (:5100)"]
    Gateway -->|"/api/pos/*"| PosAPI["FoodOrderService — FoodOrder.API (:5200)"]

    HotelAPI --> HotelDB[("SQL Server: ASA_HotelDb")]
    PosAPI --> PosDB[("SQL Server: ASA_PosDb")]

    PosAPI -->|"1. Transactional Outbox + RabbitMQ"| RMQ["RabbitMQ (asa_pms.pos.exchange + DLX/DLQ)"]
    RMQ -->|"Consume + Inbox Idempotency"| HotelAPI
    PosAPI -.->|"2. HTTP Fallback"| HotelAPI
```

### Công nghệ cốt lõi
- **API Gateway:** YARP Reverse Proxy, Rate Limiting theo từng vùng (`strict-auth`, `public-lookup`, `webhook-ingest`, `standard-api`), `X-Correlation-Id` tracing, CORS & ForwardedHeaders.
- **HotelService (Clean Architecture 4 tầng):** `Hotel.Domain` → `Hotel.Application` (MediatR + FluentValidation) → `Hotel.Infrastructure` (EF Core 8 Write + Dapper Stored Procedure Read + SignalR + Background Workers) → `Hotel.API`.
- **FoodOrderService (POS Microservice):** Quản lý thực đơn, đơn gọi món, bếp (`Pending -> Preparing -> Served -> Completed`), **Transactional Outbox** (`OutboxMessages` + `PosOutboxWorker`) và hoàn cước tự động khi hủy đơn ghi nợ phòng.
- **Frontend (`WebClient`):** React 19, TypeScript, Vite 8 (Code-Splitting), Tailwind CSS, Redux Toolkit, TanStack React Query, React Hook Form + Yup, `@microsoft/signalr`, `nuqs`.

---

## Tính năng nổi bật

- **Cổng Khách hàng (`GuestPortal`):** Tra cứu phòng trống theo ngày/số khách, báo giá động theo thời gian thực (giá gốc + phụ thu cuối tuần T6/T7 + ưu đãi VIP + mã giảm giá `PromoCode`), đặt phòng online, tự hủy đơn chưa cọc, thanh toán & khai báo đặt cọc qua **VietQR**, đăng nhập thành viên (`Role = Guest`) & đổi mật khẩu.
- **Vận hành Lễ tân & Tape Chart:**
  - Sơ đồ phòng (`RoomRack`) dùng Dapper Stored Procedure (`sp_GetRoomRack`), xem theo Lưới / Tầng / Bảng.
  - **Lịch phòng ngang Timeline / Tape Chart (`Phòng × Ngày`, 14–30 ngày):** nhìn trống lịch tức thì, bấm trực tiếp vào ô trống để tạo đơn với phòng và ngày đã điền sẵn.
  - **Chống Double-Booking & Deadlock:** Khóa bi quan SQL Server `WITH (UPDLOCK, HOLDLOCK)` theo thứ tự `RoomId` tăng dần kết hợp `RowVersion`.
  - Hỗ trợ **Late Arrival** (nhận phòng muộn đến 12:00 trưa ngày trả phòng) và `NoShowCancellationWorker` tự hủy đơn quá hạn nhưng bảo vệ tuyệt đối đơn đã/đang cọc.
- **Sổ cái Folio & Đối soát VietQR Tự động:**
  - Theo dõi chi tiết `RoomCharge`, `PosCharge`, `Minibar`, `Adjustment`, `Discount`, thanh toán `PendingVerification` / `Verified` / `Rejected` và hoàn tiền `Refund`.
  - **Webhook VietQR (`POST /api/webhooks/vietqr`):** Xác thực khóa bí mật bằng `CryptographicOperations.FixedTimeEquals`, chống trùng lặp qua `ProcessedWebhooks`, tự tách mã `BK-...` để duyệt cọc + chuyển đơn sang `Confirmed` + bắn SignalR + xếp hàng gửi Email biên lai.
- **Định giá động, Voucher & VIP:** Phụ thu cuối tuần tự động (+15% đêm Thứ 6 & Thứ 7), hệ thống mã giảm giá (`Percent` có trần / `FixedAmount`, hạn dùng, lượt dùng tối đa), khách VIP tự động giảm 10% & giữ phòng 6 giờ.
- **Nhà hàng POS & Đồng bộ Bền vững:** Ghi nợ món ăn trực tiếp về phòng đang `CheckedIn` thông qua `OutboxMessages` → RabbitMQ → Inbox `ProcessedMessages` (chống cộng trùng) kèm HTTP Fallback và hoàn cước khi hủy đơn.
- **Bảo mật, Kiểm toán & Độ tin cậy:**
  - JWT + **Refresh Token Rotation** (thu hồi cả chuỗi nếu phát hiện dùng lại token cũ) + `RefreshTokenCleanupWorker`.
  - **Cache trạng thái User & Guest (`IMemoryCache`)** trong `OnTokenValidated` kèm xóa cache tức thì khi khóa/đổi quyền/reset mật khẩu.
  - **Audit Log (`AuditLogs`):** Ghi vết bất biến mọi thao tác nhạy cảm (giảm giá Folio, duyệt/từ chối cọc, Check-out công nợ, đổi giá phòng, khóa nhân viên, Webhook VietQR).
  - **SQL Email Outbox (`EmailOutboxMessages`):** Lưu hàng đợi email bền vững trong SQL Server, tự động retry khi SMTP lỗi.
  - **SignalR Realtime (`/hubs/hotel`):** Tự làm mới giao diện và thông báo tức thì cho lễ tân khi có đơn mới hoặc tiền cọc về.

---

## Cấu trúc thư mục

```text
.
├── README.md
└── src/
    ├── ApiGateway/                      # YARP Reverse Proxy, RateLimiter, Correlation ID (:5000)
    ├── Services/
    │   ├── HotelService/                # Clean Architecture (.NET 8 :5100)
    │   │   ├── Hotel.Domain/            # Entities, Aggregates, Enums, Repository Interfaces
    │   │   ├── Hotel.Application/       # MediatR Commands/Queries, Validators, DTOs
    │   │   ├── Hotel.Infrastructure/    # EF Core, Migrations, Dapper, Workers, Email Outbox
    │   │   └── Hotel.API/               # Controllers, SignalR Hub, JWT Cache, Middlewares
    │   └── FoodOrderService/            # POS Microservice (.NET 8 :5200)
    │       └── FoodOrder.API/           # Controllers, OutboxMessages, PosOutboxWorker, RabbitMQ
    ├── WebClient/                       # React 19 + TypeScript + Vite SPA (:5173 / Nginx :80)
    │   ├── src/                         # Store, Hooks, GuestPortal, Staff Workspace Modules
    │   └── tests/                       # 23 Unit tests (Node test runner)
    ├── Tests/
    │   ├── AsaPms.BackendTests/         # 55 Automated tests (Domain, Application, POS, LocalDB SQL)
    │   ├── run-all-tests.ps1            # Chạy gộp test Backend + Frontend
    │   └── run-e2e-api-tests.mjs        # Live E2E API test qua ApiGateway
    ├── docker-compose.prod.yml          # Docker stack 7 containers (SQL, RabbitMQ, APIs, Gateway, Web, Tunnel)
    ├── DEPLOY.md                        # Hướng dẫn triển khai Production
    ├── PROJECT_DOCUMENTATION.md         # Tài liệu chi tiết toàn bộ luồng & từng file trong project
    └── ROADMAP.md                       # Tổng hợp update 16/12/2026 & lộ trình phát triển tương lai
```

---

## Hướng dẫn chạy Local (Development)

### Yêu cầu môi trường
- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Node.js >= 20 LTS](https://nodejs.org/)
- SQL Server 2022 hoặc SQL Server LocalDB (`(localdb)\MSSQLLocalDB`)
- *(Tùy chọn)* RabbitMQ (nếu chưa chạy RabbitMQ, POS vẫn tự đồng bộ sang HotelService qua HTTP Fallback và `PosOutboxWorker`)

### Chạy 4 dịch vụ trên 4 terminal (từ thư mục `src/`)

```powershell
# Terminal 1 — HotelService (:5100)
cd src
dotnet run --project Services\HotelService\Hotel.API\Hotel.API.csproj

# Terminal 2 — FoodOrderService (:5200)
cd src
dotnet run --project Services\FoodOrderService\FoodOrder.API\FoodOrder.API.csproj

# Terminal 3 — ApiGateway (:5000)
cd src
dotnet run --project ApiGateway\ApiGateway.csproj

# Terminal 4 — WebClient (:5173)
cd src\WebClient
npm install
npm run dev
```

- **Website Khách hàng:** `http://localhost:5173`
- **Cổng Quản trị Nhân viên:** `http://localhost:5173/?portal=staff`
- **Swagger UI:** `http://localhost:5100/swagger` (`Hotel.API`) và `http://localhost:5200/swagger` (`FoodOrder.API`)

### Tài khoản & Dữ liệu mẫu (môi trường Development)
- **Tài khoản nhân sự mặc định** (mật khẩu `123456`):
  - `admin` (Admin)
  - `manager` (Manager)
  - `letan` (Receptionist)
- **Mã giảm giá mẫu:** `ASA10` (giảm 10% tối đa 500.000đ cho đơn từ 1.000.000đ), `WELCOME200K` (giảm 200.000đ cho đơn từ 1.500.000đ).

---

## Triển khai Docker Production

```bash
cd src

# 1. Tạo file biến môi trường từ mẫu và điền mật khẩu/secret mạnh (>= 32 ký tự cho JWT_SECRET_KEY)
cp .env.example .env

# 2. Build và khởi chạy toàn bộ cụm container
docker compose -f docker-compose.prod.yml up -d --build

# 3. Kiểm tra healthcheck các container
docker compose -f docker-compose.prod.yml ps
```

Xem chi tiết cấu hình Production, bảo mật khởi động và Cloudflare Tunnel tại [src/DEPLOY.md](src/DEPLOY.md).

---

## Kiểm thử tự động

```powershell
# 1. Build và chạy toàn bộ 55 bài test Backend (bao gồm SQL Server LocalDB thật)
cd src
$env:ASA_REQUIRE_SQL = '1'
dotnet build Services\HotelService\ASA_PMS.HotelService.sln
dotnet build Services\FoodOrderService\FoodOrder.API\FoodOrder.API.csproj
dotnet build ApiGateway\ApiGateway.csproj
dotnet run --project Tests\AsaPms.BackendTests\AsaPms.BackendTests.csproj

# 2. Kiểm tra Frontend (23 unit tests + ESLint + Vite production build)
cd WebClient
npm test
npm run lint
npm run build
```

- **Backend (`AsaPms.BackendTests`):** **55 / 55 PASS** (Domain rules, MediatR CQRS, Cross-Service Contract & Shared JWT, SQL Server LocalDB Integration).
- **Frontend (`WebClient`):** **23 / 23 PASS**, ESLint **0 lỗi**, Vite production build thành công.

---

## Tài liệu liên quan

- [src/PROJECT_DOCUMENTATION.md](src/PROJECT_DOCUMENTATION.md) — Giải thích chi tiết toàn bộ 14 luồng nghiệp vụ và từng file trong dự án.
- [src/ROADMAP.md](src/ROADMAP.md) — Tổng hợp cập nhật ngày 16/12/2026 và lộ trình tính năng tương lai.
- [src/DEPLOY.md](src/DEPLOY.md) — Hướng dẫn triển khai Docker Production.
