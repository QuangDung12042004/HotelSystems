# AGENT_CONTEXT — ASA Grand Forest Sanctuary (ASA_PMS)

> **Cập nhật lần cuối:** 2026-12-09  
> **Mục đích:** Bộ nhớ kỹ thuật gọn, chính xác 100% từ mã nguồn đã đọc trực tiếp, giúp các phiên làm việc sau nạp nhanh ngữ cảnh và rẽ nhánh tác vụ mà không bị phồng context hoặc đoán mò.  
> **Quy tắc bắt buộc:** Mọi thông tin dưới đây đều đã kiểm chứng từ file thực tế. Với các file nằm ở mục **Phạm vi chưa đọc chi tiết**, bắt buộc phải mở file đọc trực tiếp trước khi sửa hoặc nhận xét.

---

## 1. Tổng quan Kiến trúc & Cổng Dịch vụ (Local / Prod)

| Dịch vụ | Đường dẫn | Local Port | DB / Broker | Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| **ApiGateway** | `src/ApiGateway` | `:5000` (Docker `:8080`) | — | .NET 8 + YARP `2.2.0`, CORS tập trung, RateLimiter |
| **HotelService** | `src/Services/HotelService` | `:5100` | SQL Server `ASA_HotelDb` + RabbitMQ | .NET 8 Clean Architecture (4 projects) + MediatR + SignalR |
| **FoodOrderService** | `src/Services/FoodOrderService/FoodOrder.API` | `:5200` | SQL Server `ASA_PMS_PosDb` + RabbitMQ | .NET 8 Web API, Service/Query layer tách gọn |
| **WebClient** | `src/WebClient` | `:5173` (Prod Nginx `:80`) | — | React 19, TS, Vite 8, Tailwind 3.4, Redux Toolkit, React Query v5, `nuqs` |
| **RabbitMQ** | `docker-compose.yml` | `5672` / UI `15672` | `guest`/`guest` (dev) | Exchange `asa_pms.pos.exchange` → `pos_room_charges_queue` + DLQ `pos_room_charges_dlq` |

- **Khởi chạy local:** `start-asa.ps1` / `start-asa.bat`, dừng bằng `stop-asa.ps1` / `stop-asa.bat`.
- **Triển khai Prod:** `src/docker-compose.prod.yml` (SQL Server 2022, RabbitMQ 3.13, `hotel-api`, `foodorder-api`, `api-gateway`, `webclient` Nginx), tài liệu tại `src/DEPLOY.md`.
- **Kiểm thử 3 tầng (`src/Tests/run-all-tests.ps1`):**
  1. Backend: `src/Tests/AsaPms.BackendTests` (**48 tests**: Domain, Application/MediatR, FoodOrder & Cross-Service Contract, SQL Server Integration).
  2. Frontend: `npm test` (**21 unit tests** bằng `node --experimental-strip-types --test`), `npm run lint`, `npm run build`.
  3. E2E: `src/Tests/run-e2e-api-tests.mjs` chạy live qua Gateway `:5000`.

---

## 2. Chi tiết từng Phân hệ (Đã đọc trực tiếp)

### 2.1. ApiGateway (`src/ApiGateway`)
- **`Program.cs`:**
  - `UseForwardedHeaders` (`XForwardedFor`, `XForwardedProto`).
  - `UseCors("GatewayCors")` đặt **trước** `UseRateLimiter()` để response `429` vẫn đọc được trên trình duyệt. Hỗ trợ cấu hình động qua `Cors:AllowedOrigins` và `Cors:AllowedOriginsCsv`.
  - 2 chính sách Rate Limiting (in-memory `FixedWindowRateLimiter`):
    - `strict-auth`: 5 req / phút theo `${ip}:${path}` (áp cho `/api/auth/{**catch-all}` trừ refresh/logout/change-password/email, `/api/bookings/public`, `/api/bookings/public/cancel`, `/api/bookings/public/deposit`, `/api/guests/public/login`, `/api/guests/public/register`).
    - `standard-api`: 60 req / phút theo `${ip}` (queue limit = 2).
- **`appsettings.json`:** Định tuyến `/api/pos/*` → `pos-cluster` (`:5200`); toàn bộ `/api/auth`, `/rooms`, `/bookings`, `/guests`, `/users`, `/reports`, `/promos`, `/audit-logs`, `/webhooks`, `/hubs/*` → `hotel-cluster` (`:5100`).

### 2.2. HotelService (`src/Services/HotelService`)

#### A. Domain (`Hotel.Domain`)
- **`BaseEntity`:** `Id (Guid)`, `CreatedAt (Utc)`, `UpdateAt`, `IsDeleted` (Soft Delete).
- **`AppUser`:** `AllowedRoles = { Admin, Manager, Receptionist, Cashier }`. `UserName` lưu lowercase.
- **`Room` & `RoomType`:**
  - `RoomStatus`: `Available → Occupied → Dirty → Available`; `PutUnderMaintenance` chặn khi `Occupied`, `FinishMaintenance` chuyển về `Dirty` (bắt buộc dọn xong mới bán lại). Có `RowVersion`.
  - `RoomType`: `Code` chuẩn hóa uppercase, `MaxOccupancy > 0`, `DefaultPricePerNight >= 0`.
- **`Booking` (580 dòng — Entity trung tâm):**
  - `BookingCode`: `BK-yyyyMMdd-XXXXXXXX`.
  - `InitialStatus`: `Pending` (đặt online, giữ chỗ 60 phút) hoặc `Confirmed` (tạo tại quầy, giữ từ `max(14:00 VN, createdAt) + 3h`).
  - `VipDiscountPercent`: `ApplyVipBenefits(10m, 3)` giảm 10% trên **`PricePerNight * nights` (tiền phòng gốc)**, tạo dòng `FolioItem(Discount, Ref="VIP10")`. Đơn `Confirmed` cộng thêm +3h giữ phòng; đơn `Pending` sẽ tự cộng +3h khi `Confirm()`.
  - `CheckInGuest`: yêu cầu `Confirmed`; chặn sớm nếu `localNow.Date < CheckInDate` (trừ `allowEarlyCheckIn`), cho phép **Late Arrival** tới trước `12:00` trưa ngày `CheckOutDate` (trừ `allowLateCheckInOverride`).
  - `CheckOutGuest`: yêu cầu `CheckedIn`; nếu `!allowUnpaidBalance` thì chặn khi `PendingDepositAmount > 0` hoặc `BalanceDue != 0`.
  - `ExtendHold`: tối đa tích lũy 60 phút cho `Pending`/`Confirmed`.
  - `CancelAsNoShow`: chỉ áp cho `Pending`/`Confirmed` khi `PaidAmount <= 0` và `PendingDepositAmount <= 0`.
  - `ChangeRoom`: hỗ trợ giữ giá (free upgrade) hoặc tính chênh lệch cho số đêm còn lại (tự điều chỉnh VIP 2 chiều nếu có `VipDiscountPercent > 0`).
  - `ExtendStay` / `ShortenStay`: cập nhật `CheckOutDate` và thêm dòng `FolioItem` + điều chỉnh VIP tương ứng.
  - `RecordPayment` / `VerifyPayment` / `RejectPayment`: `PendingVerification` không cộng `PaidAmount`; khi `VerifyPayment` cho đơn `Pending` sẽ tự gọi `Confirm()`.
- **`FolioItem`:** Ràng buộc dấu theo loại (`Discount < 0`, `Adjustment != 0`, `RoomCharge >= 0`, các phụ phí `> 0`).
- **`Payment`:** `Status` (`PendingVerification`, `Verified`, `Rejected`), `Type` (`Deposit`, `Settlement`, `Refund`).
- **`Guest`:** Chuẩn hóa SĐT VN (`+84/84 → 0`), lưu `IdentityType`, `IdentityNumber` (uppercase), `IsVip`, `PasswordHash` (tài khoản Guest Portal).
- **`PromoCode`:** `Percent` (có trần `MaxDiscountAmount`) hoặc `FixedAmount`, kiểm tra `IsActive`, `ValidFromUtc..ValidToUtc`, `MaxUses`, `MinOrderAmount`, có `RowVersion`.
- **`RefreshToken`:** Lưu `TokenHash` (SHA-256), `ExpiresAtUtc`, `RevokedAtUtc`, `ReplacedByTokenHash`.
- **`AuditLog`:** Lưu bất biến `ActorName`, `ActorRole`, `Action`, `EntityType`, `EntityId`, `Summary`, `MetadataJson`, `OccurredAtUtc`.

#### B. Application (`Hotel.Application`)
- **CQRS (MediatR) + FluentValidation (`ValidationBehavior`).**
- **Khóa chống Double-Booking & Deadlock:** `CreateBookingCommand`, `ChangeRoomCommand`, `ExtendStayCommand` mở Transaction và gọi `LockRoomsForBookingAsync` (`SELECT Id FROM dbo.Rooms WITH (UPDLOCK, HOLDLOCK) WHERE Id = {0}` theo thứ tự `RoomId` tăng dần).
- **Báo giá & Đặt phòng:**
  - `GetStayPriceQuoteQuery` & `CreateBookingCommand` đều tính: `BaseRoomTotal` + `WeekendSurcharge` (`RoomPricingService`, +15% đêm T6 & T7) − `VipDiscount` (10% trên `BaseRoomTotal`) − `PromoDiscount`.
- **VietQR Webhook (`ProcessVietQrWebhookCommand`):**
  - Trích xuất mã `BK-\d{8}-[A-Z0-9]{4,8}` từ `TransferContent`/`ReferenceCode`, kiểm tra idempotency qua `ProcessedWebhooks`.
  - Nếu khớp khoản `PendingVerification` thì gọi `VerifyPayment`; nếu `TransferAmount > matchedPending.Amount` và vẫn còn `BalanceDue > 0` sẽ tự ghi nhận phần chênh lệch thành giao dịch `Verified`.
- **Phân quyền bảo vệ tài khoản Admin:** `RegisterUserCommand`, `UpdateUserRoleCommand`, `ToggleUserActiveCommand`, `ResetUserPasswordCommand` đều chặn caller không phải `Admin` tạo/sửa/khóa/reset mật khẩu của tài khoản `Admin` (`UnauthorizedAccessException` → `403`).

#### C. Infrastructure (`Hotel.Infrastructure`)
- **`HotelDbContext`:** 12 `DbSet` (10 Domain Entities + `ProcessedMessages` + `ProcessedWebhooks`).
- **`UnitOfWork`:** Quản lý Transaction, bắt `DbUpdateConcurrencyException` (detach entries + ném `ConcurrencyException` → `409`) và bắt SQL unique index violation (`2601`/`2627` → `ConflictException` → `409`).
- **Tầng Đọc (Read Repositories — LƯU Ý KHÁC VỚI DOCS CŨ):**
  - `RoomReadRepository` (`Persistence/DapperQueries/`): dùng **Dapper** gọi SP `dbo.sp_GetRoomRack`.
  - `BookingReadRepository` và `ReportReadRepository` (`Persistence/Repositories/`): dùng **EF Core LINQ** (`AsNoTracking()` + `LEFT JOIN IgnoreQueryFilters()` cho `Rooms`/`RoomTypes`/`Guests` để xóa mềm không mất lịch sử), **KHÔNG dùng Dapper**.
- **Thời gian:** `SystemClock` (`IClock`) tự phân giải múi giờ `Asia/Ho_Chi_Minh` / `SE Asia Standard Time` (fallback UTC+7).
- **Background Workers:**
  - `NoShowCancellationWorker`: chạy mỗi 1 phút gọi `CancelExpiredNoShowBookingsCommand` (lưu từng đơn để 1 lỗi `ConcurrencyException` không rollback cả đợt).
  - `PosRoomChargeConsumer`: lắng nghe RabbitMQ `pos_room_charges_queue`, retry 3 nhịp (`500ms`, `1s`, `2s`), lỗi định dạng hoặc quá số lần đẩy sang DLQ `pos_room_charges_dlq`. Gọi `PosChargeSyncService` (transaction + bảng `ProcessedMessages` chống trùng theo `EventId`/`OrderId`).
  - `BackgroundEmailService`: dùng `Channel<EmailMessage>` (bounded 500, `DropOldest`), giữ 30 bản ghi gần nhất trong RAM; nếu thiếu `EmailSettings:SmtpHost` chạy chế độ Preview an toàn.
- **`DbInitializer`:** Tự chạy `MigrateAsync()`; Dev seed `admin`/`manager`/`letan` (mật khẩu `123456`), Prod chỉ seed 1 Admin nếu bảng trống và `SeedSettings:AdminPassword >= 8` ký tự. Seed 10 hạng phòng, 50 phòng (`101..510`), 2 mã giảm giá (`ASA10`, `WELCOME200K`).

#### D. API (`Hotel.API`)
- **10 Controllers:** `AuthController`, `BookingsController`, `RoomsController`, `GuestsController`, `PromosController`, `ReportsController`, `UsersController`, `AuditLogsController`, `PosSyncController` (route `/api/bookings/{id}/pos-charge`), `WebhooksController` (`/api/webhooks/vietqr` dùng `FixedTimeEquals` check `X-Webhook-Secret` hoặc `Authorization: Apikey/Bearer`, kèm `/vietqr/simulate` cho `Admin,Manager`).
- **SignalR:** `HotelHubs` tại `/hubs/hotel` (`[Authorize(Roles = "Admin,Manager,Receptionist,Cashier")]`), đọc JWT từ query string `access_token`. `SignalRRealtimeNotifier` gửi `BookingChanged`, `DepositSubmitted`, `RoomRackChanged` tới group `Staff`.
- **`AsaExceptionMiddleware`:** Map `ValidationException`/`DomainException` → `400`, `UnauthorizedException` → `401`, `UnauthorizedAccessException` → `403`, `NotFoundException` → `404`, `ConflictException`/`ConcurrencyException`/`DbUpdateConcurrencyException` → `409`, còn lại → `500`.

### 2.3. FoodOrderService (`src/Services/FoodOrderService/FoodOrder.API`)
- **Entities:** `MenuItem`, `PosOrder`, `PosOrderItem`. `PosOrder` tạo `OrderCode` `POS-yyyyMMdd-XXXXXX`, quản lý vòng đời bếp `Pending → Preparing → Served → Completed` / `Cancelled` (chặn hủy đơn `ChargeToRoom` đã `Published`).
- **Kiến trúc đã refactor gọn (không còn Fat Controller):**
  - `Controllers/PosController.cs` (116 dòng): chỉ routing + RBAC + gọi service.
  - `Services/PosMenuService.cs` (`IPosMenuService`): toàn bộ CRUD & query thực đơn.
  - `Services/PosOrderService.cs` (`IPosOrderService`): lọc đơn, `GetSummaryAsync`, tạo đơn, đổi trạng thái bếp, hủy đơn, retry đồng bộ.
  - `Queries/PosOrderQueryExtensions.cs`: `VietnamDateRange.Resolve(...)` + extension lọc `IQueryable<PosOrder>` (`ApplyFilter`, `FilterByStatus`, `FilterByPaymentMethod`, `FilterByVietnamDateRange`, `SearchByKeyword`).
  - `Messaging/RabbitMqProducer.cs` + `HotelChargeFallbackClient.cs` (khi RabbitMQ lỗi sẽ gọi HTTP POST sang `HotelService` `/api/bookings/{bookingId}/pos-charge` kèm JWT của staff).

### 2.4. WebClient (`src/WebClient`)
- **Router / Portal switching (`App.tsx` + `components/AuthenticatedWorkspace.tsx`):** Dùng `nuqs` `?portal=staff` và `React.lazy()` + `Suspense` để tách hoàn toàn `GuestPortal`, `AuthScreen` và `AuthenticatedWorkspace` thành các chunk riêng; bên trong `AuthenticatedWorkspace` lazy-load tiếp 10 phân hệ quản trị (`RoomTypesView`, `RoomTimelineView`, `PromosWorkspaceView`, `AuditLogsWorkspaceView`, `ActiveStaysWorkspaceView`, `BookingsWorkspaceView`, `GuestsWorkspaceView`, `PosWorkspaceView`, `StaffWorkspaceView`, `ReportsWorkspaceView`).
- **Redux Store (`src/store/`):**
  - `authSlice.ts`: lưu `asa_pms_auth` (`StaffUser`, `accessToken`, `refreshToken`).
  - `guestSlice.ts`: lưu `asa_pms_guest_auth` (tài khoản khách) và `asa_pms_guest_bookings` (biên lai lưu local), quản lý modal/drawer của khách.
  - `uiSlice.ts`: quản lý `activeSection` (11 mục: `rack`, `timeline`, `active-stays`, `bookings`, `guests`, `room-types`, `pos`, `staff`, `reports`, `promos`, `audit-logs`), `viewMode` (`grid`/`floor`/`table`), modal check-in/out/tạo phòng và Toast.
- **Axios (`src/api/axiosClient.ts`):**
  - Không ghi đè header `Authorization` nếu request đã truyền sẵn (VD: Guest token).
  - Gom các request `401` đồng thời vào 1 `activeRefreshPromise` gọi `POST /auth/refresh`.
  - Với `/auth/login` và `/guests/public/*`: giữ nguyên thông báo lỗi `401` từ server và không xóa phiên nhân viên.
- **Realtime (`src/hooks/useHotelRealtime.ts`):** Kết nối `/hubs/hotel` (trễ 50ms để tránh lỗi StrictMode double-mount), lắng nghe `BookingChanged`, `DepositSubmitted`, `RoomRackChanged` để invalidate React Query cache và hiện Toast.
- **VietQR (`src/utils/vietqr.ts`):** TPBank (`TPB`), STK `0865274818`, nội dung `ASA {bookingCode}`.
- **PosWorkspaceView.tsx (1800 dòng):** Hiện chứa toàn bộ 3 tab `sell` (bán hàng + giỏ hàng + in hóa đơn HTML `printPosReceipt`), `orders` (đơn hàng + bếp + hủy + retry sync) và `menu` (quản lý thực đơn) trong cùng 1 component.
- **Production Build (`vite.config.js` & `nginx.conf`):** Hiện chưa cấu hình code-splitting, file JS build ra `dist/assets/index-*.js` nặng **975.91 kB** (gzip `251.12 kB`). Nginx proxy `/api/` và `/hubs/` (có WebSocket upgrade) sang `api-gateway:8080`.

---

## 3. Lịch sử Sửa lỗi & Refactor đã hoàn tất (2026-12-09)

1. **Chặn leo thang đặc quyền `Manager` → `Admin`** trong `RegisterUserCommand`, `UpdateUserRoleCommand`, `ToggleUserActiveCommand`, `ResetUserPasswordCommand`.
2. **Sửa lệch báo giá VIP + Cuối tuần** trong `GetStayPriceQuoteQuery.cs` (tính giảm 10% VIP trên `BaseRoomTotal` khớp `Booking.ApplyVipBenefits`).
3. **Sửa mất tiền chênh lệch trên VietQR Webhook** trong `ProcessVietQrWebhookCommand.cs` (nếu chuyển dư hơn khoản `PendingVerification`, tự ghi nhận phần chênh lệch tối đa bằng `BalanceDue`).
4. **Sửa Interceptor `401`** trong `WebClient/src/api/axiosClient.ts` để không xóa phiên nhân viên và không nuốt thông báo lỗi khi gọi `/auth/login` hoặc `/guests/public/*`.
5. **Bổ sung role `Cashier`** vào `HotelHubs.cs` để Thu ngân không bị 403 khi kết nối SignalR.
6. **Bổ sung `AuditLog` + `IRealtimeNotifier`** trong `EarlyCheckOutCommand.cs` cho đồng nhất với `CheckOutBookingCommand.cs`.
7. **Refactor Fat Controller `PosController.cs`** (498 → 116 dòng), tách `PosMenuService`, `PosOrderService` và `PosOrderQueryExtensions`.
8. **Bổ sung RefreshToken Reuse Detection** trong `RefreshTokenCommand.cs` (khi token đã thu hồi bị dùng lại, gọi `RevokeAllForUserAsync` khóa toàn bộ phiên của user) + thêm assert kiểm chứng trong `HotelApplicationTests.cs`.
9. **Bổ sung `[BookingStatus.NoShow]`** vào `BOOKING_STATUS_LABEL` trong `WebClient/src/features/guests/GuestsWorkspaceView.tsx`.
10. **Tối ưu Frontend (`WebClient`):** Tách `AuthenticatedWorkspace.tsx` + code-splitting bằng `React.lazy()` cho 3 portal và 10 workspace nhân viên (giảm chunk chính `975.91 kB → 367.93 kB`), đồng thời tách `PosWorkspaceView.tsx` (1.800 → 142 dòng) thành 5 sub-component và 1 file utility.

---

## 4. Điểm lệch giữa Tài liệu cũ / Nợ kỹ thuật đã xác nhận từ code

- **`PROJECT_DOCUMENTATION.md` & `tech-stack.md` ghi lệch 1 chỗ so với code thật:**
  1. `BookingReadRepository` và `ReportReadRepository` thực tế dùng **EF Core LINQ**, chỉ có `RoomReadRepository` dùng Dapper.
- **Nợ kỹ thuật đã thấy trực tiếp khi đọc code:**
  1. `FoodOrderService` lưu DB xong mới bắn RabbitMQ/HTTP fallback (chưa có Outbox table nếu app sập giữa chừng).
  2. `BackgroundEmailService` dùng `Channel` trong RAM (mất email đang chờ nếu restart).

---

## 5. Phạm vi file CHƯA đọc chi tiết (Phải mở đọc trước khi sửa)

- `Hotel.Infrastructure/Persistence/Configurations/*` và `Migrations/*`.
- `Hotel.Infrastructure/Notifications/BookingNotificationService.cs` (template HTML email).
- Một số Command/Query phụ của `Hotel.Application` (`Rooms/Commands/*`, `Guests/Commands/*`, `Guests/Queries/*`, `Promos/Commands/*`, `Bookings/Queries/GetBookingFolioQuery.cs`).
- Các sub-component/modal chi tiết trong `WebClient/src/features/`: `CheckInModal.tsx`, `CheckOutModal.tsx`, `BookingFolioModal.tsx`, `StayOperationsModal.tsx`, `RoomDetailDrawer.tsx`, `GuestRoomsSection.tsx`, `GuestDiningSection.tsx`, `GuestAuthModal.tsx`, phần còn lại của `PosWorkspaceView.tsx` (từ dòng 341 trở đi) và `AppShell.tsx` (từ dòng 161 trở đi).
- Chi tiết các file test trong `src/Tests/` (mới đọc phần đầu `FoodOrderAndContractTests.cs` và 1 đoạn `HotelApplicationTests.cs`).
