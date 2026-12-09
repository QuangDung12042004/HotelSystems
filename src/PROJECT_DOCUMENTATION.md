# TÀI LIỆU TỔNG HỢP TOÀN BỘ LUỒNG NGHIỆP VỤ, TÍNH NĂNG ĐÃ TRIỂN KHAI & GIẢI THÍCH TỪNG FILE — ASA GRAND HOTEL PMS

> **Tài liệu kỹ thuật toàn diện** cho hệ thống **ASA Grand Hotel Property Management System (ASA PMS)** — mô tả đầy đủ kiến trúc Microservices + Clean Architecture, toàn bộ lịch sử tính năng đã phát triển từ đầu đến hiện tại, 14 luồng nghiệp vụ End-to-End, và **bảng giải thích chi tiết từng file một (toàn bộ 372 file mã nguồn, cấu hình, migration, test và tài liệu — không thiếu file nào)**.

---

## PHẦN 1: TỔNG QUAN KIẾN TRÚC & CÔNG NGHỆ

### 1.1. Sơ đồ kiến trúc tổng thể

```mermaid
flowchart TB
    Guest["Khách hàng (Browser / Mobile)"] -->|"HTTP / WebSocket"| Nginx["WebClient (React 19 + Vite + Nginx :80)"]
    Staff["Lễ tân / Quản lý / Admin / Thu ngân"] -->|"HTTP / WebSocket (?portal=staff)"| Nginx
    Bank["Cổng thanh toán VietQR (SePay / Casso / PayOS)"] -->|"POST /api/webhooks/vietqr"| Gateway
    CF["Cloudflare Named Tunnel (cloudflared)"] --> Nginx

    Nginx -->|"/api/* & /hubs/*"| Gateway["ApiGateway (.NET 8 YARP :5000 / Docker :8080)"]

    Gateway -->|"/api/auth, /rooms, /bookings, /guests, /users, /reports, /promos, /audit-logs, /webhooks, /hubs"| HotelAPI["HotelService — Hotel.API (.NET 8 :5100)"]
    Gateway -->|"/api/pos/*"| PosAPI["FoodOrderService — FoodOrder.API (.NET 8 :5200)"]

    HotelAPI --> HotelDB[("SQL Server: ASA_HotelDb")]
    PosAPI --> PosDB[("SQL Server: ASA_PosDb")]

    PosAPI -->|"1. RabbitMQ Event: PosOrderChargedEvent"| RMQ["RabbitMQ (asa_pms.pos.exchange + DLX/DLQ)"]
    RMQ -->|"Consume + Idempotency (ProcessedMessages)"| HotelAPI
    PosAPI -.->|"2. HTTP Fallback nếu RabbitMQ lỗi (POST /api/pos-sync/room-charge)"| HotelAPI
```

### 1.2. Ngăn xếp công nghệ (Tech Stack)

| Tầng | Công nghệ sử dụng | Vai trò |
| :--- | :--- | :--- |
| **API Gateway** | ASP.NET Core 8 + YARP Reverse Proxy + RateLimiter + ForwardedHeaders | Cổng điều hướng duy nhất, giới hạn tần suất (`strict-auth` theo IP+Path, `standard-api`), CORS động |
| **HotelService** | .NET 8, Clean Architecture (Domain / Application / Infrastructure / API), MediatR (CQRS), FluentValidation, EF Core 8 (Write), Dapper + Stored Procedure (Read), SignalR | Quản lý toàn bộ nghiệp vụ PMS cốt lõi: Phòng, Hạng phòng, Đặt phòng, Lưu trú, Sổ cái Folio, Thanh toán VietQR, Voucher, Giá cuối tuần, Guest CRM, Audit Log, Báo cáo, Email |
| **FoodOrderService** | .NET 8 Web API, EF Core 8, RabbitMQ.Client, HttpClient Fallback | Quản lý thực đơn nhà hàng/minibar (`ASA Ocean Dining`), tạo đơn POS, bếp (`Pending -> Preparing -> Served -> Completed`), đồng bộ ghi nợ về phòng |
| **Message Broker** | RabbitMQ 3.13 (`asa_pms.pos.exchange` → `pos_room_charges_queue` + Dead-Letter Exchange `asa_pms.pos.dlx` → `pos_room_charges_dlq`) | Truyền sự kiện `PosOrderChargedEvent` bất đồng bộ, chịu lỗi cao |
| **Cơ sở dữ liệu** | SQL Server 2022 / `(localdb)\MSSQLLocalDB` (`ASA_HotelDb` & `ASA_PosDb`) | Lưu trữ quan hệ, khóa bi quan `UPDLOCK/HOLDLOCK`, `RowVersion` lạc quan, bảng Inbox `ProcessedMessages` & `ProcessedWebhooks` |
| **Frontend (`WebClient`)** | React 19, TypeScript, Vite 8, Tailwind CSS, Redux Toolkit, TanStack React Query v5, React Hook Form + Yup, `@microsoft/signalr`, `nuqs` (URL state) | Website Khách hàng (`GuestPortal`) + Bảng điều khiển Quản trị Nhân viên (`AuthenticatedWorkspace`) |
| **Kiểm thử** | `AsaPms.BackendTests` (48 test: Domain, Application, Cross-Service Contract, SQL Server Integration) + Node `--experimental-strip-types --test` (21 Frontend unit tests) + `run-e2e-api-tests.mjs` (E2E live) | Đảm bảo chất lượng hồi quy toàn diện |
| **Triển khai Production** | Docker Compose (`docker-compose.prod.yml`), Nginx (`WebClient/nginx.conf`), Cloudflare Named Tunnel (`cloudflared`) | Đóng gói 7 container, chạy migration & seed an toàn |

---

## PHẦN 2: TOÀN BỘ NHỮNG GÌ ĐÃ TRIỂN KHAI TRONG PROJECT

Dưới đây là toàn bộ các khối công việc và nâng cấp đã được xây dựng hoàn chỉnh trong dự án:

1. **Nền tảng Core PMS (`HotelService`) & POS Nhà hàng (`FoodOrderService`):**
   - Mô hình Clean Architecture 4 project (`Hotel.Domain`, `Hotel.Application`, `Hotel.Infrastructure`, `Hotel.API`).
   - Seed tự động 10 hạng phòng (`GDN`, `DLX`, `STR`, `POL`, `OCN`, `VLY`, `ZEN`, `FAM`, `SUT`, `PRE`), 50 phòng vật lý (5 tầng × 10 phòng `101..510` với đơn giá tăng dần theo tầng), thực đơn nhà hàng/minibar (`PosDbInitializer`), tài khoản nhân sự mẫu (`admin`, `manager`, `letan` ở Dev; Production yêu cầu `SeedSettings:AdminPassword >= 8` ký tự).
   - Toàn bộ chu trình Phòng (`Available -> Occupied -> Dirty -> Available`, `Maintenance`), Đặt phòng (`Pending -> Confirmed -> CheckedIn -> CheckedOut / Cancelled / NoShow`), Đổi phòng, Gia hạn, Trả phòng sớm, Folio & Thanh toán.
2. **Bảo mật, Xác thực & Phân quyền đa lớp:**
   - JWT Authentication dùng chung khóa ký giữa `Hotel.API` và `FoodOrder.API`.
   - **Refresh Token Rotation** với bảng `RefreshTokens` (lưu SHA-256 hash, tự động thu hồi cả chuỗi khi phát hiện dùng lại token cũ hoặc khi khóa/đổi vai trò/đặt lại mật khẩu nhân viên).
   - RBAC cho nhân viên (`Admin`, `Manager`, `Receptionist`, `Cashier`) và phân quyền tách biệt cho tài khoản Khách hàng (`Guest` role).
3. **Hardening & Refactoring 4 PR lớn (PR 1 → PR 4):**
   - **PR 1 (Domain Integrity & Concurrency):** Thêm `IClock` (giờ khách sạn UTC+7 chuẩn xác thay `DateTime.UtcNow.AddHours(7)` rải rác), khóa bi quan SQL Server `WITH (UPDLOCK, HOLDLOCK)` theo thứ tự `RoomId` tăng dần chống Double-Booking & AB-BA Deadlock, `RowVersion` trên `Booking`/`Room`/`PromoCode`.
   - **PR 2 (Guards & Validation):** Chặn xóa/bảo trì phòng có đơn đặt hoạt động, kiểm tra `MaxOccupancy` khi tạo đơn và khi `ChangeRoom`, tránh trùng mã hạng phòng.
   - **PR 3 (Operations & VietQR Deposit Verification):** Luồng khách khai báo đặt cọc VietQR (`PendingVerification` → chưa cộng vào `PaidAmount` cho tới khi xác minh), `VerifyPayment` tự động xác nhận đơn `Pending` → `Confirmed`, `RejectPayment` có lý do, hỗ trợ **Late Arrival** (cho phép Check-in muộn đến trước 12:00 ngày `CheckOutDate`), và `NoShowCancellationWorker` bảo vệ đơn đã cọc/đang chờ duyệt cọc.
   - **PR 4 (Guest CRM, VIP Perks & Production Deployment):** Hồ sơ khách hàng tự động đồng bộ theo SĐT chuẩn Việt Nam, quyền lợi **VIP tự động giảm 10% tiền phòng + giữ phòng 6 giờ**, Docker Compose Production (`docker-compose.prod.yml`), Nginx reverse proxy, `DEPLOY.md`, và `cloudflared` tunnel.
4. **Realtime SignalR & Sửa Rate-Limiter Gateway:**
   - Thêm `HotelHubs` (`/hubs/hotel`), `SignalRRealtimeNotifier`, route YARP `/hubs/{**catch-all}`, Nginx WebSocket upgrade `/hubs/`, và React hook `useHotelRealtime.ts` (tương thích React 19 StrictMode) tự đồng bộ dữ liệu Sơ đồ phòng, Timeline, Đặt phòng, Folio, Audit Log kèm Toast thông báo tức thì.
   - Sửa chính sách Rate-Limiter `"strict-auth"` ở `ApiGateway/Program.cs` phân vùng theo `${remoteIp}:${path}` để tránh đăng nhập nhân viên làm cạn quota đặt phòng online của khách trên cùng máy.
5. **Nhóm 1 — 4 Tính năng PMS Chuyên nghiệp (Enterprise Upgrade):**
   - **Mục 1 — Lịch phòng Timeline / Tape Chart (`Phòng × Ngày`):** API `GET /api/bookings/timeline` (Dapper, giới hạn tối đa 60 ngày) + giao diện `RoomTimelineView.tsx` cuộn ngang 14–30 ngày, thanh màu theo trạng thái, bấm trực tiếp vào ô trống để mở `CheckInModal` với phòng và ngày nhận đã điền sẵn.
   - **Mục 2 — Nhật ký kiểm toán (`AuditLogs`):** Bảng `AuditLogs` + `AuditLogsController` + `AuditLogsWorkspaceView.tsx` tự động ghi vết toàn bộ thao tác nhạy cảm chống thất thoát nội bộ.
   - **Mục 3 — Mã giảm giá (`PromoCode`) & Giá cuối tuần động (`Dynamic Pricing`):** Bảng `PromoCodes` (`Percent` có trần tối đa hoặc `FixedAmount`, hạn dùng, đơn tối thiểu, giới hạn lượt), `RoomPricingService` tự động cộng `+15%` phụ thu đêm Thứ Sáu & Thứ Bảy, `PromosController` (`/api/promos` & `/api/promos/public/quote`), hiển thị báo giá động ngay trên `GuestBookingModal` và trang quản trị `PromosWorkspaceView.tsx`.
   - **Mục 4 — Webhook VietQR tự động (`POST /api/webhooks/vietqr`):** Hỗ trợ payload SePay/Casso/PayOS, xác thực secret bằng `FixedTimeEquals`, chống trùng lặp qua bảng `ProcessedWebhooks`, tự nhận diện mã `BK-...` để duyệt cọc + chuyển đơn sang `Confirmed` + bắn SignalR + gửi Email biên lai + ghi Audit Log; kèm công cụ giả lập Webhook trong giao diện Admin.
6. **Các bản vá ổn định cuối cùng:**
   - Sửa thứ tự React Hooks trong `GuestBookingModal.tsx` (đưa `watch` & `useStayPriceQuoteQuery` lên trước `if (!room) return null;`).
   - Sửa lỗi `403 Forbidden` khi khách hàng gọi `GET /api/guests/public/me/bookings`: tách `[Authorize(Roles = "Admin,Manager,Receptionist")]` từ cấp class xuống từng endpoint nhân viên trong `GuestsController.cs`, và sửa `axiosClient.ts` để không ghi đè token nhân viên lên request đã gắn Bearer token của Khách hàng.

---

## PHẦN 3: CHI TIẾT TOÀN BỘ 14 LUỒNG NGHIỆP VỤ ĐẦU-CUỐI

### Luồng 1: Xác thực, Phân quyền & Xoay vòng Token (Auth & Refresh Token Rotation)
1. **Nhân viên đăng nhập (`POST /api/auth/login`):** `LoginUserCommandHandler` tìm `AppUser` theo `UserName` (chuẩn hóa lowercase), kiểm tra `IsActive`, xác minh mật khẩu BCrypt (`PasswordHasher`), tạo JWT (120 phút mặc định, chứa `Sub`, `UniqueName`, `Role`) và tạo `RefreshToken` ngẫu nhiên 64 byte (chỉ lưu `SHA-256` hash trong DB với hạn 7 ngày).
2. **Tự động làm mới (`POST /api/auth/refresh`):** Khi `axiosClient.ts` gặp mã `401` (trừ `/auth/*` và `/guests/public/*`), interceptor gom mọi request đang lỗi 401 vào chung một `activeRefreshPromise` gọi `POST /api/auth/refresh`. Backend kiểm tra `RefreshToken`:
   - Nếu token còn hiệu lực (`!IsRevoked && !IsExpired`): thu hồi token cũ, phát hành cặp JWT + Refresh Token mới (`ReplacedByTokenHash`).
   - Nếu phát hiện **token đã từng bị thu hồi** (`RevokedAtUtc != null`) → nghi ngờ lộ/tái sử dụng token → gọi `RevokeAllForUserAsync` khóa toàn bộ phiên của user đó ngay lập tức.
3. **Khách hàng đăng ký / đăng nhập (`POST /api/guests/public/register`, `/login`):** `RegisterGuestAccountCommandHandler` tìm hồ sơ `Guest` theo SĐT (nếu khách từng đặt phòng vãng lai trước đó sẽ tự gắn mật khẩu vào hồ sơ cũ để kế thừa lịch sử đơn & trạng thái VIP), `LoginGuestAccountCommandHandler` cấp JWT mang `Role = "Guest"` riêng cho `GuestPortal`.

### Luồng 2: Khách hàng đặt phòng trực tuyến, Tra cứu, Tự hủy & Khai báo cọc
1. **Xem phòng trống (`GET /api/rooms/public`):** Nhận tham số `checkIn`, `checkOut`, `guests`. Dapper `RoomReadRepository.GetPublicRoomsAsync` lọc phòng không bảo trì, đủ `MaxOccupancy` và không có đơn đang giữ (`Pending`, `Confirmed`, `CheckedIn`) giao thoa khoảng ngày.
2. **Báo giá trực tiếp (`GET /api/promos/public/quote`):** Khi khách chọn ngày hoặc nhập Voucher trên `GuestBookingModal.tsx`, server tính: Tiền gốc (`N đêm × BasePricePerNight`) + Phụ thu cuối tuần (T6/T7 `+15%`) - Ưu đãi VIP (`10%` nếu khách VIP) - Mã giảm giá (`PromoCode`).
3. **Đặt phòng công khai (`POST /api/bookings/public`):** `BookingsController` ép `IsPublicOnlineBooking = true` → khởi tạo đơn ở trạng thái `Pending`, hạn giữ chỗ `60 phút` (`CheckInDeadlineUtc`), trừ khi khách VIP (hạn giữ 6 giờ). Đồng thời tạo/cập nhật `Guest` theo SĐT (CRM Upsert), bắn SignalR `CreatedOnline` và đẩy email xác nhận vào `BackgroundEmailService`.
4. **Tra cứu & Tự hủy (`GET /api/bookings/public/lookup`, `POST /api/bookings/public/cancel`):** Khách nhập đúng `BookingCode` + `Phone` (được chuẩn hóa `84 -> 0` ở backend). Cho phép tự hủy nếu đơn ở trạng thái `Pending` hoặc `Confirmed` **và chưa có tiền cọc đã duyệt hoặc đang chờ xác minh**.
5. **Khai báo cọc VietQR (`POST /api/bookings/public/deposit`):** `VietQrDepositPanel.tsx` sinh ảnh QR VietQR (TPBank `0865274818`, nội dung `ASA BK-...`) với các mức 30% / 50% / 100%. Khi khách bấm "Xác nhận đã chuyển", `SubmitPublicDepositCommandHandler` ghi nhận `Payment(Status = PendingVerification)` (chưa tăng `PaidAmount`) để bảo vệ đơn không bị NoShow Worker tự hủy, đồng thời bắn SignalR `DepositSubmitted`.

### Luồng 3: Sơ đồ phòng (Room Rack) & Lịch phòng Timeline / Tape Chart
1. **Room Rack (`GET /api/rooms/rack`):** Gọi Stored Procedure `dbo.sp_GetRoomRack` qua Dapper trả về danh sách phòng kèm thông tin đơn đang `CheckedIn` (nếu có) và đơn sắp đến gần nhất. Hỗ trợ xem theo Lưới, Theo tầng, Bảng và lọc URL với `nuqs`.
2. **Room Timeline (`GET /api/bookings/timeline?from=...&to=...`):** `GetBookingTimelineQueryValidator` giới hạn tối đa 60 ngày/lần tải. `BookingReadRepository.GetTimelineAsync` trả về các booking hoạt động (`Pending`, `Confirmed`, `CheckedIn`, `CheckedOut`) giao thoa `[from, to)` kèm các cờ tài chính. `RoomTimelineView.tsx` vẽ lưới ngang `Phòng × Ngày`; click vào ô trống sẽ gọi `openCheckInModalWithDate` mở modal đặt phòng điền sẵn phòng + ngày.

### Luồng 4: Vòng đời Đặt phòng, Chống Double-Booking, `IClock` & No-Show Worker
1. **Chống Double-Booking & Deadlock:** Mọi lệnh tạo đơn (`CreateBookingCommand`) và đổi phòng (`ChangeRoomCommand`) mở SQL Transaction và gọi `LockRoomsForBookingAsync` chạy `SELECT Id FROM dbo.Rooms WITH (UPDLOCK, HOLDLOCK) WHERE Id = @id` theo **thứ tự `RoomId` tăng dần**. Do đó 2 request đồng thời đổi `P.101 <-> P.102` và `P.102 <-> P.101` luôn xin khóa theo cùng thứ tự nên không bao giờ xảy ra AB-BA Deadlock.
2. **Chuẩn hóa thời gian (`IClock`):** Hệ thống quy đổi về giờ Việt Nam UTC+7 qua `IClock.HotelToday` và `IClock.HotelLocalNow` (trong test dùng `FakeClock` để kiểm thử ranh giới nửa đêm chính xác).
3. **Cửa sổ Check-in (`Booking.CheckInGuest`):** Cho phép Check-in từ đầu ngày `CheckInDate` đến trước **12:00 trưa ngày `CheckOutDate`** (hỗ trợ **Late Arrival** khách tới lúc 00:30 rạng sáng hôm sau), hoặc cho phép override khi có quyền quản lý.
4. **Worker tự động hủy No-Show (`NoShowCancellationWorker`):** Chạy nền định kỳ mỗi phút, gọi `CancelExpiredNoShowBookingsCommand` hủy sang `NoShow` những đơn `Pending`/`Confirmed` có `CheckInDeadlineUtc <= nowUtc` **và `PaidAmount <= 0` và không có `PendingVerification` payment**. Nếu đơn được bảo vệ (đã cọc) sẽ giữ nguyên.

### Luồng 5: Định giá động cuối tuần (Dynamic Pricing) & Hệ thống Mã giảm giá (`PromoCode`)
1. **Phụ thu cuối tuần (`RoomPricingService`):** Đọc `PricingSettings:WeekendSurchargePercent` (mặc định `15%`). Duyệt từng đêm trong `[CheckInDate, CheckOutDate)`: mỗi đêm rơi vào `DayOfWeek.Friday` hoặc `DayOfWeek.Saturday` được cộng thêm `BasePricePerNight * (percent / 100)`.
   - Phụ thu được ghi thành dòng `FolioItem(FolioItemType.Adjustment, ReferenceCode: "WEEKEND")`, giữ nguyên `Booking.PricePerNight = room.BasePricePerNight` để các phép tính `ExtendStay`/`ShortenStay` về sau luôn chuẩn xác.
2. **Voucher (`PromoCode`):** Hỗ trợ `DiscountType.Percent` (có trần `MaxDiscountAmount`) và `DiscountType.FixedAmount`. Hàm `PromoCode.Redeem(orderAmount, utcNow)` kiểm tra lần lượt: `IsActive`, khoảng `ValidFromUtc..ValidToUtc`, `CurrentUses < MaxUses` (nếu `MaxUses > 0`), và `orderAmount >= MinOrderAmount`; sau đó trừ tiền qua dòng `FolioItem(Discount, ReferenceCode: "PROMO-{CODE}")` và tăng `CurrentUses` được bảo vệ bằng `RowVersion`.

### Luồng 6: Sổ cái Folio & Đối soát Cọc VietQR Thủ công
- Mọi thay đổi chi phí đều đi qua `Booking.AddFolioItem`:
  - `RoomCharge`: Tiền phòng ban đầu.
  - `Minibar` / `ServiceFee` / `PosCharge`: Phụ thu tại quầy hoặc đồng bộ nhà hàng.
  - `Adjustment`: Phụ thu cuối tuần `WEEKEND`, điều chỉnh giá khi `ChangeRoom` / `ExtendStay` / `ShortenStay` / `POS-...`.
  - `Discount`: Giảm giá `VIP10`, Voucher `PROMO-{CODE}`, giảm giá tay (chỉ `Admin/Manager` mới được thêm dòng `Discount` hoặc `Amount < 0`).
- Công thức bất biến trên Entity `Booking`:
  - `PendingDepositAmount = Sum(Payments where Status == PendingVerification)`
  - `BalanceDue = TotalAmount - PaidAmount`
- Khi lễ tân bấm **Xác nhận cọc** (`PUT /api/bookings/{id}/payments/{paymentId}/verify`): `Booking.VerifyPayment` chuyển `Payment.Status` từ `PendingVerification -> Verified`, cộng `PaidAmount`, nếu đơn đang `Pending` thì tự động chuyển `Confirmed` & tính lại `CheckInDeadlineUtc`, ghi `AuditLog`, gửi Email biên lai & SignalR. Nếu từ chối (`RejectPayment`), chuyển sang `Rejected` kèm lý do và trả `PendingDepositAmount` về 0.

### Luồng 7: Webhook VietQR Tự động (`POST /api/webhooks/vietqr`)
1. Ngân hàng / Cổng SePay / Casso / PayOS gửi POST JSON tới Gateway → `WebhooksController.ReceiveVietQr`.
2. Controller kiểm tra API Key trong header `Authorization: Apikey <secret>` hoặc `X-Webhook-Secret: <secret>` so với `WebhookSettings:VietQrSecret` bằng `CryptographicOperations.FixedTimeEquals` (chống timing attack). Nếu giao dịch là tiền ra (`TransferType == "out"`), bỏ qua an toàn.
3. `ProcessVietQrWebhookCommandHandler` kiểm tra bảng `ProcessedWebhooks` (`Provider + ExternalTransactionId` unique) — nếu đã xử lý trả ngay `AlreadyProcessed = true` (Idempotent, không cộng tiền lần 2).
4. Dùng Regex `BK-\d{8}-[A-Z0-9]{4,8}` trích xuất `BookingCode` từ nội dung chuyển khoản.
5. Trong SQL Transaction:
   - Nếu booking có khoản `PendingVerification` khớp số tiền (hoặc nhỏ hơn/bằng số tiền nhận), gọi `booking.VerifyPayment(..., "vietqr-webhook")`.
   - Nếu khách chuyển thẳng chưa khai báo trước và `BalanceDue > 0`, tự tạo `Payment(PaymentMethod.VietQr, PaymentType.Deposit, Status = Verified)` và tự `booking.Confirm(...)` nếu đang `Pending`.
   - Lưu bản ghi vào `ProcessedWebhooks`, ghi `AuditLog` (`VietQrWebhookAutoVerified`), commit transaction → bắn SignalR `PaymentAutoVerified` + xếp hàng gửi Email biên lai.
6. Admin/Manager có thể thử nghiệm ngay trong giao diện bằng endpoint `POST /api/webhooks/vietqr/simulate`.

### Luồng 8: Vận hành Lưu trú (Check-In, Đổi phòng, Gia hạn, Trả phòng sớm, Check-Out)
- **Check-in (`PUT /api/bookings/{id}/check-in`):** Bắt buộc đơn đang `Confirmed`, nhập `IdentityNumber` (CCCD/Passport), kiểm tra cửa sổ Check-in (`IClock`), chuyển Booking → `CheckedIn` và Room → `Occupied`.
- **Đổi phòng (`ChangeRoomCommand`):** Xin khóa `UPDLOCK/HOLDLOCK` cho cả phòng cũ và phòng mới theo thứ tự tăng dần; kiểm tra `MaxOccupancy` phòng mới; hỗ trợ `ApplyPriceDifference` (nâng hạng miễn phí giữ nguyên `PricePerNight`, hoặc tính chênh lệch cho số đêm còn lại từ ngày đổi trở đi thành dòng `Adjustment`); trả phòng cũ thành `Dirty` (hoặc `Available` nếu chưa Check-in) và chuyển phòng mới thành `Occupied`.
- **Gia hạn (`ExtendStayCommand`):** Kiểm tra phòng có bị trùng lịch đặt kế tiếp ở khoảng ngày mở rộng không; tính thêm tiền đêm theo `PricePerNight` hiện tại (có tính lại tỷ lệ VIP) và thêm `Adjustment`.
- **Trả phòng sớm (`EarlyCheckOutCommand`) & Check-out (`CheckOutBookingCommand`):** Hỗ trợ cộng thêm POS/Minibar tại quầy, thu tất toán (`Settlement`) hoặc hoàn tiền thừa (`Refund`) khi `BalanceDue < 0`. Chặn cứng Check-out nếu `PendingDepositAmount > 0` hoặc `BalanceDue != 0` trừ khi `Admin/Manager` bật `AllowUnpaidCheckOut = true` (khi đó bắt buộc ghi `AuditLog`). Sau Check-out, phòng chuyển sang `Dirty`.

### Luồng 9: Nhà hàng POS (`FoodOrderService`) & Đồng bộ Ghi nợ về phòng
1. Thu ngân/Phục vụ tạo đơn trên `PosWorkspaceView.tsx` → `POST /api/pos/orders` (hỗ trợ giảm giá, chọn `Cash` hoặc `ChargeToRoom` kèm `RoomId` / `BookingId` / `RoomNumber`).
2. `PosOrder` tạo `OrderCode` theo ngày VN (`POS-YYYYMMDD-XXXXXX`), tính `SubTotal - Discount = TotalAmount`.
3. Nếu chọn `ChargeToRoom`:
   - `FoodOrderService` phát `PosOrderChargedEvent` lên RabbitMQ Exchange `asa_pms.pos.exchange`.
   - Nếu RabbitMQ gặp sự cố, `HotelChargeFallbackClient` tự động gọi HTTP `POST /api/pos-sync/room-charge` sang `Hotel.API` (dùng Shared Service JWT). Nếu cả 2 lỗi, `SyncStatus` chuyển thành `FailedSync` để Admin có thể bấm **Thử đồng bộ lại** (`POST /api/pos/orders/{id}/retry-sync`).
4. Ở `HotelService`, `PosRoomChargeConsumer` (hoặc `PosSyncController`) chạy `ApplyPosRoomChargeCommandHandler` → kiểm tra bảng Inbox `ProcessedMessages` (`OrderId` là Unique Key) chống cộng trùng → gọi `booking.AddFolioItem(PosCharge)`.
5. Quản lý bếp theo chu trình `Pending -> Preparing -> Served -> Completed`. Đơn `ChargeToRoom` đã phát sự kiện (`Published`) bị chặn hủy để tránh lệch sổ cái.

### Luồng 10: Guest CRM & Hồ sơ khách lưu trú
- Mỗi lần đặt phòng, `Guests.GetByPhoneAsync` chuẩn hóa SĐT về đầu `0` (`+84xxx -> 0xxx`) để tránh trùng lặp hồ sơ.
- Nếu đã tồn tại, `SyncContactFromBooking` tự động cập nhật họ tên/email mới nhất mà không ghi đè CCCD/VIP/Ghi chú nội bộ.
- Tại `GuestsWorkspaceView.tsx`, nhân viên tìm kiếm khách, gắn cờ **VIP** (`IsVip = true`), chỉnh sửa CCCD/Hộ chiếu (`IdentityType`, `IdentityNumber` có unique filtered index), quốc tịch, ngày sinh, và xem toàn bộ lịch sử các lần lưu trú của khách.

### Luồng 11: Nhật ký kiểm toán (`AuditLog`) chống thất thoát nội bộ
- Các thao tác nhạy cảm tự động lưu bản ghi vào `AuditLogs` (`ActorName`, `ActorRole`, `Action`, `EntityType`, `EntityId`, `Summary`, `OccurredAtUtc`) trong cùng transaction:
  - `FolioDiscountApplied` (`AddFolioItem` khi giảm giá hoặc số tiền âm)
  - `PaymentVerified` & `PaymentRejected`
  - `VietQrWebhookAutoVerified` & `VietQrWebhookIgnored`
  - `UnpaidCheckOutAllowed` (`CheckOut` công nợ)
  - `BookingCancelled`
  - `RoomPriceChanged` (`UpdateRoom` đổi giá)
  - `PromoCodeCreated` & `PromoCodeToggled`
  - `UserActivated`, `UserDeactivated`, `UserRoleChanged`, `UserPasswordReset`
- Chỉ `Admin` và `Manager` truy cập được `GET /api/audit-logs` và tab **Nhật ký kiểm toán**.

### Luồng 12: Báo cáo doanh thu & Hàng đợi Email bất đồng bộ
- **Báo cáo (`GET /api/reports/revenue`):** `ReportReadRepository` tổng hợp doanh thu tiền phòng, phụ thu POS, giảm giá, thực thu, công nợ, phân bổ theo phương thức thanh toán và chuỗi doanh thu từng ngày theo khoảng thời gian VN (`Admin/Manager`).
- **Email Queue (`BackgroundEmailService`):** Dùng `System.Threading.Channels` (`Channel<EmailMessage>`) xử lý bất đồng bộ gửi Email xác nhận đặt phòng, biên lai duyệt cọc, hóa đơn Check-out và thông báo hủy đơn. Nếu chưa cấu hình SMTP, dịch vụ chạy ở chế độ Safe Log (không làm sập luồng chính) và báo trạng thái qua `GET /api/auth/email-status`.

### Luồng 13: Đồng bộ Realtime qua SignalR (`/hubs/hotel`)
- Khi nhân viên đăng nhập, `useHotelRealtime.ts` kết nối tới `/hubs/hotel` (qua Gateway và Nginx proxy nâng cấp WebSocket) kèm `accessTokenFactory` đọc token mới nhất.
- `HotelHubs` xác thực `[Authorize(Roles = "Admin,Manager,Receptionist")]` và đưa kết nối vào nhóm `"Staff"`.
- Mọi sự kiện `BookingChanged` (đặt online mới, xác nhận cọc, Webhook tự duyệt, check-in, check-out...) và `DepositSubmitted` được phát về nhóm `"Staff"`, giúp giao diện tự `invalidateQueries` (Rack, Timeline, Bookings, Folio, AuditLog) và hiện Toast cảnh báo tức thời mà không cần F5.

### Luồng 14: Triển khai Production & Kiểm thử tự động
- **Docker Production (`docker-compose.prod.yml`):** Điều phối 7 container (`sqlserver`, `rabbitmq`, `hotel-api`, `foodorder-api`, `api-gateway`, `webclient`, `cloudflared`). Khi khởi chạy, cả 2 API tự `MigrateAsync()`, seed danh mục/Admin Production an toàn, và phục vụ qua `Nginx` + `Cloudflare Named Tunnel`.
- **Kiểm thử tự động:**
  - `AsaPms.BackendTests`: 48 test bao gồm Domain rules (18 test), MediatR Application E2E (20 test), FoodOrder POS & Cross-Service Contract/JWT (9 test), và SQL Server LocalDB Integration kiểm chứng thật `MigrateAsync`, Stored Procedure, `UPDLOCK/HOLDLOCK`, `RowVersion` và 3 bảng mới (1 suite tổng hợp).
  - `WebClient/tests/*`: 21 unit test Node test runner kiểm tra cấu hình Gateway/Docker/JWT, format tiền/ngày, Yup schemas, Redux slices và API helpers.
  - `Tests/run-e2e-api-tests.mjs`: Kịch bản Node kiểm thử luồng sống xuyên qua `ApiGateway` thật.

---

## PHẦN 4: GIẢI THÍCH CHI TIẾT TỪNG FILE MỘT — PHẦN A (ROOT, DEVOPS, GATEWAY & BACKEND SERVICES)

### 4.1. Thư mục gốc, Docker, Deploy & Tài liệu điều phối (`Root` & `conductor/`)

| STT | Đường dẫn file | Giải thích vai trò & logic |
| :--- | :--- | :--- |
| 1 | `.dockerignore` | Loại trừ `bin/`, `obj/`, `node_modules/`, `.git/` khi build Docker context giúp image nhẹ và build nhanh. |
| 2 | `.env` | Biến môi trường cục bộ dùng cho Docker Compose (SA password, JWT secret, Cloudflare tunnel token, cổng port). |
| 3 | `.env.example` | File mẫu biến môi trường an toàn (placeholder) hướng dẫn cấu hình khi triển khai server mới. |
| 4 | `DEPLOY.md` | Hướng dẫn triển khai Docker Production 6–7 container, healthcheck, bảo mật Production và RabbitMQ Management. |
| 5 | `docker-compose.prod.yml` | Định nghĩa stack Docker Production gồm `sqlserver`, `rabbitmq`, `hotel-api`, `foodorder-api`, `api-gateway`, `webclient`, `cloudflared` kèm healthcheck và volume bền vững. |
| 6 | `bao-cao-tien-do.csv` | Bảng CSV theo dõi tiến độ các module/hạng mục phát triển của đồ án. |
| 7 | `conductor/index.md` | Chỉ mục trung tâm điều phối tài liệu kỹ thuật & track của Conductor. |
| 8 | `conductor/product.md` | Mô tả tầm nhìn sản phẩm, đối tượng người dùng (Lễ tân, Quản lý, Khách đặt phòng) và mục tiêu nghiệp vụ ASA PMS. |
| 9 | `conductor/product-guidelines.md` | Quy chuẩn UX/UI (Forest Sanctuary aesthetic, thuật ngữ tiếng Việt chuẩn khách sạn, quy tắc phản hồi). |
| 10 | `conductor/tech-stack.md` | Danh sách ngăn xếp công nghệ chuẩn (.NET 8, YARP, EF Core, Dapper, React 19, Vite, Tailwind, SignalR, SQL Server, RabbitMQ). |
| 11 | `conductor/tracks.md` | Sổ đăng ký các track tính năng/sửa lỗi và trạng thái hoàn thành. |
| 12 | `conductor/workflow.md` | Quy trình phát triển, TDD, kiểm thử và commit chuẩn của dự án. |
| 13 | `conductor/code_styleguides/general.md` | Quy ước code chung (clean code, đặt tên, xử lý lỗi rõ ràng). |
| 14 | `conductor/code_styleguides/csharp.md` | Quy chuẩn code C# (.NET 8, nullable, async/await, DDD entity encapsulation). |
| 15 | `conductor/code_styleguides/html-css.md` | Quy chuẩn HTML/CSS/Tailwind responsive và accessibility. |
| 16 | `conductor/code_styleguides/javascript.md` | Quy chuẩn JavaScript ESM cho test/script. |
| 17 | `conductor/code_styleguides/typescript.md` | Quy chuẩn TypeScript strict mode, typing API & Redux. |
| 18 | `conductor/archive/guest_self_cancel_hold_20261130/index.md` | Chỉ mục lưu trữ track tính năng tự hủy & giữ chỗ cho khách hàng. |
| 19 | `conductor/archive/guest_self_cancel_hold_20261130/metadata.json` | Siêu dữ liệu trạng thái của track `guest_self_cancel_hold_20261130`. |
| 20 | `conductor/archive/guest_self_cancel_hold_20261130/spec.md` | Đặc tả yêu cầu tính năng khách tự hủy đơn online và hạn giữ chỗ. |
| 21 | `conductor/archive/guest_self_cancel_hold_20261130/plan.md` | Kế hoạch triển khai chi tiết từng bước của track `guest_self_cancel_hold_20261130`. |

---

### 4.2. API Gateway (`ApiGateway/`)

| STT | Đường dẫn file | Giải thích vai trò & logic |
| :--- | :--- | :--- |
| 22 | `ApiGateway/ApiGateway.csproj` | File project .NET 8 cấu hình package `Yarp.ReverseProxy`. |
| 23 | `ApiGateway/ApiGateway.csproj.user` | Thiết lập cá nhân hóa IDE cho `ApiGateway`. |
| 24 | `ApiGateway/ApiGateway.slnx` | Solution file mới của project `ApiGateway`. |
| 25 | `ApiGateway/Program.cs` | Cấu hình CORS động (`AllowedOriginsCsv`), `ForwardedHeaders`, Healthcheck `/health`, và 2 chính sách RateLimiter (`strict-auth` phân vùng theo `IP + Path`, `standard-api` 120 req/phút). |
| 26 | `ApiGateway/appsettings.json` | Cấu hình cụm đích YARP (`hotel-cluster` → `:5100`, `pos-cluster` → `:5200`) và toàn bộ route `/api/auth`, `/api/rooms`, `/api/bookings`, `/api/guests`, `/api/pos`, `/api/users`, `/api/reports`, `/api/audit-logs`, `/api/promos`, `/api/webhooks`, `/hubs/{**catch-all}`. |
| 27 | `ApiGateway/appsettings.Development.json` | Cấu hình log mức Development cho `ApiGateway`. |
| 28 | `ApiGateway/Dockerfile` | Multi-stage Dockerfile build và chạy `ApiGateway.dll` trên port `8080`. |
| 29 | `ApiGateway/Properties/launchSettings.json` | Cấu hình profile chạy cục bộ trên `http://localhost:5000`. |

---

### 4.3. Dịch vụ Nhà hàng POS (`Services/FoodOrderService/`)

| STT | Đường dẫn file | Giải thích vai trò & logic |
| :--- | :--- | :--- |
| 30 | `Services/FoodOrderService/FoodOrder.API/FoodOrder.API.csproj` | Project .NET 8 Web API tham chiếu EF Core SQL Server, JWT Bearer, RabbitMQ.Client. |
| 31 | `Services/FoodOrderService/FoodOrder.API/FoodOrder.API.csproj.user` | Thiết lập IDE cục bộ cho `FoodOrder.API`. |
| 32 | `Services/FoodOrderService/FoodOrder.API/FoodOrder.API.slnx` | Solution file của `FoodOrder.API`. |
| 33 | `Services/FoodOrderService/FoodOrder.API/Program.cs` | Đăng ký `PosDbContext`, Shared JWT Authentication (khớp Secret/Issuer/Audience với `Hotel.API`), RabbitMQ producer, `HotelChargeFallbackClient`, Migration & `PosDbInitializer` khi khởi động, và `/health`. |
| 34 | `Services/FoodOrderService/FoodOrder.API/appsettings.json` | Chuỗi kết nối `PosDbConnection`, `JwtSettings`, `RabbitMq`, và `HotelService:BaseUrl`. |
| 35 | `Services/FoodOrderService/FoodOrder.API/appsettings.Development.json` | Thiết lập log Development cho POS service. |
| 36 | `Services/FoodOrderService/FoodOrder.API/Dockerfile` | Multi-stage Dockerfile đóng gói `FoodOrder.API` chạy trên port `8080`. |
| 37 | `Services/FoodOrderService/FoodOrder.API/FoodOrder.API.http` | File `.http` test nhanh các endpoint POS trên Visual Studio / VS Code. |
| 38 | `Services/FoodOrderService/FoodOrder.API/Properties/launchSettings.json` | Cấu hình chạy cục bộ trên `http://localhost:5200`. |
| 39 | `Services/FoodOrderService/FoodOrder.API/Entities/MenuItem.cs` | Entity món ăn/đồ uống/dịch vụ nhà hàng (Code, Name, Category, Description, Price, IsAvailable) kèm guard validation giá và trạng thái. |
| 40 | `Services/FoodOrderService/FoodOrder.API/Entities/PosOrder.cs` | Aggregate đơn POS (`PosOrder` + `PosOrderItem`), sinh `OrderCode` theo ngày VN (`POS-YYYYMMDD-...`), trạng thái bếp (`Pending -> Preparing -> Served -> Completed`), phương thức (`Cash`, `ChargeToRoom`), `SyncStatus`, chặn hủy đơn đã phát ghi nợ về phòng. |
| 41 | `Services/FoodOrderService/FoodOrder.API/DTOs/PosDtos.cs` | Các DTO request/response POS (`CreatePosOrderRequest`, `PublicMenuItemDto`, `PosSummaryResponse`, `PosTopDishDto`...). |
| 42 | `Services/FoodOrderService/FoodOrder.API/Controllers/PosController.cs` | API `GET /api/pos/menu/public`, `GET /api/pos/menu`, `GET /api/pos/orders`, `GET /api/pos/summary`, `POST /api/pos/orders` (tạo đơn + phát RabbitMQ / gọi Fallback), cập nhật trạng thái bếp, hủy đơn và retry sync. |
| 43 | `Services/FoodOrderService/FoodOrder.API/Messaging/PosOrderChargedEvent.cs` | Contract sự kiện tích hợp giữa `FoodOrderService` và `HotelService` khi ghi nợ đơn POS về phòng. |
| 44 | `Services/FoodOrderService/FoodOrder.API/Messaging/RabbitMqProducer.cs` | Kết nối RabbitMQ bền vững, khai báo exchange `asa_pms.pos.exchange` và publish `PosOrderChargedEvent` (persistent message). |
| 45 | `Services/FoodOrderService/FoodOrder.API/Messaging/HotelChargeFallbackClient.cs` | HTTP client dự phòng gọi trực tiếp `POST /api/pos-sync/room-charge` của `Hotel.API` kèm Bearer token khi RabbitMQ mất kết nối. |
| 46 | `Services/FoodOrderService/FoodOrder.API/Middleware/PosExceptionMiddleware.cs` | Chuẩn hóa mọi ngoại lệ ở `FoodOrder.API` thành JSON HTTP 400/401/403/404/409/500 thân thiện. |
| 47 | `Services/FoodOrderService/FoodOrder.API/Data/PosDbContext.cs` | `DbContext` cho `ASA_PosDb` cấu hình `MenuItems`, `PosOrders`, `PosOrderItems`, decimal precision và unique index. |
| 48 | `Services/FoodOrderService/FoodOrder.API/Data/Migrations/20261126023019_InitialPosDb.cs` | Migration khởi tạo bảng `MenuItems`, `PosOrders`, `PosOrderItems`. |
| 49 | `Services/FoodOrderService/FoodOrder.API/Data/Migrations/20261126023019_InitialPosDb.Designer.cs` | Metadata snapshot EF Core cho migration `InitialPosDb`. |
| 50 | `Services/FoodOrderService/FoodOrder.API/Data/Migrations/20261126181450_UpgradePosRestaurantFeatures.cs` | Migration nâng cấp tính năng nhà hàng (giảm giá, số bàn, tên khách, trạng thái bếp & đồng bộ `SyncStatus`). |
| 51 | `Services/FoodOrderService/FoodOrder.API/Data/Migrations/20261126181450_UpgradePosRestaurantFeatures.Designer.cs` | Metadata snapshot EF Core cho migration `UpgradePosRestaurantFeatures`. |
| 52 | `Services/FoodOrderService/FoodOrder.API/Data/Migrations/PosDbContextModelSnapshot.cs` | Model snapshot hiện tại của `PosDbContext`. |
| 53 | `Services/FoodOrderService/FoodOrder.API/Data/Migrations/PosDbInitializer.cs` | Seed sẵn thực đơn mẫu ASA Ocean Dining (món chính, đồ uống, minibar, spa) nếu DB trống. |

---

### 4.4. Dịch vụ Khách sạn Cốt lõi (`Services/HotelService/`)

#### 4.4.1. Solution & Tầng Domain (`Hotel.Domain/`)

| STT | Đường dẫn file | Giải thích vai trò & logic |
| :--- | :--- | :--- |
| 54 | `Services/HotelService/ASA_PMS.HotelService.sln` | File Solution gom 4 project: `Hotel.Domain`, `Hotel.Application`, `Hotel.Infrastructure`, `Hotel.API`. |
| 55 | `Services/HotelService/Hotel.Domain/Hotel.Domain.csproj` | Project .NET 8 thuần túy (zero external dependencies) chứa mô hình nghiệp vụ lõi. |
| 56 | `Services/HotelService/Hotel.Domain/Common/BaseEntity.cs` | Lớp cơ sở chứa `Id` (`Guid`), `CreatedAt`, `UpdateAt`, `IsDeleted` (Soft Delete), hàm `MarkAsUpdated()`, `SoftDelete()`. |
| 57 | `Services/HotelService/Hotel.Domain/Entities/AppUser.cs` | Tài khoản nhân viên (`UserName`, `PasswordHash`, `FullName`, `Role` trong `Admin/Manager/Receptionist`, `IsActive`) với hành vi `Activate`, `Deactivate`, `UpdateRole`, `ChangePassword`. |
| 58 | `Services/HotelService/Hotel.Domain/Entities/AuditLog.cs` | Bản ghi kiểm toán bất biến (`ActorName`, `ActorRole`, `Action`, `EntityType`, `EntityId`, `Summary`, `MetadataJson`, `OccurredAtUtc`) phục vụ chống thất thoát nội bộ. |
| 59 | `Services/HotelService/Hotel.Domain/Entities/Booking.cs` | Aggregate Root quan trọng nhất của PMS: quản lý vòng đời đặt phòng, tự tạo dòng `RoomCharge`, tính `PendingDepositAmount` & `BalanceDue`, kiểm tra Late Arrival `CheckInGuest`, `CheckOutGuest` (guard nợ & cọc chờ duyệt), `ChangeRoom`, `ExtendStay`, `ShortenStay`, `ExtendHold`, `CancelAsNoShow`, `ApplyVipBenefits`, `AddFolioItem`, `RecordPayment`, `VerifyPayment`, `RejectPayment`, `RowVersion`. |
| 60 | `Services/HotelService/Hotel.Domain/Entities/FolioItem.cs` | Một dòng chi phí/giảm giá trong sổ cái (`Type`, `Description`, `Amount`, `ReferenceCode`, `CreatedBy`); bắt buộc `Discount` phải mang dấu âm. |
| 61 | `Services/HotelService/Hotel.Domain/Entities/Guest.cs` | Hồ sơ khách hàng CRM (`FullName`, `Phone` chuẩn hóa, `Email`, `IdentityType`, `IdentityNumber`, `Nationality`, `DateOfBirth`, `IsVip`, `Notes`, `PasswordHash` cho đăng nhập Guest Portal). |
| 62 | `Services/HotelService/Hotel.Domain/Entities/Payment.cs` | Giao dịch thanh toán/đặt cọc/hoàn tiền (`Amount`, `Method`, `Type`, `Status = Verified/PendingVerification/Rejected`, `TransactionRef`, `RecordedBy`, `VerifiedBy`, `VerifiedAtUtc`). |
| 63 | `Services/HotelService/Hotel.Domain/Entities/PromoCode.cs` | Entity Voucher khuyến mãi (`Code`, `DiscountType`, `DiscountValue`, `MaxDiscountAmount`, `MinOrderAmount`, `ValidFromUtc..ValidToUtc`, `MaxUses`, `CurrentUses`, `IsActive`, `RowVersion`) với hàm `ValidateEligibility`, `CalculateDiscount`, `Redeem`, `ToggleActive`. |
| 64 | `Services/HotelService/Hotel.Domain/Entities/RefreshToken.cs` | Token làm mới phiên đăng nhập lưu `TokenHash`, `ExpiresAtUtc`, `RevokedAtUtc`, `ReplacedByTokenHash` phục vụ Refresh Token Rotation. |
| 65 | `Services/HotelService/Hotel.Domain/Entities/Room.cs` | Phòng vật lý (`RoomNumber`, `Floor`, `RoomTypeId`, `BasePricePerNight`, `Status`, `RowVersion`) cùng state machine `CheckIn`, `CheckOut`, `MarkAsClean`, `StartMaintenance`, `FinishMaintenance`, `UpdateDetails`. |
| 66 | `Services/HotelService/Hotel.Domain/Entities/RoomType.cs` | Hạng phòng (`Code` viết hoa duy nhất, `Name`, `MaxOccupancy`, `DefaultPricePerNight`). |
| 67 | `Services/HotelService/Hotel.Domain/Enums/BookingStatus.cs` | Enum trạng thái đơn: `Pending = 1`, `Confirmed = 2`, `CheckedIn = 3`, `CheckedOut = 4`, `Cancelled = 5`, `NoShow = 6`. |
| 68 | `Services/HotelService/Hotel.Domain/Enums/DiscountType.cs` | Enum loại voucher: `Percent = 1`, `FixedAmount = 2`. |
| 69 | `Services/HotelService/Hotel.Domain/Enums/FolioItemType.cs` | Enum khoản mục sổ cái: `RoomCharge`, `PosCharge`, `Minibar`, `ServiceFee`, `Discount`, `Adjustment`. |
| 70 | `Services/HotelService/Hotel.Domain/Enums/IdentityType.cs` | Enum loại giấy tờ tùy thân: `CCCD`, `Passport`, `DriverLicense`, `Other`. |
| 71 | `Services/HotelService/Hotel.Domain/Enums/PaymentMethod.cs` | Enum phương thức thanh toán: `Cash`, `Card`, `BankTransfer`, `VietQr`. |
| 72 | `Services/HotelService/Hotel.Domain/Enums/PaymentStatus.cs` | Enum trạng thái xác minh giao dịch: `Verified = 1`, `PendingVerification = 2`, `Rejected = 3`. |
| 73 | `Services/HotelService/Hotel.Domain/Enums/PaymentType.cs` | Enum loại giao dịch tiền: `Deposit`, `Settlement`, `Refund`. |
| 74 | `Services/HotelService/Hotel.Domain/Enums/RoomStatus.cs` | Enum trạng thái phòng: `Available`, `Occupied`, `Dirty`, `Maintenance`. |
| 75 | `Services/HotelService/Hotel.Domain/Exceptions/ConcurrencyException.cs` | Ngoại lệ khi xảy ra xung đột cập nhật đồng thời (`RowVersion` mismatch → HTTP 409). |
| 76 | `Services/HotelService/Hotel.Domain/Exceptions/DomainException.cs` | Ngoại lệ vi phạm luật nghiệp vụ Domain (HTTP 400). |
| 77 | `Services/HotelService/Hotel.Domain/Interfaces/IGenericRepository.cs` | Interface CRUD cơ bản `GetByIdAsync`, `GetAllAsync`, `AddAsync`, `Update`, `Remove`. |
| 78 | `Services/HotelService/Hotel.Domain/Interfaces/IAuditLogRepository.cs` | Interface tìm kiếm & lọc `AuditLog` theo action, keyword, khoảng thời gian. |
| 79 | `Services/HotelService/Hotel.Domain/Interfaces/IBookingRepository.cs` | Interface truy vấn trùng lịch, `GetWithFolioAsync`, `GetByCodeWithFolioAsync`, `LockRoomsForBookingAsync` (`UPDLOCK/HOLDLOCK`), `GetExpiredUnpaidBookingsAsync`. |
| 80 | `Services/HotelService/Hotel.Domain/Interfaces/IGuestRepository.cs` | Interface tìm khách theo SĐT chuẩn hóa, tìm kiếm CRM, lịch sử lưu trú và chi tiết khách. |
| 81 | `Services/HotelService/Hotel.Domain/Interfaces/IPromoCodeRepository.cs` | Interface lấy Voucher theo `Code` và kiểm tra trùng mã. |
| 82 | `Services/HotelService/Hotel.Domain/Interfaces/IRefreshTokenRepository.cs` | Interface truy vấn theo `TokenHash` và thu hồi toàn bộ token theo `UserId`. |
| 83 | `Services/HotelService/Hotel.Domain/Interfaces/IRoomRepository.cs` | Interface kiểm tra trùng số phòng `RoomNumber`. |
| 84 | `Services/HotelService/Hotel.Domain/Interfaces/IRoomTypeRepository.cs` | Interface kiểm tra trùng mã hạng phòng `Code`. |
| 85 | `Services/HotelService/Hotel.Domain/Interfaces/IUnitOfWork.cs` | Điều phối toàn bộ repository + Transaction (`BeginTransactionAsync`, `CommitTransactionAsync`, `RollbackTransactionAsync`, `SaveChangesAsync`). |
| 86 | `Services/HotelService/Hotel.Domain/Interfaces/IUserRepository.cs` | Interface tìm nhân viên theo `UserName` và kiểm tra tồn tại tài khoản. |

#### 4.4.2. Tầng Application (`Hotel.Application/`)

| STT | Đường dẫn file | Giải thích vai trò & logic |
| :--- | :--- | :--- |
| 87 | `Services/HotelService/Hotel.Application/Hotel.Application.csproj` | Project .NET 8 cấu hình MediatR, FluentValidation, tham chiếu `Hotel.Domain`. |
| 88 | `Services/HotelService/Hotel.Application/DependencyInjection.cs` | Đăng ký MediatR handlers, toàn bộ FluentValidation validators và `ValidationBehavior` pipeline. |
| 89 | `Services/HotelService/Hotel.Application/Common/Behaviors/ValidationBehavior.cs` | MediatR pipeline behavior tự động chặn và ném `ValidationException` trước khi handler thực thi. |
| 90 | `Services/HotelService/Hotel.Application/Common/Exceptions/ConflictException.cs` | Ngoại lệ trùng dữ liệu / xung đột ràng buộc (HTTP 409). |
| 91 | `Services/HotelService/Hotel.Application/Common/Exceptions/NotFoundException.cs` | Ngoại lệ không tìm thấy tài nguyên (HTTP 404). |
| 92 | `Services/HotelService/Hotel.Application/Common/Exceptions/UnauthorizedException.cs` | Ngoại lệ sai thông tin xác thực hoặc token không hợp lệ (HTTP 401). |
| 93 | `Services/HotelService/Hotel.Application/Common/Interfaces/IBookingNotificationService.cs` | Interface xếp hàng gửi 4 loại email đặt phòng (Confirmation, PaymentReceipt, CheckOutInvoice, Cancelled). |
| 94 | `Services/HotelService/Hotel.Application/Common/Interfaces/IBookingReadRepository.cs` | Interface Dapper read-side cho danh sách Booking, Lookup công khai và Timeline. |
| 95 | `Services/HotelService/Hotel.Application/Common/Interfaces/IClock.cs` | Trừu tượng thời gian chuẩn hóa `UtcNow`, `HotelLocalNow`, `HotelToday` (UTC+7). |
| 96 | `Services/HotelService/Hotel.Application/Common/Interfaces/ICurrentUserService.cs` | Trừu tượng thông tin người dùng hiện tại từ HTTP JWT (`UserId`, `UserName`, `Role`, `IsAuthenticated`). |
| 97 | `Services/HotelService/Hotel.Application/Common/Interfaces/IEmailService.cs` | Interface gửi Email bất đồng bộ (`EmailMessage`) và đọc trạng thái SMTP (`IEmailStatusReader`). |
| 98 | `Services/HotelService/Hotel.Application/Common/Interfaces/IJwtTokenGenerator.cs` | Interface phát hành JWT Access Token cho nhân viên (`AppUser`) và khách hàng (`Guest`). |
| 99 | `Services/HotelService/Hotel.Application/Common/Interfaces/IPasswordHasher.cs` | Interface băm & xác minh mật khẩu (BCrypt). |
| 100 | `Services/HotelService/Hotel.Application/Common/Interfaces/IPosChargeSyncService.cs` | Interface idempotent đồng bộ sự kiện cước POS sang bảng `ProcessedMessages`. |
| 101 | `Services/HotelService/Hotel.Application/Common/Interfaces/IPricingService.cs` | Interface tính phụ thu cuối tuần động (`StayPricingBreakdown`). |
| 102 | `Services/HotelService/Hotel.Application/Common/Interfaces/IRealtimeNotifier.cs` | Interface bắn thông báo SignalR `NotifyBookingChangedAsync` và `NotifyDepositSubmittedAsync`. |
| 103 | `Services/HotelService/Hotel.Application/Common/Interfaces/IReportReadRepository.cs` | Interface đọc dữ liệu thống kê doanh thu. |
| 104 | `Services/HotelService/Hotel.Application/Common/Interfaces/IRoomReadRepository.cs` | Interface đọc Room Rack (Dapper SP) và phòng trống công khai. |
| 105 | `Services/HotelService/Hotel.Application/Common/Interfaces/IWebhookIdempotencyStore.cs` | Interface kiểm tra/lưu giao dịch Webhook đã xử lý tránh cộng cọc trùng lặp. |
| 106 | `Services/HotelService/Hotel.Application/DTOs/AuditLogDto.cs` | DTO trả về dòng nhật ký kiểm toán. |
| 107 | `Services/HotelService/Hotel.Application/DTOs/BookingSummaryDto.cs` | DTO tóm tắt đơn đặt phòng cho bảng danh sách lễ tân. |
| 108 | `Services/HotelService/Hotel.Application/DTOs/BookingTimelineDto.cs` | DTO thanh lưu trú phục vụ biểu đồ Timeline / Tape Chart. |
| 109 | `Services/HotelService/Hotel.Application/DTOs/FolioDtos.cs` | DTO chi tiết hóa đơn Folio (`BookingFolioDto`, `FolioItemDto`, `PaymentDto`). |
| 110 | `Services/HotelService/Hotel.Application/DTOs/GuestDtos.cs` | DTO khách hàng CRM (`GuestSummaryDto`, `GuestDetailDto`, `GuestStayHistoryDto`, `GuestAccountAuthDto`). |
| 111 | `Services/HotelService/Hotel.Application/DTOs/PromoCodeDto.cs` | DTO cho Voucher (`PromoCodeDto`, `PromoValidationResultDto`, `StayPriceQuoteDto`). |
| 112 | `Services/HotelService/Hotel.Application/DTOs/PublicBookingLookupDto.cs` | DTO tra cứu đơn công khai (tự che 1 phần SĐT bằng `MaskedPhone` để bảo mật). |
| 113 | `Services/HotelService/Hotel.Application/DTOs/RevenueReportDto.cs` | DTO tổng hợp báo cáo doanh thu, phương thức thanh toán và chuỗi ngày. |
| 114 | `Services/HotelService/Hotel.Application/DTOs/RoomRackDto.cs` | DTO sơ đồ phòng (`RoomRackDto`, `RoomTypeDto`, `PublicRoomDto`). |
| 115 | `Services/HotelService/Hotel.Application/Features/Audit/Queries/GetAuditLogsQuery.cs` | Query tìm & lọc danh sách `AuditLog` (giới hạn 1–200 dòng). |
| 116 | `Services/HotelService/Hotel.Application/Features/Auth/Commands/AuthCommandValidators.cs` | FluentValidation rules cho Login, Register, ChangePassword, RefreshToken, Logout. |
| 117 | `Services/HotelService/Hotel.Application/Features/Auth/Commands/ChangePasswordCommand.cs` | Nhân viên đổi mật khẩu kèm kiểm tra mật khẩu cũ và thu hồi các Refresh Token cũ. |
| 118 | `Services/HotelService/Hotel.Application/Features/Auth/Commands/LoginUserCommand.cs` | Đăng nhập nhân viên, xác minh BCrypt, trả về JWT + Refresh Token mới. |
| 119 | `Services/HotelService/Hotel.Application/Features/Auth/Commands/LogoutUserCommand.cs` | Đăng xuất thu hồi Refresh Token (1 phiên hoặc toàn bộ phiên `LogoutAllCommand`). |
| 120 | `Services/HotelService/Hotel.Application/Features/Auth/Commands/RefreshTokenCommand.cs` | Xoay vòng Refresh Token Rotation + phát hiện tái sử dụng token bị thu hồi để khóa toàn bộ phiên. |
| 121 | `Services/HotelService/Hotel.Application/Features/Auth/Commands/RegisterUserCommand.cs` | Đăng ký tài khoản nhân viên mới (chống trùng username). |
| 122 | `Services/HotelService/Hotel.Application/Features/Bookings/Commands/AddFolioItemCommand.cs` | Thêm khoản mục Minibar/Service/Discount/Adjustment vào Folio (chỉ `Admin/Manager` được giảm giá/điều chỉnh âm; tự ghi `AuditLog`). |
| 123 | `Services/HotelService/Hotel.Application/Features/Bookings/Commands/ApplyPosRoomChargeCommand.cs` | Handler cộng cước POS từ RabbitMQ/HTTP vào đơn đang `CheckedIn` (đảm bảo idempotent). |
| 124 | `Services/HotelService/Hotel.Application/Features/Bookings/Commands/BookingCommandValidators.cs` | Validator cho các thao tác Booking (CheckIn, ChangeRoom, ExtendStay, EarlyCheckOut, RecordPayment, CancelPublic, SubmitPublicDeposit). |
| 125 | `Services/HotelService/Hotel.Application/Features/Bookings/Commands/CancelBookingCommand.cs` | Lễ tân hủy đơn chưa Check-in, ghi `AuditLog`, đẩy Email thông báo hủy. |
| 126 | `Services/HotelService/Hotel.Application/Features/Bookings/Commands/CancelExpiredNoShowBookingsCommand.cs` | Handler được Worker nền gọi để chuyển các đơn quá hạn chưa cọc sang `NoShow`. |
| 127 | `Services/HotelService/Hotel.Application/Features/Bookings/Commands/CancelPublicBookingCommand.cs` | Khách hàng tự hủy đơn online bằng `Code + Phone` (bảo vệ chặt chẽ đơn đã/đang cọc). |
| 128 | `Services/HotelService/Hotel.Application/Features/Bookings/Commands/ChangeRoomCommand.cs` | Đổi phòng an toàn deadlock (`UPDLOCK/HOLDLOCK` sorted), check sức chứa, tùy chọn miễn phí hoặc tính chênh lệch giá. |
| 129 | `Services/HotelService/Hotel.Application/Features/Bookings/Commands/CheckInBookingCommand.cs` | Làm thủ tục Check-in (khách nhận phòng, lưu CCCD, đổi phòng sang `Occupied`). |
| 130 | `Services/HotelService/Hotel.Application/Features/Bookings/Commands/CheckOutBookingCommand.cs` | Làm thủ tục Check-out (tùy chọn cộng POS tại quầy, thu tất toán/hoàn dư, check quyền `Admin/Manager` nếu `AllowUnpaidCheckOut`, ghi `AuditLog`, gửi Email hóa đơn & SignalR). |
| 131 | `Services/HotelService/Hotel.Application/Features/Bookings/Commands/ConfirmBookingCommand.cs` | Lễ tân duyệt đơn `Pending -> Confirmed`. |
| 132 | `Services/HotelService/Hotel.Application/Features/Bookings/Commands/CreateBookingCommand.cs` | Tạo đơn đặt phòng (lock `Room`, check overlap, CRM Upsert `Guest`, áp phụ thu cuối tuần `WEEKEND`, quyền lợi `VIP10`, mã `PromoCode`, bắn SignalR & Email). |
| 133 | `Services/HotelService/Hotel.Application/Features/Bookings/Commands/CreateBookingCommandValidator.cs` | Validate SĐT VN, ngày nhận >= `HotelToday`, số khách và `PromoCode`. |
| 134 | `Services/HotelService/Hotel.Application/Features/Bookings/Commands/EarlyCheckOutCommand.cs` | Xử lý trả phòng sớm + điều chỉnh hoàn/cập nhật tiền đêm không sử dụng trên Folio. |
| 135 | `Services/HotelService/Hotel.Application/Features/Bookings/Commands/ExtendBookingHoldCommand.cs` | Gia hạn giữ phòng thêm 1–60 phút (tối đa tích lũy 60 phút). |
| 136 | `Services/HotelService/Hotel.Application/Features/Bookings/Commands/ExtendStayCommand.cs` | Gia hạn thêm ngày lưu trú kèm kiểm tra trùng lịch phòng phía sau. |
| 137 | `Services/HotelService/Hotel.Application/Features/Bookings/Commands/ProcessVietQrWebhookCommand.cs` | Bộ não xử lý Webhook VietQR (Regex tách `BK-...`, check `IWebhookIdempotencyStore`, duyệt cọc chờ hoặc tạo `Payment` mới, tự `Confirm`, bắn SignalR + Email + `AuditLog`). |
| 138 | `Services/HotelService/Hotel.Application/Features/Bookings/Commands/RecordPaymentCommand.cs` | Lễ tân ghi nhận thu tiền hoặc hoàn tiền tại quầy. |
| 139 | `Services/HotelService/Hotel.Application/Features/Bookings/Commands/RejectBookingPaymentCommand.cs` | Từ chối khoản cọc VietQR khai báo sai kèm lý do & ghi `AuditLog`. |
| 140 | `Services/HotelService/Hotel.Application/Features/Bookings/Commands/SubmitPublicDepositCommand.cs` | Khách hàng khai báo đã chuyển khoản VietQR (`PendingVerification`) + bắn SignalR `DepositSubmitted`. |
| 141 | `Services/HotelService/Hotel.Application/Features/Bookings/Commands/VerifyBookingPaymentCommand.cs` | Lễ tân xác minh khoản cọc (`PendingVerification -> Verified`), tự `Confirm`, ghi `AuditLog`, bắn SignalR & Email biên lai. |
| 142 | `Services/HotelService/Hotel.Application/Features/Bookings/Queries/GetBookingFolioQuery.cs` | Lấy toàn bộ chi tiết hóa đơn Folio (chỉ rõ dòng chi phí, thanh toán, số dư). |
| 143 | `Services/HotelService/Hotel.Application/Features/Bookings/Queries/GetBookingsQuery.cs` | Truy vấn danh sách booking theo trạng thái & từ khóa. |
| 144 | `Services/HotelService/Hotel.Application/Features/Bookings/Queries/GetBookingTimelineQuery.cs` | Truy vấn dữ liệu Tape Chart + Validator chặn khoảng xem > 60 ngày. |
| 145 | `Services/HotelService/Hotel.Application/Features/Bookings/Queries/LookupPublicBookingQuery.cs` | Tra cứu đơn công khai theo `BookingCode + Phone`. |
| 146 | `Services/HotelService/Hotel.Application/Features/Guests/Commands/LoginGuestAccountCommand.cs` | Đăng nhập tài khoản thành viên Khách hàng trả về JWT `Role = "Guest"`. |
| 147 | `Services/HotelService/Hotel.Application/Features/Guests/Commands/RegisterGuestAccountCommand.cs` | Đăng ký thành viên Khách hàng (tự liên kết với hồ sơ vãng lai cùng SĐT nếu có). |
| 148 | `Services/HotelService/Hotel.Application/Features/Guests/Commands/UpdateGuestCommand.cs` | Nhân viên cập nhật hồ sơ CRM, CCCD, hạng VIP & ghi chú khách. |
| 149 | `Services/HotelService/Hotel.Application/Features/Guests/Queries/GetGuestDetailQuery.cs` | Xem hồ sơ chi tiết + lịch sử toàn bộ lần lưu trú của 1 khách. |
| 150 | `Services/HotelService/Hotel.Application/Features/Guests/Queries/GetGuestsQuery.cs` | Tìm kiếm danh sách khách hàng CRM. |
| 151 | `Services/HotelService/Hotel.Application/Features/Guests/Queries/GetMyGuestBookingsQuery.cs` | Lấy toàn bộ đơn đặt phòng (kèm số tiền cọc chờ duyệt) của chính khách hàng đang đăng nhập. |
| 152 | `Services/HotelService/Hotel.Application/Features/Promos/Commands/CreatePromoCodeCommand.cs` | Admin/Manager tạo mã giảm giá mới + validator + ghi `AuditLog`. |
| 153 | `Services/HotelService/Hotel.Application/Features/Promos/Commands/TogglePromoCodeCommand.cs` | Bật/tạm khóa mã giảm giá + ghi `AuditLog`. |
| 154 | `Services/HotelService/Hotel.Application/Features/Promos/Queries/GetPromoCodesQuery.cs` | Lấy danh sách toàn bộ mã giảm giá. |
| 155 | `Services/HotelService/Hotel.Application/Features/Promos/Queries/GetStayPriceQuoteQuery.cs` | Báo giá lưu trú chi tiết (Tiền gốc + Phụ thu cuối tuần + VIP + Voucher). |
| 156 | `Services/HotelService/Hotel.Application/Features/Promos/Queries/ValidatePromoCodeQuery.cs` | Kiểm tra nhanh tính hợp lệ & số tiền giảm của 1 mã voucher. |
| 157 | `Services/HotelService/Hotel.Application/Features/Reports/Queries/GetRevenueReportQuery.cs` | Query lấy báo cáo doanh thu theo khoảng ngày VN. |
| 158 | `Services/HotelService/Hotel.Application/Features/Rooms/Commands/CreateRoomCommand.cs` | Tạo phòng vật lý mới (chống trùng số phòng). |
| 159 | `Services/HotelService/Hotel.Application/Features/Rooms/Commands/CreateRoomCommandValidator.cs` | Validate tạo phòng mới (số phòng, tầng, hạng phòng, đơn giá). |
| 160 | `Services/HotelService/Hotel.Application/Features/Rooms/Commands/CreateRoomTypeCommand.cs` | Tạo hạng phòng mới (chống trùng `Code`). |
| 161 | `Services/HotelService/Hotel.Application/Features/Rooms/Commands/DeleteRoomCommand.cs` | Xóa mềm phòng (chặn xóa nếu còn đơn đặt đang hoạt động). |
| 162 | `Services/HotelService/Hotel.Application/Features/Rooms/Commands/MarkRoomCleanedCommand.cs` | Chuyển phòng `Dirty -> Available`. |
| 163 | `Services/HotelService/Hotel.Application/Features/Rooms/Commands/RoomCommandValidators.cs` | Validators cho `CreateRoomType`, `UpdateRoom`, `UpdateRoomType`, `DeleteRoom`. |
| 164 | `Services/HotelService/Hotel.Application/Features/Rooms/Commands/ToggleRoomMaintenanceCommand.cs` | Bật/tắt chế độ bảo trì phòng (tắt bảo trì -> `Dirty`). |
| 165 | `Services/HotelService/Hotel.Application/Features/Rooms/Commands/UpdateRoomCommand.cs` | Cập nhật hạng phòng, tầng, giá phòng (tự ghi `AuditLog` `RoomPriceChanged` nếu đổi giá). |
| 166 | `Services/HotelService/Hotel.Application/Features/Rooms/Commands/UpdateRoomTypeCommand.cs` | Cập nhật tên, sức chứa và giá mặc định của hạng phòng. |
| 167 | `Services/HotelService/Hotel.Application/Features/Rooms/Queries/GetPublicRoomsQuery.cs` | Lấy danh sách phòng khả dụng cho khách hàng tra cứu theo ngày & số khách. |
| 168 | `Services/HotelService/Hotel.Application/Features/Rooms/Queries/GetRoomRackQuery.cs` | Lấy dữ liệu Sơ đồ phòng hiện tại (lọc theo tầng/trạng thái). |
| 169 | `Services/HotelService/Hotel.Application/Features/Rooms/Queries/GetRoomTypesQuery.cs` | Lấy danh sách các hạng phòng. |
| 170 | `Services/HotelService/Hotel.Application/Features/System/Commands/SendTestEmailCommand.cs` | Lệnh cho Admin gửi email kiểm tra cấu hình SMTP. |
| 171 | `Services/HotelService/Hotel.Application/Features/System/Queries/GetEmailStatusQuery.cs` | Kiểm tra SMTP đang cấu hình thật hay chạy chế độ Safe Log. |
| 172 | `Services/HotelService/Hotel.Application/Features/Users/Commands/ResetUserPasswordCommand.cs` | Admin/Manager reset mật khẩu nhân viên, thu hồi mọi Refresh Token & ghi `AuditLog`. |
| 173 | `Services/HotelService/Hotel.Application/Features/Users/Commands/ToggleUserActiveCommand.cs` | Khóa/mở khóa tài khoản nhân viên (chặn tự khóa mình), thu hồi token & ghi `AuditLog`. |
| 174 | `Services/HotelService/Hotel.Application/Features/Users/Commands/UpdateUserRoleCommand.cs` | Đổi vai trò nhân viên (chặn tự đổi quyền mình), thu hồi token & ghi `AuditLog`. |
| 175 | `Services/HotelService/Hotel.Application/Features/Users/Commands/UserCommandValidators.cs` | Validator cho các thao tác quản lý tài khoản nhân sự. |
| 176 | `Services/HotelService/Hotel.Application/Features/Users/Queries/GetUsersQuery.cs` | Lấy danh sách toàn bộ tài khoản nhân viên. |

#### 4.4.3. Tầng Infrastructure (`Hotel.Infrastructure/`)

| STT | Đường dẫn file | Giải thích vai trò & logic |
| :--- | :--- | :--- |
| 177 | `Services/HotelService/Hotel.Infrastructure/Hotel.Infrastructure.csproj` | Project .NET 8 tham chiếu EF Core 8 SqlServer, Dapper, RabbitMQ.Client, BCrypt, JWT. |
| 178 | `Services/HotelService/Hotel.Infrastructure/DependencyInjection.cs` | Đăng ký `HotelDbContext`, Repositories, `UnitOfWork`, `RoomPricingService`, `WebhookIdempotencyStore`, `BackgroundEmailService`, `PosRoomChargeConsumer`, `NoShowCancellationWorker`, `SystemClock`. |
| 179 | `Services/HotelService/Hotel.Infrastructure/Authentication/JwtTokenGenerator.cs` | Sinh JWT ký HMAC-SHA256 dùng chung secret cho Staff & Guest. |
| 180 | `Services/HotelService/Hotel.Infrastructure/Authentication/PasswordHasher.cs` | Cài đặt `BCrypt.Net-Next` hash và verify mật khẩu an toàn. |
| 181 | `Services/HotelService/Hotel.Infrastructure/BackgroundJobs/NoShowCancellationWorker.cs` | `BackgroundService` chạy định kỳ mỗi 60s tự động chuyển đơn quá hạn chưa cọc sang `NoShow`. |
| 182 | `Services/HotelService/Hotel.Infrastructure/Messaging/PosOrderChargedEvent.cs` | Model sự kiện deserialize từ `FoodOrderService`. |
| 183 | `Services/HotelService/Hotel.Infrastructure/Messaging/PosChargeSyncService.cs` | Thực thi atomic check & insert Inbox `ProcessedMessages` + `ApplyPosRoomChargeCommand`. |
| 184 | `Services/HotelService/Hotel.Infrastructure/Messaging/PosRoomChargeConsumer.cs` | `BackgroundService` lắng nghe queue `pos_room_charges_queue` trên RabbitMQ, ACK/NACK về Dead-Letter Queue nếu lỗi dữ liệu. |
| 185 | `Services/HotelService/Hotel.Infrastructure/Notifications/BackgroundEmailService.cs` | Hàng đợi Email dùng `Channel<EmailMessage>`, gửi qua `SmtpClient` nếu cấu hình SMTP hoặc Safe Log nếu chưa có SMTP. |
| 186 | `Services/HotelService/Hotel.Infrastructure/Notifications/BookingNotificationService.cs` | Tạo nội dung HTML email xác nhận đặt phòng, biên lai thanh toán, hóa đơn Check-out và thông báo hủy đơn. |
| 187 | `Services/HotelService/Hotel.Infrastructure/Services/RoomPricingService.cs` | Đọc `PricingSettings:WeekendSurchargePercent` và tính số đêm Thứ 6/Thứ 7 để ra phụ thu cuối tuần động. |
| 188 | `Services/HotelService/Hotel.Infrastructure/Services/WebhookIdempotencyStore.cs` | Lưu/kiểm tra `ProcessedWebhooks` đảm bảo mỗi mã giao dịch ngân hàng chỉ được xử lý đúng 1 lần. |
| 189 | `Services/HotelService/Hotel.Infrastructure/Time/SystemClock.cs` | Cài đặt `IClock` chuyển đổi chuẩn `SE Asia Standard Time` (UTC+7) trên mọi hệ điều hành. |
| 190 | `Services/HotelService/Hotel.Infrastructure/Persistence/HotelDbContext.cs` | `DbContext` chính chứa toàn bộ `DbSet` (`RoomTypes`, `Rooms`, `Bookings`, `FolioItems`, `Payments`, `Guests`, `Users`, `RefreshTokens`, `ProcessedMessages`, `AuditLogs`, `PromoCodes`, `ProcessedWebhooks`). |
| 191 | `Services/HotelService/Hotel.Infrastructure/Persistence/UnitOfWork.cs` | Quản lý Transaction, `SaveChangesAsync`, chuyển lỗi SQL Unique Index (2601/2627) sang `ConflictException` tiếng Việt và `DbUpdateConcurrencyException` sang `ConcurrencyException`. |
| 192 | `Services/HotelService/Hotel.Infrastructure/Persistence/DbInitializer.cs` | Tự `MigrateAsync()`, seed tài khoản (Dev vs Production guard), 10 hạng phòng, 50 phòng vật lý (tầng 1–5) và 2 mã giảm giá mẫu (`ASA10`, `WELCOME200K`). |
| 193 | `Services/HotelService/Hotel.Infrastructure/Persistence/Inbox/ProcessedMessage.cs` | Entity bảng Inbox `ProcessedMessages` chống xử lý trùng sự kiện RabbitMQ theo `OrderId`. |
| 194 | `Services/HotelService/Hotel.Infrastructure/Persistence/Inbox/ProcessedWebhook.cs` | Entity bảng Inbox `ProcessedWebhooks` chống xử lý trùng Webhook VietQR theo `(Provider, ExternalTransactionId)`. |
| 195 | `Services/HotelService/Hotel.Infrastructure/Persistence/Configurations/AppUserConfiguration.cs` | Fluent API cấu hình bảng `Users` (unique filtered index `UserName`, độ dài, query filter `!IsDeleted`). |
| 196 | `Services/HotelService/Hotel.Infrastructure/Persistence/Configurations/AuditLogConfiguration.cs` | Fluent API cấu hình bảng `AuditLogs` (index `OccurredAtUtc`, `Action`, `EntityType`). |
| 197 | `Services/HotelService/Hotel.Infrastructure/Persistence/Configurations/BookingConfiguration.cs` | Fluent API cấu hình bảng `Bookings` (backing field `_folioItems` & `_payments`, `RowVersion`, unique `BookingCode`, index overlap). |
| 198 | `Services/HotelService/Hotel.Infrastructure/Persistence/Configurations/FolioItemConfiguration.cs` | Fluent API bảng `FolioItems` (`ValueGeneratedNever` vì Guid cấp ở Domain, precision `decimal(18,2)`). |
| 199 | `Services/HotelService/Hotel.Infrastructure/Persistence/Configurations/GuestConfiguration.cs` | Fluent API bảng `Guests` (unique filtered index cho `Phone` và `IdentityNumber`, `PasswordHash`). |
| 200 | `Services/HotelService/Hotel.Infrastructure/Persistence/Configurations/PaymentConfiguration.cs` | Fluent API bảng `Payments` (`Status` mặc định 1, `VerifiedBy`, `VerifiedAtUtc`, precision tiền tệ). |
| 201 | `Services/HotelService/Hotel.Infrastructure/Persistence/Configurations/ProcessedMessageConfiguration.cs` | Fluent API bảng `ProcessedMessages` (unique index `OrderId`). |
| 202 | `Services/HotelService/Hotel.Infrastructure/Persistence/Configurations/ProcessedWebhookConfiguration.cs` | Fluent API bảng `ProcessedWebhooks` (unique composite index `Provider + ExternalTransactionId`). |
| 203 | `Services/HotelService/Hotel.Infrastructure/Persistence/Configurations/PromoCodeConfiguration.cs` | Fluent API bảng `PromoCodes` (unique filtered index `Code`, `IsRowVersion()`, decimal precision). |
| 204 | `Services/HotelService/Hotel.Infrastructure/Persistence/Configurations/RefreshTokenConfiguration.cs` | Fluent API bảng `RefreshTokens` (unique filtered index `TokenHash`, FK tới `Users`). |
| 205 | `Services/HotelService/Hotel.Infrastructure/Persistence/Configurations/RoomConfiguration.cs` | Fluent API bảng `Rooms` (unique filtered index `RoomNumber`, `RowVersion`, Restrict FK tới `RoomTypes`). |
| 206 | `Services/HotelService/Hotel.Infrastructure/Persistence/Configurations/RoomTypeConfiguration.cs` | Fluent API bảng `RoomTypes` (unique filtered index `Code`). |
| 207 | `Services/HotelService/Hotel.Infrastructure/Persistence/DapperQueries/RoomReadRepository.cs` | Dapper read-only repository thực thi `sp_GetRoomRack` và truy vấn phòng trống công khai `GetPublicRoomsAsync`. |
| 208 | `Services/HotelService/Hotel.Infrastructure/Persistence/Repositories/GenericRepository.cs` | Repository nền triển khai `IGenericRepository<T>` trên EF Core. |
| 209 | `Services/HotelService/Hotel.Infrastructure/Persistence/Repositories/AuditLogRepository.cs` | Truy vấn/lọc `AuditLogs` mới nhất theo `Action`, từ khóa, khoảng thời gian. |
| 210 | `Services/HotelService/Hotel.Infrastructure/Persistence/Repositories/BookingReadRepository.cs` | Dapper query siêu nhẹ cho danh sách Booking, Public Lookup và `GetTimelineAsync` (Tape Chart). |
| 211 | `Services/HotelService/Hotel.Infrastructure/Persistence/Repositories/BookingRepository.cs` | EF Core repository cho Booking: `HasOverlappingBookingAsync`, `GetWithFolioAsync`, `GetByCodeWithFolioAsync`, `LockRoomsForBookingAsync` (`UPDLOCK/HOLDLOCK`), `GetExpiredUnpaidBookingsAsync`. |
| 212 | `Services/HotelService/Hotel.Infrastructure/Persistence/Repositories/GuestRepository.cs` | Tìm kiếm khách theo SĐT chuẩn hóa VN, tìm kiếm CRM, lịch sử lưu trú chi tiết. |
| 213 | `Services/HotelService/Hotel.Infrastructure/Persistence/Repositories/PromoCodeRepository.cs` | Truy vấn `PromoCode` theo mã chuẩn hóa uppercase và kiểm tra tồn tại. |
| 214 | `Services/HotelService/Hotel.Infrastructure/Persistence/Repositories/RefreshTokenRepository.cs` | Truy vấn token hash kèm User và thu hồi hàng loạt token khi khóa/đổi quyền nhân viên. |
| 215 | `Services/HotelService/Hotel.Infrastructure/Persistence/Repositories/ReportReadRepository.cs` | Tổng hợp dữ liệu báo cáo doanh thu phòng, POS, giảm giá, thanh toán và biểu đồ theo ngày bằng Dapper/EF. |
| 216 | `Services/HotelService/Hotel.Infrastructure/Persistence/Repositories/RoomRepository.cs` | Kiểm tra trùng `RoomNumber`. |
| 217 | `Services/HotelService/Hotel.Infrastructure/Persistence/Repositories/RoomTypeRepository.cs` | Kiểm tra trùng `Code` hạng phòng. |
| 218 | `Services/HotelService/Hotel.Infrastructure/Persistence/Repositories/UserRepository.cs` | Tìm nhân viên theo `UserName` chuẩn hóa lowercase. |
| 219 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261115182311_InitialHotelDb.cs` | Migration 01: Tạo 3 bảng gốc `RoomTypes`, `Rooms`, `Bookings`. |
| 220 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261115182311_InitialHotelDb.Designer.cs` | Snapshot Designer cho Migration 01. |
| 221 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261117160953_AddUsersTable.cs` | Migration 02: Tạo bảng `Users` phân quyền RBAC. |
| 222 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261117160953_AddUsersTable.Designer.cs` | Snapshot Designer cho Migration 02. |
| 223 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261124153536_AddRowVersionConcurrency.cs` | Migration 03: Bổ sung cột `RowVersion` cho `Rooms` & `Bookings` + Stored Procedure `sp_GetRoomRack`. |
| 224 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261124153536_AddRowVersionConcurrency.Designer.cs` | Snapshot Designer cho Migration 03. |
| 225 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261126080911_AddPosChargesAndProcessedMessages.cs` | Migration 04: Thêm cột `PosCharges` và bảng Inbox `ProcessedMessages`. |
| 226 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261126080911_AddPosChargesAndProcessedMessages.Designer.cs` | Snapshot Designer cho Migration 04. |
| 227 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261126082511_UpgradeGuestNameUnicodeAndRoomRackSp.cs` | Migration 05: Nâng cấp `GuestName` lên Unicode `nvarchar` và cập nhật `sp_GetRoomRack`. |
| 228 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261126082511_UpgradeGuestNameUnicodeAndRoomRackSp.Designer.cs` | Snapshot Designer cho Migration 05. |
| 229 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261126180205_AddBookingHoldAndNoShowFields.cs` | Migration 06: Thêm `CheckInDeadlineUtc`, `HoldExtensionMinutes`, `HoldNote` chống No-show. |
| 230 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261126180205_AddBookingHoldAndNoShowFields.Designer.cs` | Snapshot Designer cho Migration 06. |
| 231 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261130160406_AddGuestCrmAndOccupancyFields.cs` | Migration 07: Tạo bảng `Guests`, khóa ngoại `GuestId` và `Adults`/`Children`/`SpecialRequests`. |
| 232 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261130160406_AddGuestCrmAndOccupancyFields.Designer.cs` | Snapshot Designer cho Migration 07. |
| 233 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261130193521_AddFolioLedgerAndPayments.cs` | Migration 08: Tạo bảng `FolioItems` & `Payments`, backfill hóa đơn cũ. |
| 234 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261130193521_AddFolioLedgerAndPayments.Designer.cs` | Snapshot Designer cho Migration 08. |
| 235 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261130212702_AddRefreshTokens.cs` | Migration 09: Tạo bảng `RefreshTokens` cho Refresh Token Rotation. |
| 236 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261130212702_AddRefreshTokens.Designer.cs` | Snapshot Designer cho Migration 09. |
| 237 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261202013655_AddGuestAccountPassword.cs` | Migration 10: Thêm `PasswordHash` trên `Guests` phục vụ đăng nhập Khách hàng. |
| 238 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261202013655_AddGuestAccountPassword.Designer.cs` | Snapshot Designer cho Migration 10. |
| 239 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261202140000_FixRoomRackSpSoftDeleteFilter.cs` | Migration 11: Vá `sp_GetRoomRack` dùng `LEFT JOIN` để không mất dữ liệu phòng khi `RoomType` xóa mềm. |
| 240 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261202140000_FixRoomRackSpSoftDeleteFilter.Designer.cs` | Snapshot Designer cho Migration 11. |
| 241 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261202143000_HardenBookingAuditVipAndIndexes.cs` | Migration 12: Bổ sung `CheckedInAtUtc`, `CheckedOutAtUtc`, `CancelledAtUtc`, `VipDiscountPercent` và index tối ưu. |
| 242 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261202143000_HardenBookingAuditVipAndIndexes.Designer.cs` | Snapshot Designer cho Migration 12. |
| 243 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261202150000_AddPaymentVerificationAndNoShow.cs` | Migration 13: Thêm `Status`, `VerifiedBy`, `VerifiedAtUtc` trên `Payments` hỗ trợ duyệt cọc VietQR. |
| 244 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261202150000_AddPaymentVerificationAndNoShow.Designer.cs` | Snapshot Designer cho Migration 13. |
| 245 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261203190000_AddAuditLogsPromoCodesAndWebhooks.cs` | Migration 14: Tạo 3 bảng `AuditLogs`, `PromoCodes`, `ProcessedWebhooks` cùng đầy đủ index/unique constraints. |
| 246 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/20261203190000_AddAuditLogsPromoCodesAndWebhooks.Designer.cs` | Snapshot Designer (`BuildTargetModel`) cho Migration 14. |
| 247 | `Services/HotelService/Hotel.Infrastructure/Persistence/Migrations/HotelDbContextModelSnapshot.cs` | Model Snapshot mới nhất khớp 100% schema hiện tại của `HotelDbContext`. |

#### 4.4.4. Tầng API (`Hotel.API/`)

| STT | Đường dẫn file | Giải thích vai trò & logic |
| :--- | :--- | :--- |
| 248 | `Services/HotelService/Hotel.API/Hotel.API.csproj` | Project Web API tham chiếu `Hotel.Application` & `Hotel.Infrastructure`, cài Swagger, SignalR, JWT Bearer. |
| 249 | `Services/HotelService/Hotel.API/Hotel.API.csproj.user` | Thiết lập IDE cục bộ của `Hotel.API`. |
| 250 | `Services/HotelService/Hotel.API/Program.cs` | Cấu hình DI, JWT Bearer (bao gồm đọc `access_token` từ query string cho SignalR WebSocket), `AsaExceptionMiddleware`, SignalR Hub `/hubs/hotel`, Healthcheck `/health`, và tự động gọi `DbInitializer.SeedAsync`. |
| 251 | `Services/HotelService/Hotel.API/appsettings.json` | Cấu hình `HotelDbConnection`, `JwtSettings`, `RabbitMq`, `EmailSettings`, `PricingSettings:WeekendSurchargePercent` (`15`), `WebhookSettings:VietQrSecret`. |
| 252 | `Services/HotelService/Hotel.API/appsettings.Development.json` | Cấu hình logging Development của `Hotel.API`. |
| 253 | `Services/HotelService/Hotel.API/Dockerfile` | Multi-stage Dockerfile đóng gói `Hotel.API` chạy trên port `8080`. |
| 254 | `Services/HotelService/Hotel.API/Hotel.API.http` | File test endpoint HTTP cho `Hotel.API`. |
| 255 | `Services/HotelService/Hotel.API/Properties/launchSettings.json` | Cấu hình chạy cục bộ trên `http://localhost:5100`. |
| 256 | `Services/HotelService/Hotel.API/Hubs/HotelHubs.cs` | SignalR Hub (`[Authorize(Roles = "Admin,Manager,Receptionist")]`) đưa nhân viên kết nối vào nhóm `"Staff"`. |
| 257 | `Services/HotelService/Hotel.API/Middlewares/AsaExceptionMiddleware.cs` | Global exception handler ánh xạ `ValidationException` (400), `DomainException` (400), `UnauthorizedException`/`UnauthorizedAccessException` (401/403), `NotFoundException` (404), `ConflictException`/`ConcurrencyException` (409) sang JSON chuẩn. |
| 258 | `Services/HotelService/Hotel.API/Services/CurrentUserService.cs` | Đọc `HttpContext.User` Claims (`NameIdentifier`, `UniqueName`, `Role`) phục vụ AuditLog và phân quyền trong handler. |
| 259 | `Services/HotelService/Hotel.API/Services/SignalRRealtimeNotifier.cs` | Triển khai `IRealtimeNotifier` bắn sự kiện `BookingChanged` & `DepositSubmitted` tới nhóm `"Staff"` trên `HotelHubs`. |
| 260 | `Services/HotelService/Hotel.API/Controllers/AuditLogsController.cs` | `GET /api/audit-logs` (`Admin,Manager`) xem và lọc nhật ký kiểm toán. |
| 261 | `Services/HotelService/Hotel.API/Controllers/AuthController.cs` | API đăng nhập, đăng ký nhân viên (`Admin`), refresh token, logout, logout-all, đổi mật khẩu, xem/test email SMTP. |
| 262 | `Services/HotelService/Hotel.API/Controllers/BookingsController.cs` | API đặt phòng & lưu trú: public (`create`, `lookup`, `cancel`, `deposit`), `timeline`, `confirm`, `verify`/`reject` cọc, `check-in`, `check-out`, `cancel`, `extend-hold`, `change-room`, `extend-stay`, `early-checkout`, `folio`, `payments`. |
| 263 | `Services/HotelService/Hotel.API/Controllers/GuestsController.cs` | API khách hàng: public (`register`, `login`), `GET /api/guests/public/me/bookings` (`[Authorize(Roles = "Guest")]`), và CRM nội bộ (`GetGuests`, `GetGuestById`, `UpdateGuest` cho `Admin,Manager,Receptionist`). |
| 264 | `Services/HotelService/Hotel.API/Controllers/PosSyncController.cs` | Endpoint nội bộ `POST /api/pos-sync/room-charge` tiếp nhận HTTP Fallback từ `FoodOrderService`. |
| 265 | `Services/HotelService/Hotel.API/Controllers/PromosController.cs` | API `Admin,Manager` (`GET/POST /api/promos`, `PUT /toggle`) và API công khai (`GET /api/promos/public/validate`, `GET /api/promos/public/quote`). |
| 266 | `Services/HotelService/Hotel.API/Controllers/ReportsController.cs` | `GET /api/reports/revenue` (`Admin,Manager`) trả báo cáo doanh thu. |
| 267 | `Services/HotelService/Hotel.API/Controllers/RoomsController.cs` | API danh mục phòng công khai (`/public`), Sơ đồ phòng (`/rack`), Hạng phòng (`/types`), CRUD phòng, `clean`, `maintenance`. |
| 268 | `Services/HotelService/Hotel.API/Controllers/UsersController.cs` | `Admin,Manager` quản lý danh sách nhân viên, khóa/mở tài khoản, reset mật khẩu và đổi vai trò. |
| 269 | `Services/HotelService/Hotel.API/Controllers/WebhooksController.cs` | `POST /api/webhooks/vietqr` (SePay/Casso/PayOS, xác thực bằng `FixedTimeEquals`) và `POST /api/webhooks/vietqr/simulate` cho Admin test luồng tự động trên UI. |

---

## PHẦN 5: GIẢI THÍCH CHI TIẾT TỪNG FILE MỘT — PHẦN B (`Tests/` & `WebClient/`)

### 5.1. Bộ Kiểm thử Tự động Backend & E2E (`Tests/`)

| STT | Đường dẫn file | Giải thích vai trò & logic |
| :--- | :--- | :--- |
| 270 | `Tests/AsaPms.BackendTests/AsaPms.BackendTests.csproj` | Project Console .NET 8 chạy bộ kiểm thử tự động Backend không phụ thuộc test runner bên ngoài. |
| 271 | `Tests/AsaPms.BackendTests/Program.cs` | Điểm vào khởi chạy 4 suite test (`HotelDomainTests`, `HotelApplicationTests`, `FoodOrderAndContractTests`, `HotelSqlServerIntegrationTests`) và trả exit code 0/1. |
| 272 | `Tests/AsaPms.BackendTests/TestRunner.cs` | Framework mini Assert & Runner (`Test`, `TestAsync`, `Assert.Equal`, `Assert.Throws`, `Assert.True`, `Assert.NotNull`). |
| 273 | `Tests/AsaPms.BackendTests/Fakes/FakeClock.cs` | Đồng hồ giả lập kiểm soát `UtcNow` và ranh giới 00:00 UTC+7 trong unit test. |
| 274 | `Tests/AsaPms.BackendTests/Fakes/InMemoryHotelStore.cs` | Bộ Repository/UnitOfWork/Email/Pricing/WebhookIdempotency lưu trong bộ nhớ phục vụ kiểm thử Application layer siêu nhanh. |
| 275 | `Tests/AsaPms.BackendTests/Suites/HotelDomainTests.cs` | 18 unit test luật nghiệp vụ Domain (`RoomType`, `Room`, `Booking`, `FolioItem`, `PaymentVerification`, `ExtendHold`, `NoShow`, `AppUser`, `Guest`, `PromoCode`). |
| 276 | `Tests/AsaPms.BackendTests/Suites/HotelApplicationTests.cs` | 20 integration/unit test MediatR CQRS (`Auth`, `RefreshToken`, `Booking E2E`, `Guest CRM`, `VIP`, `Timeline`, `Weekend Pricing`, `PromoCode`, `AuditLog`, `VietQrWebhook`). |
| 277 | `Tests/AsaPms.BackendTests/Suites/FoodOrderAndContractTests.cs` | 9 test cho POS (`MenuItem`, `PosOrder`, `PosExceptionMiddleware`), deserialization `PosOrderChargedEvent`, Shared JWT giữa 2 service và API Gateway contracts. |
| 278 | `Tests/AsaPms.BackendTests/Suites/HotelSqlServerIntegrationTests.cs` | Kiểm thử SQL Server thật (`MigrateAsync` trên DB tạm thời, `sp_GetRoomRack`, `UPDLOCK/HOLDLOCK`, `RowVersion`, `AuditLogs`, `PromoCodes`, `ProcessedWebhooks`). |
| 279 | `Tests/run-all-tests.ps1` | Script PowerShell chạy gộp kiểm thử Backend + Frontend trong một lệnh. |
| 280 | `Tests/run-e2e-api-tests.mjs` | Script Node E2E kiểm thử live HTTP xuyên qua `ApiGateway` thật khi toàn bộ service đang chạy. |

---

### 5.2. Giao diện WebClient (`WebClient/`)

#### 5.2.1. Cấu hình, Docker, Nginx & Entry Point

| STT | Đường dẫn file | Giải thích vai trò & logic |
| :--- | :--- | :--- |
| 281 | `WebClient/.dockerignore` | Loại trừ `node_modules/` & `dist/` khỏi Docker build context của `WebClient`. |
| 282 | `WebClient/.gitignore` | Bỏ qua thư mục build, dependency và file env cục bộ khi commit Git. |
| 283 | `WebClient/.vscode/launch.json` | Cấu hình debug Chrome cho `WebClient` trong VS Code. |
| 284 | `WebClient/Dockerfile` | Multi-stage Dockerfile build Vite SPA (`npm run build`) và copy vào `nginx:alpine`. |
| 285 | `WebClient/nginx.conf` | Nginx cấu hình SPA fallback (`try_files $uri /index.html`), reverse proxy `/api/` và WebSocket Upgrade `/hubs/` sang `api-gateway:8080`. |
| 286 | `WebClient/index.html` | HTML gốc nạp font chữ Google (`Playfair Display`, `Plus Jakarta Sans`, `JetBrains Mono`) và root mount. |
| 287 | `WebClient/package.json` | Khai báo dependencies (React 19, Redux Toolkit, React Query, Axios, Hook Form, Yup, SignalR, nuqs, Tailwind, Vite) và scripts (`dev`, `build`, `lint`, `test`). |
| 288 | `WebClient/package-lock.json` | Khóa chính xác phiên bản toàn bộ thư viện npm. |
| 289 | `WebClient/postcss.config.js` | Cấu hình PostCSS cho Tailwind CSS & Autoprefixer. |
| 290 | `WebClient/tailwind.config.js` | Định nghĩa bảng màu thương hiệu (`obsidian`, `champagne`, `forest`, `ivory`), font và animation. |
| 291 | `WebClient/eslint.config.js` | Cấu hình ESLint kiểm tra TypeScript + React Hooks rules. |
| 292 | `WebClient/vite.config.js` | Cấu hình Vite dev server & production bundler. |
| 293 | `WebClient/README.md` | Tài liệu hướng dẫn chạy `WebClient` độc lập. |
| 294 | `WebClient/src/vite-env.d.ts` | Khai báo kiểu TypeScript cho `import.meta.env` và static assets Vite. |
| 295 | `WebClient/src/index.css` | CSS toàn cục + Tailwind layers + hiệu ứng cuộn & scrollbar tùy biến. |
| 296 | `WebClient/src/main.tsx` | Mount React Root kèm `Redux Provider`, `QueryClientProvider`, `NuqsAdapter` và `App`. |
| 297 | `WebClient/src/App.tsx` | Điều phối giữa `GuestPortal` (khách hàng) và `AuthenticatedWorkspace` (`?portal=staff`), lắng nghe sự kiện hết hạn token (`asa-unauthorized`) & đồng bộ các màn hình quản trị. |

#### 5.2.2. API Client, Hooks, Store & Tiện ích dùng chung

| STT | Đường dẫn file | Giải thích vai trò & logic |
| :--- | :--- | :--- |
| 298 | `WebClient/src/api/axiosClient.ts` | Khởi tạo Axios client, interceptor tự gắn Staff JWT (trừ khi request đã có `Authorization` riêng như Guest JWT), và tự động Refresh Token khi gặp 401. |
| 299 | `WebClient/src/hooks/useHotelRealtime.ts` | Hook kết nối SignalR `/hubs/hotel` tương thích React 19 StrictMode, tự động `invalidateQueries` (Rack, Timeline, Bookings, Folio, AuditLog) và bật Toast realtime. |
| 300 | `WebClient/src/store/index.ts` | Cấu hình Redux Toolkit Store gộp `auth`, `ui`, `guest` kèm typed hooks `useAppDispatch`/`useAppSelector`. |
| 301 | `WebClient/src/store/authSlice.ts` | Quản lý trạng thái đăng nhập nhân viên (`localStorage`), helper `isAdminOrManager` và màu badge vai trò. |
| 302 | `WebClient/src/store/guestSlice.ts` | Quản lý trạng thái Guest Portal: tài khoản thành viên `guestAccount`, danh sách biên lai đã đặt `savedReceipts`, các modal đặt phòng/xem phòng/MyBookings. |
| 303 | `WebClient/src/store/uiSlice.ts` | Quản lý tab hiện tại (`rack`, `timeline`, `active-stays`, `bookings`, `guests`, `room-types`, `pos`, `staff`, `reports`, `promos`, `audit-logs`), viewMode, modal CheckIn/CheckOut kèm `checkInPresetDate`, và hàng đợi Toast. |
| 304 | `WebClient/src/utils/format.ts` | Định dạng tiền VNĐ (`formatVnd`), ngày Việt Nam, tính số đêm `calculateNights`, đếm ngược giữ phòng `formatHoldCountdown`, kiểm tra `canGuestSelfCancel`, `getInitials`. |
| 305 | `WebClient/src/utils/vietqr.ts` | Sinh URL QR động chuẩn VietQR (`img.vietqr.io`) kèm ngân hàng TPBank, số tiền và nội dung chuyển khoản `ASA BK-...`. |

#### 5.2.3. Components giao diện nền tảng (`src/components/`)

| STT | Đường dẫn file | Giải thích vai trò & logic |
| :--- | :--- | :--- |
| 306 | `WebClient/src/components/AppShell.tsx` | Khung Layout cổng nhân viên (Sidebar phân quyền theo `Admin/Manager`, Header thống kê công suất, nút làm mới toàn bộ query, đổi mật khẩu, đăng xuất). |
| 307 | `WebClient/src/components/ForestAtmosphere.tsx` | Lớp hiệu ứng nền rừng thông sương mờ cho phong cách Forest Sanctuary. |
| 308 | `WebClient/src/components/ForestCanvasParticles.tsx` | Canvas hạt ánh sáng chuyển động nhẹ trên giao diện trang chủ khách hàng. |
| 309 | `WebClient/src/components/Icons.tsx` | Tập hợp SVG Icon nội tuyến chuẩn xác không phụ thuộc gói icon nặng bên ngoài. |
| 310 | `WebClient/src/components/ModalPortal.tsx` | React Portal render mọi modal ra ngoài DOM chính kèm xử lý `Escape` & khóa cuộn nền. |
| 311 | `WebClient/src/components/ScrollReveal.tsx` | Component hiệu ứng xuất hiện mượt khi cuộn trang trên Website Khách hàng. |
| 312 | `WebClient/src/components/StoryPageStage.tsx` | Bố cục chuyển cảnh trình bày câu chuyện thương hiệu Forest Sanctuary. |
| 313 | `WebClient/src/components/ToastContainer.tsx` | Hộp hiển thị thông báo nổi (success/error/warning/info) tự đóng ở góc màn hình. |

#### 5.2.4. Các Feature Modules (`src/features/`)

| STT | Đường dẫn file | Giải thích vai trò & logic |
| :--- | :--- | :--- |
| 314 | `WebClient/src/features/auth/api/authMutations.ts` | React Query mutations gọi `/auth/login`, `/auth/register`, `/auth/change-password`. |
| 315 | `WebClient/src/features/auth/schemas/authSchemas.ts` | Yup schemas validate đăng nhập, đăng ký nhân viên và đổi mật khẩu. |
| 316 | `WebClient/src/features/auth/AuthScreen.tsx` | Màn hình đăng nhập cổng nhân viên có link quay về Website Khách hàng. |
| 317 | `WebClient/src/features/auth/ChangePasswordModal.tsx` | Modal cho phép nhân viên tự đổi mật khẩu đang đăng nhập. |
| 318 | `WebClient/src/features/auth/RegisterStaffModal.tsx` | Modal dành cho `Admin` tạo tài khoản nhân viên mới. |
| 319 | `WebClient/src/features/rooms/types/room.types.ts` | Kiểu dữ liệu `RoomRackItem`, `RoomStatus`, `RoomTypeOption`. |
| 320 | `WebClient/src/features/rooms/schemas/roomSchemas.ts` | Yup schemas cho tạo phòng, tạo hạng phòng, Check-in, Check-out. |
| 321 | `WebClient/src/features/rooms/api/roomQueries.ts` | React Query hooks gọi `/rooms/rack`, `/rooms/types`, tạo/sửa/xóa phòng, `clean`, `maintenance`, `check-in`, `check-out` (invalidate cả `BOOKING_TIMELINE_KEY`). |
| 322 | `WebClient/src/features/rooms/components/RoomStatsBar.tsx` | Thanh KPI thống kê nhanh số phòng Trống, Đang ở, Chờ dọn, Bảo trì và tỷ lệ lấp đầy. |
| 323 | `WebClient/src/features/rooms/components/RoomFilter.tsx` | Thanh lọc đồng bộ URL qua `nuqs` (tầng, trạng thái, tìm kiếm, sắp xếp, kiểu hiển thị Grid/Floor/Table). |
| 324 | `WebClient/src/features/rooms/components/RoomCard.tsx` | Thẻ hiển thị từng phòng trên Room Rack kèm thao tác nhanh theo trạng thái. |
| 325 | `WebClient/src/features/rooms/components/RoomTable.tsx` | Bảng danh sách phòng dạng tabular phục vụ xem mật độ cao. |
| 326 | `WebClient/src/features/rooms/components/RoomDetailDrawer.tsx` | Ngăn kéo trượt xem chi tiết 1 phòng, lịch sử & thao tác nhanh (sửa giá, bảo trì, đã dọn). |
| 327 | `WebClient/src/features/rooms/components/RoomTypesView.tsx` | Màn hình quản lý danh mục Hạng phòng & Đơn giá chuẩn. |
| 328 | `WebClient/src/features/rooms/components/CreateRoomModal.tsx` | Modal tạo phòng vật lý mới. |
| 329 | `WebClient/src/features/rooms/components/CreateRoomTypeModal.tsx` | Modal tạo hạng phòng mới. |
| 330 | `WebClient/src/features/rooms/components/CheckInModal.tsx` | Modal lễ tân tạo đơn đặt phòng mới tại quầy (hỗ trợ nhận ngày điền sẵn từ Timeline Tape Chart) và Check-in. |
| 331 | `WebClient/src/features/rooms/components/CheckOutModal.tsx` | Modal trả phòng nhanh từ Room Rack (nhập thêm minibar, chọn phương thức thanh toán, cho phép công nợ nếu là Manager/Admin). |
| 332 | `WebClient/src/features/bookings/types/booking.types.ts` | Kiểu dữ liệu `BookingSummaryItem`, `BookingTimelineItem`, `BookingFolioDto`, `PaymentItem`. |
| 333 | `WebClient/src/features/bookings/api/bookingQueries.ts` | React Query hooks cho `/bookings`, `/bookings/timeline`, `/folio`, `confirm`, `verifyPayment`, `rejectPayment`, `extendHold`, `changeRoom`, `extendStay`, `earlyCheckOut`, `cancel`. |
| 334 | `WebClient/src/features/bookings/BookingsWorkspaceView.tsx` | Bảng quản lý toàn bộ đơn đặt phòng, badge đếm đơn `Chờ duyệt` kèm banner cảnh báo realtime, bộ lọc & nút thao tác nhanh. |
| 335 | `WebClient/src/features/bookings/RoomTimelineView.tsx` | Lịch phòng ngang **Timeline / Tape Chart (`Phòng × Ngày`)** 14–30 ngày, thanh booking theo màu trạng thái, click ô trống mở modal đặt phòng. |
| 336 | `WebClient/src/features/bookings/components/BookingFolioModal.tsx` | Modal Sổ cái Folio: xem từng dòng hóa đơn/thu tiền, thêm khoản mục/giảm giá, thu thanh toán, và duyệt/từ chối giao dịch cọc VietQR `PendingVerification`. |
| 337 | `WebClient/src/features/bookings/components/StayOperationsModal.tsx` | Modal nghiệp vụ lưu trú hợp nhất: Đổi phòng (miễn phí/tính chênh), Gia hạn thêm ngày và Trả phòng sớm. |
| 338 | `WebClient/src/features/stays/ActiveStaysWorkspaceView.tsx` | Bàn làm việc riêng cho các phòng đang lưu trú (`CheckedIn`) để xem nhanh dư nợ, mở Folio hoặc trả phòng hàng loạt. |
| 339 | `WebClient/src/features/guests/types/guestCrm.types.ts` | Kiểu dữ liệu hồ sơ khách hàng CRM và lịch sử lưu trú. |
| 340 | `WebClient/src/features/guests/api/guestCrmQueries.ts` | React Query hooks cho CRM (`/guests`, `/guests/{id}`). |
| 341 | `WebClient/src/features/guests/GuestsWorkspaceView.tsx` | Màn hình CRM khách hàng: tìm kiếm, nâng hạng VIP, cập nhật CCCD/Ghi chú và xem lịch sử các lần ở. |
| 342 | `WebClient/src/features/pos/types/pos.types.ts` | Kiểu dữ liệu thực đơn `MenuItem`, đơn `PosOrder`, thống kê doanh thu bếp `PosSummary`. |
| 343 | `WebClient/src/features/pos/api/posQueries.ts` | React Query hooks cho POS (`/pos/menu`, `/pos/orders`, `/pos/summary`, tạo đơn, đổi trạng thái bếp, hủy, retry sync). |
| 344 | `WebClient/src/features/pos/PosWorkspaceView.tsx` | Giao diện Nhà hàng POS hoàn chỉnh: chọn món, chọn phòng đang `CheckedIn` để Ghi nợ về phòng hoặc Tiền mặt, theo dõi bếp & xử lý đơn lỗi đồng bộ. |
| 345 | `WebClient/src/features/staff/types/staff.types.ts` | Kiểu dữ liệu tài khoản nhân viên `StaffAccountItem`. |
| 346 | `WebClient/src/features/staff/api/staffQueries.ts` | React Query hooks quản lý nhân sự (`/users`, khóa/mở, đổi vai trò, reset mật khẩu). |
| 347 | `WebClient/src/features/staff/StaffWorkspaceView.tsx` | Màn hình quản trị nhân sự (chỉ `Admin/Manager`): xem danh sách, khóa/mở tài khoản, nâng/hạ role, đặt lại mật khẩu. |
| 348 | `WebClient/src/features/reports/types/report.types.ts` | Kiểu dữ liệu báo cáo doanh thu `RevenueReportDto`. |
| 349 | `WebClient/src/features/reports/api/reportQueries.ts` | React Query hook gọi `/reports/revenue`. |
| 350 | `WebClient/src/features/reports/ReportsWorkspaceView.tsx` | Bảng điều khiển Báo cáo doanh thu: KPI tổng doanh thu phòng/POS/giảm giá/công nợ, tỷ trọng thanh toán và biểu đồ từng ngày. |
| 351 | `WebClient/src/features/audit/api/auditQueries.ts` | React Query hook gọi `GET /api/audit-logs` kèm lọc theo `Action` & từ khóa. |
| 352 | `WebClient/src/features/audit/AuditLogsWorkspaceView.tsx` | Bảng Nhật ký kiểm toán cho `Admin/Manager`: lọc thao tác nhạy cảm, xem nhân viên thực hiện, đối tượng và chi tiết theo thời gian VN. |
| 353 | `WebClient/src/features/promos/api/promoQueries.ts` | React Query hooks quản lý Voucher (`/promos`) và giả lập Webhook VietQR (`/webhooks/vietqr/simulate`). |
| 354 | `WebClient/src/features/promos/PromosWorkspaceView.tsx` | Màn hình quản trị Mã giảm giá (phát hành voucher, bật/tắt, đếm lượt dùng) + bảng cấu hình phụ thu cuối tuần + công cụ **Giả lập Webhook tiền về**. |
| 355 | `WebClient/src/features/guest/types/guest.types.ts` | Kiểu dữ liệu phòng công khai, biên lai `GuestBookingReceipt`, `GuestAccountUser` và ánh xạ hình ảnh `getRoomVisualProfile`. |
| 356 | `WebClient/src/features/guest/schemas/guestBookingSchema.ts` | Yup schema kiểm tra biểu mẫu đặt phòng trực tuyến của khách hàng. |
| 357 | `WebClient/src/features/guest/api/guestQueries.ts` | Hooks Website Khách hàng: lấy phòng trống, thực đơn công khai, `useStayPriceQuoteQuery` (báo giá động + voucher), đặt phòng online, tra cứu/tự hủy/khai báo cọc, đăng nhập/đăng ký Guest & `useMyGuestAccountBookingsQuery`. |
| 358 | `WebClient/src/features/guest/GuestPortal.tsx` | Trang chủ Website Khách hàng hợp nhất toàn bộ section giới thiệu, tra cứu phòng, thực đơn và các modal/drawer. |
| 359 | `WebClient/src/features/guest/components/GuestNavbar.tsx` | Thanh điều hướng trên cùng Website Khách hàng (chuyển đổi Đơn của tôi, Tài khoản thành viên, Cổng nhân viên). |
| 360 | `WebClient/src/features/guest/components/GuestHero.tsx` | Hero section tìm kiếm ngày nhận/trả phòng & số khách đồng bộ qua `nuqs` trên URL. |
| 361 | `WebClient/src/features/guest/components/GuestRoomsSection.tsx` | Lưới hiển thị các hạng phòng khả dụng kèm nút xem ảnh & đặt ngay. |
| 362 | `WebClient/src/features/guest/components/GuestDiningSection.tsx` | Section trình bày thực đơn nhà hàng & trải nghiệm ẩm thực ASA Ocean Dining từ API POS công khai. |
| 363 | `WebClient/src/features/guest/components/GuestExperienceSections.tsx` | Các section giới thiệu tiện ích resort, kiến trúc rừng thông và cam kết dịch vụ. |
| 364 | `WebClient/src/features/guest/components/GuestRoomPreviewModal.tsx` | Modal xem chi tiết gallery, sức chứa và giá phòng trước khi đặt. |
| 365 | `WebClient/src/features/guest/components/GuestBookingModal.tsx` | Modal đặt phòng online: nhập thông tin, ô áp dụng `PromoCode`, hiển thị báo giá động (tiền gốc + phụ thu cuối tuần + VIP -10% + Voucher), đặt thành công hiện thẻ xác nhận & QR đặt cọc. |
| 366 | `WebClient/src/features/guest/components/VietQrDepositPanel.tsx` | Component tạo mã QR VietQR (30%/50%/100%), đếm số tiền, nhập mã giao dịch ngân hàng và bấm khai báo đã chuyển khoản. |
| 367 | `WebClient/src/features/guest/components/GuestAuthModal.tsx` | Modal đăng nhập / đăng ký tài khoản thành viên Khách hàng (SĐT + mật khẩu). |
| 368 | `WebClient/src/features/guest/components/GuestMyBookingsDrawer.tsx` | Ngăn kéo tra cứu đơn bằng Mã+SĐT, tự hủy đơn, khai báo cọc VietQR và xem danh sách đơn đã đồng bộ của tài khoản thành viên. |

#### 5.2.5. Bộ Kiểm thử Frontend (`WebClient/tests/`)

| STT | Đường dẫn file | Giải thích vai trò & logic |
| :--- | :--- | :--- |
| 369 | `WebClient/tests/config-and-assets.test.mjs` | Kiểm tra file tài nguyên ảnh tồn tại, cấu hình YARP Gateway, khớp JWT 2 service, Docker/Nginx/DEPLOY.md. |
| 370 | `WebClient/tests/format.test.mjs` | Kiểm thử `formatVnd`, `formatDateVi`, `calculateNights`, `formatHoldCountdown`, `canGuestSelfCancel`. |
| 371 | `WebClient/tests/schemas.test.mjs` | Kiểm thử Yup validation schemas cho Login, RegisterStaff, CreateRoom/Type, CheckIn/Out và GuestBooking. |
| 372 | `WebClient/tests/store-and-guest.test.mjs` | Kiểm thử Redux `authSlice`, `guestSlice`, mapping 5 tầng × 10 loại phòng, `cancelPublicBooking` và prefill lookup. |

---

## PHẦN 6: TỔNG HỢP BẢNG CƠ SỞ DỮ LIỆU, ENDPOINTS & LỆNH CHẠY NHANH

### 6.1. Các bảng trong SQL Server

- **`ASA_HotelDb` (`HotelService`):** `RoomTypes`, `Rooms`, `Bookings`, `FolioItems`, `Payments`, `Guests`, `Users`, `RefreshTokens`, `ProcessedMessages` (Inbox RabbitMQ), `AuditLogs` (Kiểm toán), `PromoCodes` (Voucher), `ProcessedWebhooks` (Inbox VietQR), kèm Stored Procedure `sp_GetRoomRack`.
- **`ASA_PosDb` (`FoodOrderService`):** `MenuItems`, `PosOrders`, `PosOrderItems`.

### 6.2. Nhóm Endpoints chính đi qua `ApiGateway` (`http://localhost:5000`)

| Nhóm | Prefix | Quyền truy cập |
| :--- | :--- | :--- |
| **Auth** | `/api/auth/*` | Public (`login`, `refresh`, `logout`) / Staff (`change-password`, `logout-all`, `email-status`) / `Admin` (`register`, `test-email`) |
| **Rooms** | `/api/rooms/*` | Public (`/public`) / Staff (`rack`, `types`, CRUD phòng, `clean`, `maintenance`) |
| **Bookings** | `/api/bookings/*` | Public (`/public`, `/public/lookup`, `/public/cancel`, `/public/deposit`) / Staff (`timeline`, `confirm`, `verify`/`reject`, `check-in`, `check-out`, `change-room`, `extend-stay`, `early-checkout`, `folio`, `payments`) |
| **Guests** | `/api/guests/*` | Public (`/public/register`, `/public/login`) / `Guest` (`/public/me/bookings`) / Staff (CRM CRUD) |
| **Promos** | `/api/promos/*` | Public (`/public/validate`, `/public/quote`) / `Admin,Manager` (`GET`, `POST`, `toggle`) |
| **Webhooks** | `/api/webhooks/*` | Webhook Secret (`/vietqr`) / `Admin,Manager` (`/vietqr/simulate`) |
| **Audit Logs** | `/api/audit-logs` | `Admin,Manager` |
| **Users & Reports** | `/api/users/*`, `/api/reports/*` | `Admin,Manager` |
| **POS** | `/api/pos/*` | Public (`/menu/public`) / Staff + Cashier (`/menu`, `/orders`, `/summary`, kitchen status, retry-sync) |
| **SignalR Hub** | `/hubs/hotel` | `Admin,Manager,Receptionist` |

### 6.3. Lệnh Build & Kiểm thử chuẩn

```powershell
# 1. Build và chạy toàn bộ 48 bài test Backend (bao gồm LocalDB SQL Server thật)
$env:DOTNET_CLI_TELEMETRY_OPTOUT='1'; $env:DOTNET_NOLOGO='1'; $env:ASA_REQUIRE_SQL='1'
dotnet build Services\HotelService\ASA_PMS.HotelService.sln
dotnet build ApiGateway\ApiGateway.csproj
dotnet run --project Tests\AsaPms.BackendTests\AsaPms.BackendTests.csproj

# 2. Kiểm tra Frontend (21 test + ESLint + Vite production build)
cd WebClient
npm test
npm run lint
npm run build
```
