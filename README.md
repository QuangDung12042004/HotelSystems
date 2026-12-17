<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/WebClient/public/images/forest-hero-night.jpg" />
  <source media="(prefers-color-scheme: light)" srcset="src/WebClient/public/images/forest-hero.jpg" />
  <img src="src/WebClient/public/images/forest-hero.jpg" alt="ASA Grand Forest Sanctuary Resort" width="100%" />
</picture>

<br /><br />

<h1>ASA Grand Hotel PMS</h1>

<p>
  Hệ thống quản lý khách sạn &amp; nghỉ dưỡng xây dựng theo kiến trúc Microservices, Clean Architecture và CQRS.<br />
  Tích hợp cổng đặt phòng trực tuyến, lịch phòng Tape Chart realtime, sổ cái Folio, nhà hàng POS và đối soát VietQR tự động.
</p>

<p>
  <img src="https://img.shields.io/badge/.NET_8-091A13?style=for-the-badge&logo=dotnet&logoColor=C5A059" alt=".NET 8" />
  <img src="https://img.shields.io/badge/React_19-091A13?style=for-the-badge&logo=react&logoColor=C5A059" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-091A13?style=for-the-badge&logo=typescript&logoColor=C5A059" alt="TypeScript" />
  <img src="https://img.shields.io/badge/SQL_Server-091A13?style=for-the-badge&logo=microsoftsqlserver&logoColor=C5A059" alt="SQL Server" />
  <img src="https://img.shields.io/badge/RabbitMQ-091A13?style=for-the-badge&logo=rabbitmq&logoColor=C5A059" alt="RabbitMQ" />
  <img src="https://img.shields.io/badge/Docker_Ready-C5A059?style=for-the-badge&logo=docker&logoColor=091A13" alt="Docker" />
</p>

<p>
  <a href="#trải-nghiệm-cốt-lõi">Trải nghiệm</a> |
  <a href="#kiến-trúc-hệ-thống">Kiến trúc</a> |
  <a href="#bảo-đảm-kỹ-thuật">Độ tin cậy</a> |
  <a href="#hướng-dẫn-khởi-chạy">Khởi chạy</a> |
  <a href="#kiểm-thử-tự-động">Kiểm thử</a> |
  <a href="src/PROJECT_DOCUMENTATION.md">Tài liệu chi tiết</a>
</p>

</div>

---

## Trải nghiệm cốt lõi

<table>
  <tr>
    <td width="33%" valign="top">
      <img src="src/WebClient/public/images/room-f2-villa.jpg" alt="Đặt phòng trực tuyến" width="100%" />
      <h4>Cổng đặt phòng &amp; VietQR</h4>
      <p>Tra cứu phòng trống theo ngày và sức chứa, báo giá tự động theo phụ thu cuối tuần (T6/T7 +15%), ưu đãi VIP (-10%) và mã giảm giá. Hỗ trợ tự hủy đơn chưa cọc, quét mã VietQR đặt cọc và đối soát tự động qua Webhook.</p>
    </td>
    <td width="33%" valign="top">
      <img src="src/WebClient/public/images/amenities-pool.jpg" alt="Vận hành lễ tân & Tape Chart" width="100%" />
      <h4>Lễ tân, Room Rack &amp; Tape Chart</h4>
      <p>Quản lý sơ đồ phòng trực quan qua Dapper Stored Procedure và bảng lịch ngang 14–30 ngày (Phòng × Ngày). Bấm trực tiếp vào ô trống để tạo đơn, hỗ trợ đổi phòng, gia hạn lưu trú, trả phòng sớm và nhận thông báo SignalR tức thì.</p>
    </td>
    <td width="33%" valign="top">
      <img src="src/WebClient/public/images/dining-forest-pavilion.jpg" alt="Nhà hàng POS & Sổ cái Folio" width="100%" />
      <h4>Nhà hàng POS &amp; Sổ cái Folio</h4>
      <p>Gọi món tại nhà hàng hoặc quầy minibar, theo dõi tiến độ bếp và ghi nợ thẳng về phòng đang lưu trú thông qua Transactional Outbox + RabbitMQ. Hoàn cước tự động về Folio khi hủy đơn ghi nợ phòng.</p>
    </td>
  </tr>
</table>

---

## Kiến trúc hệ thống

```mermaid
flowchart TB
    Guest["Khách hàng (Guest Portal)"] -->|"HTTP / WebSocket"| Nginx["WebClient — React 19 + Vite + Nginx (:80 / :5173)"]
    Staff["Nhân sự vận hành (?portal=staff)"] -->|"HTTP / WebSocket"| Nginx
    Bank["Cổng thanh toán VietQR (SePay / Casso / PayOS)"] -->|"POST /api/webhooks/vietqr"| Gateway

    Nginx -->|"/api/* & /hubs/*"| Gateway["ApiGateway — .NET 8 YARP (:5000)"]

    Gateway -->|"/api/auth, /rooms, /bookings, /guests, /users, /reports, /promos, /audit-logs, /webhooks, /hubs"| HotelAPI["HotelService — Clean Architecture (:5100)"]
    Gateway -->|"/api/pos/*"| PosAPI["FoodOrderService — POS API (:5200)"]

    HotelAPI --> HotelDB[("SQL Server: ASA_HotelDb")]
    PosAPI --> PosDB[("SQL Server: ASA_PosDb")]

    PosAPI -->|"1. Transactional Outbox + RabbitMQ"| RMQ["RabbitMQ (asa_pms.pos.exchange + DLX/DLQ)"]
    RMQ -->|"Consume + Inbox Idempotency"| HotelAPI
    PosAPI -.->|"2. HTTP Fallback"| HotelAPI

    style Gateway fill:#091A13,stroke:#C5A059,stroke-width:2px,color:#FAF6EE
    style HotelAPI fill:#122D21,stroke:#C5A059,stroke-width:1.5px,color:#FAF6EE
    style PosAPI fill:#122D21,stroke:#C5A059,stroke-width:1.5px,color:#FAF6EE
    style Nginx fill:#1B3B2B,stroke:#C5A059,stroke-width:1.5px,color:#FAF6EE
```

---

## Bảo đảm kỹ thuật

| Bài toán thực tế | Giải pháp đã triển khai |
| :--- | :--- |
| **Đặt trùng phòng & Deadlock khi đổi phòng chéo** | Khóa bi quan SQL Server `WITH (UPDLOCK, HOLDLOCK)` theo thứ tự `RoomId` tăng dần kết hợp `RowVersion` lạc quan. |
| **Mất sự kiện POS khi RabbitMQ ngắt hoặc rớt mạng** | `OutboxMessages` lưu cùng SQL Transaction (`CreateExecutionStrategy`) với `PosOrder`, `PosOutboxWorker` tự động retry exponential backoff, kèm `ProcessedMessages` chống cộng trùng bên `HotelService`. |
| **Mất Email chờ gửi khi restart container** | Bảng `EmailOutboxMessages` bền vững trong SQL Server thay cho `Channel` trong RAM, tự động thử lại khi SMTP lỗi. |
| **Nhân viên bị khóa khi JWT Access Token chưa hết hạn** | `OnTokenValidated` kiểm tra qua `IMemoryCache` (TTL 45s) cho cả Staff & Guest, xóa cache tức thì khi khóa tài khoản, đổi vai trò hoặc đặt lại mật khẩu, kết hợp Refresh Token Rotation. |
| **Ngân hàng bắn trùng Webhook VietQR 2 lần** | Xác thực API Key bằng `CryptographicOperations.FixedTimeEquals` và chống trùng lặp tuyệt đối qua bảng `ProcessedWebhooks`. |
| **Chống thất thoát nội bộ & sai lệch công nợ** | `AuditLogs` ghi vết bất biến mọi thao tác nhạy cảm; khóa Check-out khi còn dư nợ hoặc cọc chờ duyệt (chỉ `Admin`/`Manager` được phép xuất công nợ). |

---

## Ngăn xếp công nghệ

| Thành phần | Công nghệ sử dụng |
| :--- | :--- |
| **API Gateway** | ASP.NET Core 8, YARP Reverse Proxy, Rate Limiting (`strict-auth`, `public-lookup`, `webhook-ingest`, `standard-api`), `X-Correlation-Id`, ForwardedHeaders, CORS |
| **HotelService** | .NET 8, Clean Architecture 4 tầng, MediatR (CQRS), FluentValidation, EF Core 8 (Write), Dapper + Stored Procedure (Read), SignalR, IMemoryCache |
| **FoodOrderService** | .NET 8 Web API, EF Core 8, Transactional Outbox (`PosOutboxWorker`), RabbitMQ.Client, HttpClient Fallback |
| **Cơ sở dữ liệu & Broker** | SQL Server 2022 / `(localdb)\MSSQLLocalDB` (`ASA_HotelDb` & `ASA_PosDb`), RabbitMQ 3.13 Management |
| **Frontend** | React 19, TypeScript, Vite 8 (Code-Splitting), Tailwind CSS, Redux Toolkit, TanStack React Query, React Hook Form + Yup, `@microsoft/signalr`, `nuqs` |
| **Vận hành & Triển khai** | Docker Compose (7 containers), Nginx SPA & WebSocket Proxy, Cloudflare Named Tunnel (`cloudflared`) |

---

## Hướng dẫn khởi chạy

<details open>
<summary><strong>1. Chạy Local Development (4 terminal từ thư mục gốc)</strong></summary>

Yêu cầu: **.NET 8 SDK**, **Node.js >= 20 LTS**, **SQL Server 2022** hoặc **SQL Server LocalDB** (`(localdb)\MSSQLLocalDB`). *(RabbitMQ là tùy chọn — nếu chưa bật, POS tự động đồng bộ sang HotelService qua HTTP Fallback và `PosOutboxWorker`.)*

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
- **Swagger UI:** `http://localhost:5100/swagger` (`Hotel.API`) | `http://localhost:5200/swagger` (`FoodOrder.API`)
- **Tài khoản mẫu (Dev, mật khẩu `123456`):** `admin` (Admin), `manager` (Manager), `letan` (Receptionist)
- **Voucher mẫu:** `ASA10` (giảm 10% tối đa 500.000đ, đơn từ 1.000.000đ), `WELCOME200K` (giảm 200.000đ, đơn từ 1.500.000đ)

</details>

<details>
<summary><strong>2. Triển khai Docker Production (7 containers)</strong></summary>

```bash
cd src

# Tạo file biến môi trường và cấu hình mật khẩu/JWT secret (>= 32 ký tự)
cp .env.example .env

# Build và khởi chạy toàn bộ cụm dịch vụ
docker compose -f docker-compose.prod.yml up -d --build

# Kiểm tra trạng thái healthcheck
docker compose -f docker-compose.prod.yml ps
```

Chi tiết biến môi trường Production, bảo mật khởi động và Cloudflare Tunnel xem tại [src/DEPLOY.md](src/DEPLOY.md).

</details>

<details>
<summary><strong>3. Cấu trúc thư mục mã nguồn</strong></summary>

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
    ├── docker-compose.prod.yml          # Docker stack 7 containers
    ├── DEPLOY.md                        # Hướng dẫn triển khai Production
    ├── PROJECT_DOCUMENTATION.md         # Tài liệu chi tiết 14 luồng & từng file trong project
    └── ROADMAP.md                       # Tổng hợp update 16/12/2026 & lộ trình tương lai
```

</details>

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

| Bộ kiểm thử | Kết quả gần nhất | Phạm vi bao phủ |
| :--- | :--- | :--- |
| **Backend (`AsaPms.BackendTests`)** | **55 / 55 PASS** | Domain rules (18), MediatR CQRS & JWT Cache (22), POS Outbox & Cross-Service Contracts (14), SQL Server LocalDB Migration & Concurrency (1 suite tổng hợp) |
| **Frontend (`WebClient`)** | **23 / 23 PASS** | Gateway/Docker/Worker config guards, Formatters, Yup Schemas, Redux Slices, Guest Portal helpers, ESLint (0 lỗi), Vite build |

---

<div align="center">
  <a href="src/PROJECT_DOCUMENTATION.md">Tài liệu kiến trúc &amp; giải thích từng file</a> |
  <a href="src/ROADMAP.md">Lộ trình phát triển</a> |
  <a href="src/DEPLOY.md">Hướng dẫn Production</a>
</div>
